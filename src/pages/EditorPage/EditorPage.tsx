import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BannerFill,
  BannerSlot,
  BannerType,
  BannerVisibility,
  ImageTransform,
  TextFieldKey,
  UploadedImage,
} from '../../types/banner';
import { createSlotSampleImages, getDefaultContent, sampleUploadedImages } from '../../data/editorSample';
import { getBannerTemplate } from '../../data/bannerTemplates';
import {
  clampTransform,
  getFreeDefaultTransform,
  isUntouchedTransform,
  zoomTransform,
  type FitMode,
} from '../../utils/imageTransform';
import { getBannerFrame } from '../../utils/bannerFrame';
import { withSubjectParticle } from '../../utils/textLayout';
import { IMPORT_ERRORS, ImageImportError, imageFromFile, releaseImage } from '../../utils/imageImport';
import { EXPORT_ERRORS, ExportError, downloadBlob, exportBannerImage } from '../../utils/bannerExport';
import { createFill, hasVisibleFill } from '../../utils/fillPaint';
import { useTransientValue } from '../../hooks/useTransientValue';
import { getTextFields, getTextWidth, useTextOverflow } from '../../hooks/useTextOverflow';
import { clearDraft, getDraft, getDraftSignature, saveDraft } from '../../utils/editorDraft';
import PreviewWorkspace from '../../components/PreviewWorkspace/PreviewWorkspace';
import BannerPreview from '../../components/BannerPreview/BannerPreview';
import StripBanner from '../../components/StripBanner/StripBanner';
import StripBannerStack, { getStripStackSize } from '../../components/StripBannerStack/StripBannerStack';
import SquareBanner from '../../components/SquareBanner/SquareBanner';
import SquareBannerGrid, { getSquareGridSize } from '../../components/SquareBannerGrid/SquareBannerGrid';
import ControlPanel from '../../components/ControlPanel/ControlPanel';
import ColorSection from '../../components/ColorSection/ColorSection';
import ColorPicker from '../../components/ColorPicker/ColorPicker';
import TextSection from '../../components/TextSection/TextSection';
import type { TransformChangeKind } from '../../components/ImageTransformBox/ImageTransformBox';
import './EditorPage.css';

interface EditorPageProps {
  banner: BannerType;
}

/** 배너가 1개인 유형은 항상 첫 배너의 문구를 패널에 보여줌 */
const mainSlotForText = (slots: BannerSlot[]) => slots[0];

