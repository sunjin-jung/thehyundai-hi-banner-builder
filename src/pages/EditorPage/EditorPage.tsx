import { useEffect, useRef, useState } from 'react';
import type {
  BannerContent,
  BannerType,
  BannerVisibility,
  ImageTransform,
  TextFieldKey,
  UploadedImage,
} from '../../types/banner';
import { defaultBannerContent, sampleUploadedImages } from '../../data/editorSample';
import { getBannerTemplate } from '../../data/bannerTemplates';
import { zoomTransform } from '../../utils/imageTransform';
import { getBannerFrame } from '../../utils/bannerFrame';
import { withSubjectParticle } from '../../utils/textLayout';
import { IMPORT_ERRORS, ImageImportError, imageFromFile, releaseImage } from '../../utils/imageImport';
import { EXPORT_ERRORS, ExportError, downloadBlob, exportBannerImage } from '../../utils/bannerExport';
import { useTransientValue } from '../../hooks/useTransientValue';
import { useTextOverflow } from '../../hooks/useTextOverflow';
import PreviewWorkspace from '../../components/PreviewWorkspace/PreviewWorkspace';
import BannerPreview from '../../components/BannerPreview/BannerPreview';
import ControlPanel from '../../components/ControlPanel/ControlPanel';
import type { TransformChangeKind } from '../../components/ImageTransformBox/ImageTransformBox';
import './EditorPage.css';

interface EditorPageProps {
  banner: BannerType;
}

/**
 * 배너 제작 화면.
 *
 * [Editor State] — 결과물(Export)에 영향을 주는 값
 *   images (각 이미지의 transform: scale / x / y), selectedImageId
 *   content    : 텍스트 원문 + 뱃지 내용      (contentState)
 *   visibility : showText / showBadge         (visibilityState — 꺼도 content는 유지)
 * [Validation] textOverflow : 필드별 영역 초과 여부 (content에서 자동 계산)
 * [View State] — 화면을 보기 위한 값 (결과물과 무관)
 *   isImageEditing(조절점 표시), editingField(편집 중 텍스트), 이미지 배율 표시
 *   ※ workspaceZoom(화면 확대/축소)은 PreviewWorkspace 안에서 관리
 */
