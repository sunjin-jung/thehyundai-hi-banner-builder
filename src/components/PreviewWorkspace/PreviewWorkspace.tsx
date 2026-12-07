import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { BannerType } from '../../types/banner';
import { getPreviewFrame } from '../../utils/bannerFrame';
import './PreviewWorkspace.css';

interface PreviewWorkspaceProps {
  banner: BannerType;
  /** 가운데에 놓일 배너 (BannerPreview) */
  children: ReactNode;
  /** 일반 마우스 휠 → 선택된 배경 이미지 확대/축소 (factor > 1 이면 확대). 처리했으면 true */
  onImageWheel: (factor: number) => boolean;
  /** 배너 바깥 빈 공간을 눌렀을 때 (이미지 편집 종료) */
  onBackgroundPointerDown: () => void;
  /** 이미지 배율 표시 ("150%") — 변경 직후 잠깐 보였다 사라짐 */
  imageScaleIndicator: { value: number | null; visible: boolean };
  /** 화면 표시 크기를 직접 지정 (여러 배너를 쌓을 때). 없으면 배너 1장 크기 */
  contentSize?: { width: number; height: number };
}

/** 여백(px) — tokens.css의 --editor-stage-padding 과 같은 값 */
const STAGE_PADDING = 40;
const MIN_WORKSPACE_ZOOM = 0.25;
const MAX_WORKSPACE_ZOOM = 4;

/** 휠 한 칸의 이동량을 px 단위로 맞춤 (마우스/트랙패드 차이 보정) */
const getWheelDelta = (e: WheelEvent) => (e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);

/**
 * 왼쪽 미리보기 영역.
 * - 위: "미리보기" 제목 + 배너 정보 칩
 * - 아래: 회색 작업 공간. 기본은 배너를 공간 안에 맞춰(Fit) 가운데에 놓습니다.
 *
 * ▶ Workspace Zoom(workspaceZoom)은 "화면을 보는 배율"일 뿐이고,
 *   이미지의 실제 위치·크기(transform)나 Export 결과와는 완전히 별개입니다.
 */
export default function PreviewWorkspace({
  banner,
  children,
  onImageWheel,
  onBackgroundPointerDown,
  imageScaleIndicator,
  contentSize,
}: PreviewWorkspaceProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  /** null = Fit(화면 맞춤), 숫자 = 사용자가 지정한 보기 배율 (1 = 100%) */
  const [workspaceZoom, setWorkspaceZoom] = useState<number | null>(null);

  // 화면 표시용 기본 크기 (실제 규격 × PREVIEW_SCALE) — Export 크기와는 별개
  // 여러 배너를 쌓는 경우(띠 배너)는 바깥에서 전체 묶음 크기를 알려줌
  const { width: designWidth, height: designHeight } = contentSize ?? getPreviewFrame(banner);

  // 실제로 화면에 적용되는 배율
  const viewScale = workspaceZoom ?? fitScale;

  // 작업 공간 크기가 바뀔 때마다 Fit 배율 다시 계산 (최대 1배 = 확대는 하지 않음)
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const updateFitScale = () => {
      const availableWidth = viewport.clientWidth - STAGE_PADDING * 2;
      const availableHeight = viewport.clientHeight - STAGE_PADDING * 2;
      const next = Math.min(1, availableWidth / designWidth, availableHeight / designHeight);
      setFitScale(Math.max(next, 0.1));
    };

    updateFitScale();
    const observer = new ResizeObserver(updateFitScale);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [designWidth, designHeight]);

  // 휠 이벤트는 브라우저 기본 동작(스크롤, Ctrl+휠 페이지 확대)을 막아야 해서 직접 등록합니다.
  // 최신 값은 ref로 읽어서, 리스너를 매번 다시 등록하지 않게 합니다.
  const latest = useRef({ fitScale, onImageWheel });
  latest.current = { fitScale, onImageWheel };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const handleWheel = (e: WheelEvent) => {
      const delta = getWheelDelta(e);
      if (e.ctrlKey || e.metaKey) {
        // Ctrl/Cmd + 휠 → Workspace Zoom (보기 배율만 변경)
        e.preventDefault();
        const factor = Math.exp(-delta * 0.002);
        setWorkspaceZoom((zoom) => {
          const next = (zoom ?? latest.current.fitScale) * factor;
          return Math.min(MAX_WORKSPACE_ZOOM, Math.max(MIN_WORKSPACE_ZOOM, next));
        });
      } else if (latest.current.onImageWheel(Math.exp(-delta * 0.0015))) {
        // 그냥 휠 → 선택된 이미지 확대/축소 (편집할 이미지가 없으면 기본 스크롤)
        e.preventDefault();
      }
    };

    viewport.addEventListener('wheel', handleWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', handleWheel);
  }, []);

  const zoomLabel = workspaceZoom === null ? 'Fit' : `${Math.round(workspaceZoom * 100)}%`;

  return (
    <section className="preview-workspace">
      <div className="preview-workspace__bar">
        <h2 className="preview-workspace__title">미리보기</h2>
        <div className="banner-info-chip">
          <div className="banner-info-chip__group banner-info-chip__group--main">
            <span>
              {banner.width}x{banner.height}px
            </span>
            <span className="banner-info-chip__dot" />
            <span className="banner-info-chip__name">{banner.name}</span>
          </div>
          <span className="banner-info-chip__divider" />
          <div className="banner-info-chip__group banner-info-chip__group--sub">
            <span>{banner.moduleCode}</span>
            <span className="banner-info-chip__dot" />
            <span>모듈번호 {banner.moduleNumber}</span>
          </div>
        </div>
      </div>

      <div className="preview-workspace__viewport" ref={viewportRef}>
        {/* 확대 시 스크롤되는 영역 */}
        <div className="preview-workspace__scroll">
          <div
            className="preview-workspace__canvas"
            onPointerDown={(e) => {
              // 배너 바깥 빈 공간을 눌렀을 때만 (배너·조절점 클릭은 제외)
              if (!(e.target as HTMLElement).closest('.banner-preview, [data-preview-control]')) onBackgroundPointerDown();
            }}
          >
            {/* 화면에 보이는 크기 = 디자인 크기 × viewScale */}
            <div
              className="preview-workspace__frame"
              style={{ width: designWidth * viewScale, height: designHeight * viewScale }}
            >
              <div
                className="preview-workspace__scaler"
                style={{ transform: `scale(${viewScale})`, '--view-scale': viewScale } as CSSProperties}
              >
                {children}
              </div>
            </div>
          </div>
        </div>

        {/* 왼쪽 아래: Workspace Zoom 표시 (누르면 Fit으로 복귀) */}
        <button
          type="button"
          className="workspace-zoom-chip"
          onClick={() => setWorkspaceZoom(null)}
          disabled={workspaceZoom === null}
          title="Ctrl/Cmd + 휠로 화면 확대·축소 · 클릭하면 화면에 맞춤"
        >
          {zoomLabel}
          {workspaceZoom !== null && <span className="workspace-zoom-chip__reset">Fit</span>}
        </button>

        {/* 오른쪽 아래: 이미지 배율 (잠깐 표시) */}
        {imageScaleIndicator.value !== null && (
          <div
            className={`image-scale-indicator${imageScaleIndicator.visible ? ' is-visible' : ''}`}
            aria-live="polite"
          >
            {Math.round(imageScaleIndicator.value * 100)}%
          </div>
        )}
      </div>
    </section>
  );
}