const newSlotId = () => `slot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const NO_OVERFLOW = { mainTitle: false, subtitle: false };
const NOTICE_MS = 3000;
const SELECT_BANNER_MESSAGE = '배너 하나를 선택해주세요';

/**
 * 이미지 배치 규칙 (색상을 넣을 수 있는 띠 배너만 해당)
 * - 색상이 보이거나, PNG 이미지면 → 자유 크기 (배너보다 작게 줄일 수 있음)
 * - 그 외 → 배너 꽉 채우기
 */
const getFitMode = (slot: BannerSlot | undefined, image: UploadedImage | undefined, supportsFill: boolean): FitMode =>
  supportsFill && slot && (hasVisibleFill(slot.fills) || image?.isPng) ? 'free' : 'cover';

const getSelectedImage = (slot: BannerSlot) => slot.images.find((image) => image.id === slot.selectedImageId);

/**
 * 배너 제작 화면.
 *
 * [Editor State] — 결과물(Export)에 영향을 주는 값
 *   slots      : 배너 칸 목록. 칸마다 images(transform 포함) · selectedImageId · content(문구) · fills(색상)
 *                (세로 메인 배너는 칸 1개, 띠 배너는 최대 3개, 정방형 2열은 1~8개)
 *   visibility : showText / showBadge — 모든 배너 공통 (꺼도 content는 유지)
 * [Validation] textOverflow : 배너별·필드별 영역 초과 여부 (content에서 자동 계산)
 * [View State] — 화면을 보기 위한 값 (결과물과 무관)
 *   activeSlotId(선택한 배너), isImageEditing, editingField, 색상 선택 창, 이미지 배율 표시
 *   ※ workspaceZoom(화면 확대/축소)은 PreviewWorkspace 안에서 관리
 */
export default function EditorPage({ banner }: EditorPageProps) {
  const template = banner.isEditorReady ? getBannerTemplate(banner.layout) : undefined;
  const isStrip = banner.layout === 'strip-rolling' && Boolean(template);
  const isSquare = banner.layout === 'square-grid' && Boolean(template);
  const maxBanners = template?.maxBanners ?? 1;
  /** 배너를 여러 장 만들 수 있는 유형인지 (띠 배너·정방형 2열) — 추가·삭제·선택 해제 기능 사용 */
  const isMulti = Boolean(template) && maxBanners > 1;
  const supportsFill = Boolean(template?.supportsFill);

  // ---------- 처음 상태 ----------
  /** 처음 배너 목록: Template의 initialBanners (정방형 2열은 Figma처럼 4개), 없으면 1개 */
  const createInitialSlots = (): BannerSlot[] =>
    Array.from({ length: template?.initialBanners ?? 1 }, () => {
      // 여러 장 만드는 배너는 배너마다 샘플 이미지 / 준비 중인 배너는 업로드된 이미지 없이 시작
      const images = isMulti ? createSlotSampleImages(banner.layout) : banner.isEditorReady ? sampleUploadedImages : [];
      return {
        id: newSlotId(),
        images,
        selectedImageId: images[0]?.id ?? null,
        content: getDefaultContent(banner.layout),
        fills: [],
      };
    });
  // 초기값: 텍스트 ON, 뱃지는 세로 메인 배너만 ON (Figma 미리보기 화면 기준). Dim은 showText를 따라감
  const initialVisibility: BannerVisibility = { showText: true, showBadge: !isMulti };
  // "처음 상태와 같은지" 비교 기준 (편집 중 표시·새로고침 경고용)
  const [initialSignature] = useState(() => getDraftSignature(createInitialSlots(), initialVisibility));

  // ---------- Editor State ----------
  // 같은 배너를 다시 열면 이전 편집 내용(이 탭에서 보관 중인 것)으로 시작
  const [slots, setSlots] = useState<BannerSlot[]>(() => getDraft(banner.id)?.slots ?? createInitialSlots());
  const [visibility, setVisibility] = useState<BannerVisibility>(() => getDraft(banner.id)?.visibility ?? initialVisibility);

  // ---------- View State ----------
  const [activeSlotId, setActiveSlotId] = useState<string | null>(() => slots[0].id);
  const [isImageEditing, setIsImageEditing] = useState(false);
  const [editingField, setEditingField] = useState<TextFieldKey | null>(null);
  const scaleIndicator = useTransientValue<number>(1200);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportingRef = useRef(false); // 연속 클릭 즉시 잠금
  // 잠깐 떠오르는 안내 (예: 다운로드 완료)
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number>();
  const showNotice = (message: string) => {
    window.clearTimeout(noticeTimerRef.current);
    setNotice(message);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), NOTICE_MS);
  };
  // 색상 선택 창
  const [picker, setPicker] = useState<{ fillId: string; top: number; right: number } | null>(null);
  // 색상 창을 끌어서 옮긴 위치 (한 번 옮기면 다른 색상을 열어도 그 자리에 뜸)
  const [pickerDragPos, setPickerDragPos] = useState<{ top: number; left: number } | null>(null);

  // ---------- Validation (실제 렌더링 기준 줄 수·초과 여부) ----------
  const textLayouts = useTextOverflow(
    template,
    slots.map((slot) => slot.content),
    visibility.showBadge,
  );
  const overflows = textLayouts.map((layout) => layout.overflow);

  // 이미지 계산은 항상 실제 배너 규격(Banner Config) 기준
  const frame = getBannerFrame(banner);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const activeSlot = slots.find((slot) => slot.id === activeSlotId);
  const activeIndex = slots.findIndex((slot) => slot.id === activeSlotId);
  const images = activeSlot?.images ?? [];
  const selectedImage = activeSlot?.images.find((image) => image.id === activeSlot.selectedImageId);

  /** 배너 칸 하나를 바꿈 (즉시 slotsRef에도 반영 — 휠처럼 빠른 연속 입력 대비) */
  const updateSlot = useCallback((id: string, update: (slot: BannerSlot) => BannerSlot) => {
    const next = slotsRef.current.map((slot) => (slot.id === id ? update(slot) : slot));
    slotsRef.current = next;
    setSlots(next);
  }, []);

  // 원본 크기를 모르는 이미지는 브라우저에서 불러와 크기를 기록 (서버 전송 없음)
  useEffect(() => {
    slots.forEach((slot) =>
      slot.images.forEach((image) => {
        if (!image.src || image.naturalWidth) return;
        const img = new Image();
        img.onload = () =>
          updateSlot(slot.id, (s) => ({
            ...s,
            images: s.images.map((item) =>
              item.id === image.id ? { ...item, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight } : item,
            ),
          }));
        img.src = image.src;
      }),
    );
  }, [slots, updateSlot]);

  // 편집 내용을 바뀔 때마다 보관 → 목록에 나갔다 와도 그대로 이어서 작업
  const isDirtyRef = useRef(false);
  useEffect(() => {
    const isDirty = getDraftSignature(slots, visibility) !== initialSignature;
    isDirtyRef.current = isDirty;
    saveDraft(banner.id, { slots, visibility, isDirty });
  }, [slots, visibility, banner.id, initialSignature]);

  // 화면을 떠날 때: 진행 중인 작업 결과 무시.
  // 바뀐 내용이 없으면 보관함에서 지우고 업로드 이미지 메모리 정리 (바뀐 내용이 있으면 다시 쓸 수 있게 그대로 둠)
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      window.clearTimeout(noticeTimerRef.current);
      if (!isDirtyRef.current) {
        clearDraft(banner.id);
        slotsRef.current.forEach((slot) => slot.images.forEach(releaseImage));
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 업로드 영역 밖에 파일을 떨어뜨려도 브라우저가 파일을 열어 화면을 벗어나지 않도록
  useEffect(() => {
    const preventFileOpen = (e: DragEvent) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault();
    };
    window.addEventListener('dragover', preventFileOpen);
    window.addEventListener('drop', preventFileOpen);
    return () => {
      window.removeEventListener('dragover', preventFileOpen);
      window.removeEventListener('drop', preventFileOpen);
    };
  }, []);

  // Esc 키로 이미지 편집 종료
  useEffect(() => {
    if (!isImageEditing) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsImageEditing(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isImageEditing]);

  // ---------- 배너 선택 ----------
  const selectSlot = (id: string | null) => {
    if (id !== activeSlotId) {
      setPicker(null);
      setIsImageEditing(false);
      setEditingField(null);
      setFileError(null);
    }
    setActiveSlotId(id);
  };

  // ---------- 이미지 위치·크기 ----------
  const handleTransformChange = (next: ImageTransform, kind: TransformChangeKind) => {
    if (!activeSlot) return;
    updateSlot(activeSlot.id, (slot) => ({
      ...slot,
      images: slot.images.map((item) => (item.id === slot.selectedImageId ? { ...item, transform: next } : item)),
    }));
    if (kind === 'resize') scaleIndicator.show(next.scale);
  };

  /** 일반 휠: 선택된 배너의 선택 이미지 확대/축소. 편집할 이미지가 없으면 false */
  const handleImageWheel = (factor: number) => {
    if (!banner.isEditorReady) return false;
    const slot = slotsRef.current.find((s) => s.id === activeSlotId);
    const current = slot?.images.find((image) => image.id === slot.selectedImageId);
    if (!slot || !current?.naturalWidth || !current.naturalHeight) return false;

    const imageSize = { width: current.naturalWidth, height: current.naturalHeight };
    const next = zoomTransform(frame, imageSize, current.transform, factor, getFitMode(slot, current, supportsFill));
    updateSlot(slot.id, (s) => ({
      ...s,
      images: s.images.map((item) => (item.id === current.id ? { ...item, transform: next } : item)),
    }));
    setIsImageEditing(true);
    scaleIndicator.show(next.scale);
    return true;
  };

  /**
   * 색상 배경이 있는 배너에서 아직 조정하지 않은 이미지를 고르면
   * Figma처럼 오른쪽에 50×50(화면 기준) 크기로 놓음
   */
  const placeForFill = (slot: BannerSlot, image: UploadedImage): UploadedImage =>
    getFitMode(slot, image, supportsFill) === 'free' &&
    isUntouchedTransform(image.transform) &&
    image.naturalWidth &&
    image.naturalHeight
      ? { ...image, transform: getFreeDefaultTransform(frame, { width: image.naturalWidth, height: image.naturalHeight }) }
      : image;

  const handleSelectImage = (id: string) => {
    if (!activeSlot) return;
    updateSlot(activeSlot.id, (slot) => ({
      ...slot,
      selectedImageId: id,
      images: slot.images.map((image) => (image.id === id ? placeForFill(slot, image) : image)),
    }));
    setExportError(null);
  };

  // ---------- 텍스트 ----------
  /** 텍스트 편집 시작: 해당 배너를 선택하고 이미지 편집 상태는 끝냄 */
  const handleStartTextEdit = (slotId: string, field: TextFieldKey) => {
    selectSlot(slotId);
    setIsImageEditing(false);
    setEditingField(field);
  };

  /** 사용자가 입력한 원문을 그대로 저장 (말줄임은 화면 표시에서만 처리) */
  const handleTextChange = (slotId: string, field: TextFieldKey, value: string) => {
    updateSlot(slotId, (slot) => ({ ...slot, content: { ...slot.content, [field]: value } }));
  };

  const handleEndTextEdit = (field: TextFieldKey) => setEditingField((current) => (current === field ? null : current));

  /** 이미지 편집 시작: 텍스트 편집 상태는 끝냄 */
  const handleStartImageEdit = () => {
    setEditingField(null);
    setIsImageEditing(true);
  };

  // 오른쪽 패널에 보여줄 오류 문구 (텍스트가 보이는 상태에서만, 배너가 여러 개면 번호 표시)
  const textErrors =
    template && visibility.showText
      ? slots.flatMap((_, index) =>
          getTextFields(template)
            .filter((field) => overflows[index]?.[field])
            .map((field) => {
              const { label, maxLines } = template.textConfig[field]!;
              const prefix = slots.length > 1 ? `${index + 1}번 배너 ` : '';
              return `${prefix}${withSubjectParticle(label)} ${maxLines}줄을 초과했어요.`;
            }),
        )
      : [];

  // ---------- 이미지 추가 (로컬 파일) ----------
  const maxImages = template?.maxImages ?? Infinity;

  /** 변환이 끝난 이미지들을 선택된 배너의 목록 끝에 추가하고, 마지막 이미지를 선택 */
  const addImages = (slotId: string, added: UploadedImage[]) => {
    if (!added.length) return;
    updateSlot(slotId, (slot) => ({
      ...slot,
      // 색상 배경이 있는 배너면 새 이미지는 오른쪽에 50×50으로 놓음
      images: [...slot.images, ...added.map((image) => placeForFill(slot, image))],
      selectedImageId: added[added.length - 1].id,
    }));
    setExportError(null);
    setEditingField(null);
  };

  /** 로컬 파일 (클릭 선택·드래그 앤 드롭 공통) — 선택한 배너에 추가 */
  const handleAddFiles = async (files: File[]) => {
    setFileError(null);
    const slot = slotsRef.current.find((s) => s.id === activeSlotId);
    if (!slot) {
      setFileError('먼저 이미지를 넣을 배너를 선택해주세요.');
      return;
    }
    const room = maxImages - slot.images.length;
    if (room <= 0) {
      setFileError(IMPORT_ERRORS.tooMany(maxImages));
      return;
    }
    const results = await Promise.allSettled(files.slice(0, room).map(imageFromFile));
    if (!mountedRef.current) {
      results.forEach((r) => r.status === 'fulfilled' && releaseImage(r.value));
      return;
    }
    const added = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    addImages(slot.id, added);

    // 하나라도 실패하면 첫 번째 이유를 보여줌 (성공한 이미지는 그대로 추가)
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed) {
      setFileError(failed.reason instanceof ImageImportError ? failed.reason.message : IMPORT_ERRORS.brokenFile);
    } else if (files.length > room) {
      setFileError(IMPORT_ERRORS.tooMany(maxImages));
    }
  };

  const handleDeleteImage = (id: string) => {
    if (!activeSlot) return;
    const target = activeSlot.images.find((image) => image.id === id);
    if (target) releaseImage(target); // 브라우저 메모리 정리
    updateSlot(activeSlot.id, (slot) => ({
      ...slot,
      images: slot.images.filter((image) => image.id !== id),
      selectedImageId: slot.selectedImageId === id ? null : slot.selectedImageId,
    }));
    if (id === activeSlot.selectedImageId) setIsImageEditing(false);
  };

  // ---------- 색상 (채우기·그라디언트) ----------
  /**
   * 색상 레이어 목록을 바꿈.
   * 보이는 색상이 하나도 없게 되면 이미지를 다시 "배너 꽉 채우기" 규칙으로 맞춤 (빈 영역 방지, PNG는 그대로 둠)
   */
  const setFills = (slotId: string, update: (fills: BannerFill[]) => BannerFill[]) => {
    updateSlot(slotId, (slot) => {
      const fills = update(slot.fills);
      const images = hasVisibleFill(fills)
        ? slot.images
        : slot.images.map((image) =>
            image.naturalWidth && image.naturalHeight && !image.isPng
              ? {
                  ...image,
                  transform: clampTransform(frame, { width: image.naturalWidth, height: image.naturalHeight }, image.transform, 'cover'),
                }
              : image,
          );
      return { ...slot, fills, images };
    });
  };

  const openPicker = (fillId: string, anchor: HTMLElement) => {
    const row = anchor.getBoundingClientRect();
    const panel = document.querySelector('.control-panel')?.getBoundingClientRect();
    const right = window.innerWidth - (panel?.left ?? row.left) + 8;
    const top = Math.max(8, Math.min(row.top - 40, window.innerHeight - 420));
    setPicker({ fillId, top, right });
  };

  const pickerFill = picker ? activeSlot?.fills.find((fill) => fill.id === picker.fillId) : undefined;

  // ---------- 배너 추가·삭제 (띠 배너·정방형 2열) ----------
  const canAddBanner = isMulti && slots.length < maxBanners;

  const handleAddBanner = () => {
    if (!canAddBanner) return;
    // 새 배너도 샘플 이미지 목록을 가지고 시작 (첫 번째 사진 선택)
    const images = createSlotSampleImages(banner.layout);
    const slot: BannerSlot = {
      id: newSlotId(),
      images,
      selectedImageId: images[0].id,
      content: getDefaultContent(banner.layout),
      fills: [],
    };
    const next = [...slotsRef.current, slot];
    slotsRef.current = next;
    setSlots(next);
    selectSlot(slot.id);
  };

  // 삭제한 배너는 잠시 보관했다가 되돌리기 시간이 지나면 메모리 정리
  const [deletedBanner, setDeletedBanner] = useState<{ slot: BannerSlot; index: number } | null>(null);
  const deletedRef = useRef<{ slot: BannerSlot; index: number } | null>(null);
  const undoTimerRef = useRef<number>();
  const UNDO_MS = 5000;

  const discardDeleted = () => {
    window.clearTimeout(undoTimerRef.current);
    deletedRef.current?.slot.images.forEach(releaseImage);
    deletedRef.current = null;
    setDeletedBanner(null);
  };

  /** 배너 삭제 (배너가 2개 이상일 때만) — 5초 동안 되돌리기 가능 */
  const handleDeleteBanner = (slotId: string) => {
    const index = slotsRef.current.findIndex((slot) => slot.id === slotId);
    if (index < 0 || slotsRef.current.length <= 1) return;
    discardDeleted(); // 이전에 지운 배너는 이제 완전히 정리
    const slot = slotsRef.current[index];
    const next = slotsRef.current.filter((s) => s.id !== slotId);
    slotsRef.current = next;
    setSlots(next);
    // 1개만 남으면 그 배너를 바로 선택 (선택 해제할 방법이 없으므로)
    selectSlot(next.length === 1 ? next[0].id : null);
    deletedRef.current = { slot, index };
    setDeletedBanner({ slot, index });
    undoTimerRef.current = window.setTimeout(discardDeleted, UNDO_MS);
  };

  /** 되돌리기: 원래 자리에 다시 넣고 선택 */
  const handleUndoDelete = () => {
    const deleted = deletedRef.current;
    if (!deleted || slotsRef.current.length >= maxBanners) return;
    window.clearTimeout(undoTimerRef.current);
    const next = [...slotsRef.current];
    next.splice(Math.min(deleted.index, next.length), 0, deleted.slot);
    slotsRef.current = next;
    setSlots(next);
    selectSlot(deleted.slot.id);
    deletedRef.current = null;
    setDeletedBanner(null);
  };

  // 화면을 떠날 때 보관 중인 배너도 정리
  useEffect(
    () => () => {
      window.clearTimeout(undoTimerRef.current);
      deletedRef.current?.slot.images.forEach(releaseImage);
    },
    [],
  );

  // Delete·Backspace 키로 선택한 배너 삭제 (글자 입력 중에는 동작하지 않음)
  useEffect(() => {
    if (!isMulti || slots.length <= 1 || !activeSlotId || editingField) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const target = e.target;
      if (target instanceof Element && target.closest('input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"]')) return;
      e.preventDefault();
      handleDeleteBanner(activeSlotId);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMulti, slots.length, activeSlotId, editingField]);

  // ---------- 이미지 다운로드 (Export) ----------
  /** 배너에 저장할 내용(이미지 또는 보이는 색상)이 있는지 */
  const isExportable = (slot: BannerSlot) =>
    Boolean(slot.images.find((image) => image.id === slot.selectedImageId)?.src) || (supportsFill && hasVisibleFill(slot.fills));
  const exportableSlots = slots.filter(isExportable);

  /** 배너마다 색상 + 선택 이미지의 Crop 결과를 PNG로 저장 (화면 캡처 아님) */
  const handleExport = async () => {
    if (exportingRef.current) return;
    setExportError(null);
    if (!exportableSlots.length) {
      setExportError(EXPORT_ERRORS.noImage);
      return;
    }
    exportingRef.current = true;
    setIsExporting(true);
    try {
      const many = slots.length > 1;
      const saved: string[] = [];
      for (const [order, slot] of slots.entries()) {
        if (!isExportable(slot)) continue;
        const image = slot.images.find((item) => item.id === slot.selectedImageId);
        const result = await exportBannerImage(
          banner,
          image?.src ? { src: image.src, transform: image.transform } : undefined,
          { fills: supportsFill ? slot.fills : [], index: many ? order + 1 : undefined },
        );
        downloadBlob(result.blob, result.filename);
        saved.push(result.filename);
        // 여러 파일을 연달아 받을 때 브라우저가 놓치지 않도록 약간 간격
        if (many) await new Promise((r) => setTimeout(r, 400));
      }
      // 완료 알림: 1개면 파일명, 여러 개면 개수
      if (mountedRef.current && saved.length) {
        showNotice(`다운로드 완료 · ${saved.length === 1 ? saved[0] : `파일 ${saved.length}개`}`);
      }
    } catch (error) {
      if (mountedRef.current) setExportError(error instanceof ExportError ? error.message : EXPORT_ERRORS.failed);
    } finally {
      exportingRef.current = false;
      if (mountedRef.current) setIsExporting(false);
    }
  };

  // ---------- 처음 상태로 되돌리기 ----------
  const handleReset = () => {
    if (!window.confirm('이 배너에서 편집한 내용(문구·이미지·색상)을 모두 지우고 처음 상태로 돌릴까요?')) return;
    slotsRef.current.forEach((slot) => slot.images.forEach(releaseImage)); // 업로드 이미지 메모리 정리
    discardDeleted();
    const next = createInitialSlots();
    slotsRef.current = next;
    setSlots(next);
    setVisibility(initialVisibility);
    selectSlot(next[0].id);
    setExportError(null);
  };

  // 패널 "텍스트" 섹션: 선택한 배너의 문구 (배너가 여러 개인데 선택 안 했으면 표시 안 함)
  const textSlot = isMulti ? activeSlot : mainSlotForText(slots);
  const textSlotIndex = textSlot ? slots.indexOf(textSlot) : -1;

  // ---------- 화면 ----------
  const titleHeight =
    visibility.showText || visibility.showBadge ? (template?.textConfig.mainTitle?.lineHeight ?? 0) : 0;
  const contentSize = isStrip
    ? getStripStackSize(banner, slots.length, canAddBanner)
    : isSquare
      ? getSquareGridSize(banner, slots.length, titleHeight, canAddBanner)
      : undefined;
  const mainSlot = slots[0];
  const mainImage = mainSlot.images.find((image) => image.id === mainSlot.selectedImageId);

  return (
    <main className="editor-page">
      <PreviewWorkspace
        banner={banner}
        contentSize={contentSize}
        onImageWheel={handleImageWheel}
        onBackgroundPointerDown={() => {
          // 배너 바깥 빈 영역 클릭 → 편집 종료 (배너가 여러 개면 선택도 해제)
          setIsImageEditing(false);
          setEditingField(null);
          if (isMulti && slots.length > 1) selectSlot(null);
        }}
        imageScaleIndicator={scaleIndicator}
      >
        {isStrip && template ? (
          <StripBannerStack canAdd={canAddBanner} onAdd={handleAddBanner} maxBanners={maxBanners}>
            {slots.map((slot, index) => (
              <StripBanner
                key={slot.id}
                banner={banner}
                template={template}
                slot={slot}
                isActive={slot.id === activeSlotId}
                showSelection={slots.length > 1}
                visibility={visibility}
                textOverflow={overflows[index]}
                fitMode={getFitMode(slot, getSelectedImage(slot), supportsFill)}
                isImageEditing={isImageEditing}
                editingField={editingField}
                gradientFillId={picker?.fillId ?? null}
                onSelect={() => selectSlot(slot.id)}
                onStartImageEdit={handleStartImageEdit}
                onTransformChange={handleTransformChange}
                onStartTextEdit={(field) => handleStartTextEdit(slot.id, field)}
                onTextChange={(field, value) => handleTextChange(slot.id, field, value)}
                onEndTextEdit={handleEndTextEdit}
                onDelete={slots.length > 1 ? () => handleDeleteBanner(slot.id) : undefined}
                onGradientChange={(fillId, start, end) =>
                  setFills(slot.id, (fills) =>
                    fills.map((fill) => (fill.id === fillId ? { ...fill, gradient: { ...fill.gradient, start, end } } : fill)),
                  )
                }
              />
            ))}
          </StripBannerStack>
        ) : isSquare && template ? (
          <SquareBannerGrid banner={banner} canAdd={canAddBanner} onAdd={handleAddBanner} maxBanners={maxBanners}>
            {slots.map((slot, index) => (
              <SquareBanner
                key={slot.id}
                banner={banner}
                template={template}
                slot={slot}
                isActive={slot.id === activeSlotId}
                showSelection={slots.length > 1}
                visibility={visibility}
                textOverflow={overflows[index]}
                isImageEditing={isImageEditing}
                editingField={editingField}
                onSelect={() => selectSlot(slot.id)}
                onStartImageEdit={handleStartImageEdit}
                onTransformChange={handleTransformChange}
                onStartTextEdit={(field) => handleStartTextEdit(slot.id, field)}
                onTextChange={(field, value) => handleTextChange(slot.id, field, value)}
                onEndTextEdit={handleEndTextEdit}
                onDelete={slots.length > 1 ? () => handleDeleteBanner(slot.id) : undefined}
              />
            ))}
          </SquareBannerGrid>
        ) : (
          <BannerPreview
            banner={banner}
            template={template}
            image={mainImage}
            content={mainSlot.content}
            visibility={visibility}
            textOverflow={overflows[0] ?? NO_OVERFLOW}
            isEditing={isImageEditing}
            onStartEditing={handleStartImageEdit}
            onTransformChange={handleTransformChange}
            editingField={editingField}
            onStartTextEdit={(field) => handleStartTextEdit(mainSlot.id, field)}
            onTextChange={(field, value) => handleTextChange(mainSlot.id, field, value)}
            onEndTextEdit={handleEndTextEdit}
          />
        )}
      </PreviewWorkspace>

      <ControlPanel
        banner={banner}
        images={images}
        selectedImageId={activeSlot?.selectedImageId ?? null}
        onSelectImage={handleSelectImage}
        onDeleteImage={handleDeleteImage}
        showBadge={visibility.showBadge}
        onShowBadgeChange={(showBadge) => setVisibility((prev) => ({ ...prev, showBadge }))}
        showText={visibility.showText}
        onShowTextChange={(showText) => {
          // 표시 여부만 바꿈 — content(입력한 문구)는 그대로 유지
          setVisibility((prev) => ({ ...prev, showText }));
          if (!showText) setEditingField(null);
        }}
        textErrors={textErrors}
        onAddFiles={handleAddFiles}
        fileError={fileError}
        onExport={handleExport}
        isExporting={isExporting}
        exportError={exportError}
        hasExportImage={exportableSlots.length > 0}
        exportNote={slots.length > 1 && exportableSlots.length > 0 ? `× ${exportableSlots.length}장` : undefined}
        onReset={handleReset}
        textSection={
          template && textSlot ? (
            <TextSection
              template={template}
              content={textSlot.content}
              lines={textLayouts[textSlotIndex]?.lines ?? { mainTitle: 0, subtitle: 0 }}
              textWidth={getTextWidth(template, textSlot.content, visibility.showBadge)}
              onChange={(field, value) => handleTextChange(textSlot.id, field, value)}
            />
          ) : undefined
        }
        selectionMessage={isMulti && !activeSlot ? SELECT_BANNER_MESSAGE : null}
        colorSection={
          supportsFill && activeSlot ? (
            <ColorSection
              fills={activeSlot.fills}
              activePickerId={picker?.fillId ?? null}
              onAdd={() => setFills(activeSlot.id, (fills) => [...fills, createFill()])}
              onChange={(fill) => setFills(activeSlot.id, (fills) => fills.map((f) => (f.id === fill.id ? fill : f)))}
              onRemove={(id) => {
                setFills(activeSlot.id, (fills) => fills.filter((f) => f.id !== id));
                if (picker?.fillId === id) setPicker(null);
              }}
              onOpenPicker={(id, anchor) => (picker?.fillId === id ? setPicker(null) : openPicker(id, anchor))}
            />
          ) : undefined
        }
      />

      {/* 색상 선택 창 (패널 왼쪽에 뜸) */}
      {picker && pickerFill && activeSlot && (
        <ColorPicker
          key={pickerFill.id}
          fill={pickerFill}
          position={{ top: picker.top, right: picker.right }}
          draggedPosition={pickerDragPos}
          onDrag={setPickerDragPos}
          onChange={(fill) => setFills(activeSlot.id, (fills) => fills.map((f) => (f.id === fill.id ? fill : f)))}
          onClose={() => setPicker(null)}
        />
      )}

      {/* 화면 아래 안내: 배너 삭제 후 되돌리기(5초) · 다운로드 완료(3초) */}
      <div className="editor-toasts">
        {deletedBanner && (
          <div className="editor-toast" role="status">
            <span>{deletedBanner.index + 1}번 배너를 삭제했어요</span>
            {slots.length < maxBanners && (
              <button type="button" className="editor-toast__action" onClick={handleUndoDelete}>
                되돌리기
              </button>
            )}
          </div>
        )}
        {notice && (
          <div className="editor-toast" role="status">
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* 배너 순서 안내 (여러 개일 때) — 화면 읽기 프로그램용 */}
      {isMulti && slots.length > 1 && (
        <span className="visually-hidden" aria-live="polite">
          {activeIndex >= 0 ? `${activeIndex + 1}번 배너 선택됨` : SELECT_BANNER_MESSAGE}
        </span>
      )}
    </main>
  );
}