export default function EditorPage({ banner }: EditorPageProps) {
  // ---------- Editor State ----------
  // 준비 중인 배너는 업로드된 이미지 없이 시작
  const initialImages = banner.isEditorReady ? sampleUploadedImages : [];
  const [images, setImages] = useState(initialImages);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(initialImages[0]?.id ?? null);
  const [content, setContent] = useState<BannerContent>(defaultBannerContent);
  // 초기값: 뱃지 ON, 텍스트 ON (Figma 미리보기 화면 기준). Dim은 showText를 따라감
  const [visibility, setVisibility] = useState<BannerVisibility>({ showText: true, showBadge: true });

  // ---------- Validation (실제 렌더링 기준 overflow) ----------
  const template = banner.isEditorReady ? getBannerTemplate(banner.layout) : undefined;
  const textOverflow = useTextOverflow(template, content);

  // ---------- View State ----------
  const [isImageEditing, setIsImageEditing] = useState(false);
  const [editingField, setEditingField] = useState<TextFieldKey | null>(null);
  const scaleIndicator = useTransientValue<number>(1200);
  // 이미지 업로드 상태
  const [fileError, setFileError] = useState<string | null>(null);
  // 이미지 다운로드(Export) 상태
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportingRef = useRef(false); // 연속 클릭 즉시 잠금

  // 이미지 계산은 항상 실제 배너 규격(Banner Config) 기준
  const frame = getBannerFrame(banner);
  const imagesRef = useRef(images);
  imagesRef.current = images;
  const selectedImage = images.find((image) => image.id === selectedImageId);

  // 원본 크기를 모르는 이미지는 브라우저에서 불러와 크기를 기록 (서버 전송 없음)
  useEffect(() => {
    images.forEach((image) => {
      if (!image.src || image.naturalWidth) return;
      const img = new Image();
      img.onload = () => {
        setImages((prev) =>
          prev.map((item) =>
            item.id === image.id
              ? { ...item, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight }
              : item,
          ),
        );
      };
      img.src = image.src;
    });
  }, [images]);

  // 화면을 떠날 때 업로드 이미지 메모리 정리 + 진행 중인 작업 결과 무시
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      imagesRef.current.forEach(releaseImage);
    };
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

  /** 선택된 이미지의 transform만 바꿈 (다른 이미지 값은 그대로 유지) */
  const updateSelectedTransform = (next: ImageTransform) => {
    setImages((prev) => prev.map((item) => (item.id === selectedImageId ? { ...item, transform: next } : item)));
  };

  const handleTransformChange = (next: ImageTransform, kind: TransformChangeKind) => {
    updateSelectedTransform(next);
    if (kind === 'resize') scaleIndicator.show(next.scale);
  };

  /**
   * 일반 휠: 선택된 이미지 확대/축소. 편집할 이미지가 없으면 false.
   * 휠 이벤트는 아주 빠르게 연속으로 들어오므로, 화면 갱신을 기다리지 않고
   * imagesRef에 담긴 최신 값을 기준으로 계산합니다.
   */
  const handleImageWheel = (factor: number) => {
    if (!banner.isEditorReady) return false;
    const current = imagesRef.current.find((image) => image.id === selectedImageId);
    if (!current?.naturalWidth || !current.naturalHeight) return false;

    const imageSize = { width: current.naturalWidth, height: current.naturalHeight };
    const next = zoomTransform(frame, imageSize, current.transform, factor);
    const updated = imagesRef.current.map((item) => (item.id === current.id ? { ...item, transform: next } : item));
    imagesRef.current = updated;
    setImages(updated);
    setIsImageEditing(true);
    scaleIndicator.show(next.scale);
    return true;
  };

  const handleSelectImage = (id: string) => {
    setSelectedImageId(id);
    setExportError(null);
  };

  // ---------- 텍스트 ----------
  /** 텍스트 편집 시작: 이미지 편집 상태는 끝냄 (두 편집이 동시에 켜지지 않도록) */
  const handleStartTextEdit = (field: TextFieldKey) => {
    setIsImageEditing(false);
    setEditingField(field);
  };

  /** 사용자가 입력한 원문을 그대로 저장 (말줄임은 화면 표시에서만 처리) */
  const handleTextChange = (field: TextFieldKey, value: string) => {
    setContent((prev) => ({ ...prev, [field]: value }));
  };

  /** 이미지 편집 시작: 텍스트 편집 상태는 끝냄 */
  const handleStartImageEdit = () => {
    setEditingField(null);
    setIsImageEditing(true);
  };

  // 오른쪽 패널에 보여줄 오류 문구 (텍스트가 보이는 상태에서만)
  const textErrors =
    template && visibility.showText
      ? (Object.keys(textOverflow) as TextFieldKey[])
          .filter((field) => textOverflow[field])
          .map((field) => {
            const { label, maxLines } = template.textConfig[field];
            return `${withSubjectParticle(label)} ${maxLines}줄을 초과했어요.`;
          })
      : [];

  // ---------- 이미지 추가 (로컬 파일) ----------
  const maxImages = template?.maxImages ?? Infinity;

  /** 변환이 끝난 이미지들을 목록 끝에 추가하고, 마지막 이미지를 선택 */
  const addImages = (added: UploadedImage[]) => {
    if (!added.length) return;
    const next = [...imagesRef.current, ...added];
    imagesRef.current = next;
    setImages(next);
    setSelectedImageId(added[added.length - 1].id);
    setExportError(null);
    setEditingField(null);
  };

  /** 로컬 파일 (클릭 선택·드래그 앤 드롭 공통) */
  const handleAddFiles = async (files: File[]) => {
    setFileError(null);
    const room = maxImages - imagesRef.current.length;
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
    addImages(added);

    // 하나라도 실패하면 첫 번째 이유를 보여줌 (성공한 이미지는 그대로 추가)
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed) {
      setFileError(failed.reason instanceof ImageImportError ? failed.reason.message : IMPORT_ERRORS.brokenFile);
    } else if (files.length > room) {
      setFileError(IMPORT_ERRORS.tooMany(maxImages));
    }
  };

  // ---------- 이미지 다운로드 (Export) ----------
  /** 현재 선택된 배경 이미지의 Crop 결과만 PNG로 저장 (화면 캡처 아님) */
  const handleExport = async () => {
    if (exportingRef.current) return;
    setExportError(null);
    if (!selectedImage?.src) {
      setExportError(EXPORT_ERRORS.noImage);
      return;
    }
    exportingRef.current = true;
    setIsExporting(true);
    try {
      const result = await exportBannerImage(banner, { src: selectedImage.src, transform: selectedImage.transform });
      downloadBlob(result.blob, result.filename);
    } catch (error) {
      if (mountedRef.current) setExportError(error instanceof ExportError ? error.message : EXPORT_ERRORS.failed);
    } finally {
      exportingRef.current = false;
      if (mountedRef.current) setIsExporting(false);
    }
  };

  const handleDeleteImage = (id: string) => {
    const target = imagesRef.current.find((image) => image.id === id);
    if (target) releaseImage(target); // 브라우저 메모리 정리
    setImages((prev) => prev.filter((image) => image.id !== id));
    if (id === selectedImageId) {
      setSelectedImageId(null);
      setIsImageEditing(false);
    }
  };

  return (
    <main className="editor-page">
      <PreviewWorkspace
        banner={banner}
        onImageWheel={handleImageWheel}
        onBackgroundPointerDown={() => {
          // 배너 바깥 빈 영역 클릭 → 이미지·텍스트 편집 모두 종료
          setIsImageEditing(false);
          setEditingField(null);
        }}
        imageScaleIndicator={scaleIndicator}
      >
        <BannerPreview
          banner={banner}
          template={template}
          image={selectedImage}
          content={content}
          visibility={visibility}
          textOverflow={textOverflow}
          isEditing={isImageEditing}
          onStartEditing={handleStartImageEdit}
          onTransformChange={handleTransformChange}
          editingField={editingField}
          onStartTextEdit={handleStartTextEdit}
          onTextChange={handleTextChange}
          onEndTextEdit={(field) => setEditingField((current) => (current === field ? null : current))}
        />
      </PreviewWorkspace>

      <ControlPanel
        banner={banner}
        images={images}
        selectedImageId={selectedImageId}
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
        hasExportImage={Boolean(selectedImage?.src)}
      />
    </main>
  );
}
