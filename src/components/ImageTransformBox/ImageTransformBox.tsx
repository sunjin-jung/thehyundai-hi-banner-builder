import { useRef, type PointerEvent } from 'react';
import type { ImageTransform } from '../../types/banner';
import {
  RESIZE_HANDLES,
  getImageRect,
  moveTransform,
  resizeTransform,
  type FitMode,
  type ResizeHandle,
  type Size,
} from '../../utils/imageTransform';
import { toPreviewRect } from '../../utils/bannerFrame';
import './ImageTransformBox.css';

export type TransformChangeKind = 'move' | 'resize';

interface ImageTransformBoxProps {
  /** 실제 배너 규격 (예: 750×936) — 이동·크기 계산 기준 */
  frame: Size;
  /** 원본 이미지 크기 */
  image: Size;
  transform: ImageTransform;
  onChange: (next: ImageTransform, kind: TransformChangeKind) => void;
  /** 이미지 배치 규칙 (색상 배경이 있으면 free) */
  mode?: FitMode;
}

/** 드래그 중인 동작 정보 (마우스를 떼면 비움) */
interface DragSession {
  kind: TransformChangeKind;
  handle?: ResizeHandle;
  startPointer: { x: number; y: number };
  startTransform: ImageTransform;
  /** Alt/Option 눌림 여부 (Resize 중 바뀌면 기준점을 다시 잡음) */
  fromCenter: boolean;
}

/**
 * 편집 중인 이미지의 Bounding Box + 8개 조절점. (Editor 전용 UI — Export에 포함되지 않음)
 * - 박스 안쪽 드래그: 위치 이동
 * - 조절점 드래그: 비율 유지 크기 변경 (반대쪽 고정)
 * - 조절점 + Alt/Option 드래그: 이미지 중심 고정, 대칭 크기 변경
 */
export default function ImageTransformBox({ frame, image, transform, onChange, mode = 'cover' }: ImageTransformBoxProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<DragSession | null>(null);
  // 화면에 그릴 때만 표시 크기로 변환
  const rect = toPreviewRect(getImageRect(frame, image, transform));

  // 화면 좌표(마우스) → 실제 배너 좌표. Preview 표시 배율·Workspace Zoom과 상관없이 정확하게 변환됩니다.
  const toFramePoint = (e: PointerEvent) => {
    const frameEl = boxRef.current?.parentElement;
    if (!frameEl) return { x: 0, y: 0 };
    const bounds = frameEl.getBoundingClientRect();
    const ratio = frame.width / bounds.width;
    return { x: (e.clientX - bounds.left) * ratio, y: (e.clientY - bounds.top) * ratio };
  };

  const startDrag = (e: PointerEvent, kind: TransformChangeKind, handle?: ResizeHandle) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation(); // 배경 클릭(편집 종료)으로 처리되지 않도록
    e.currentTarget.setPointerCapture(e.pointerId);
    sessionRef.current = {
      kind,
      handle,
      startPointer: toFramePoint(e),
      startTransform: transform,
      fromCenter: e.altKey,
    };
  };

  const handlePointerMove = (e: PointerEvent) => {
    const session = sessionRef.current;
    if (!session) return;
    const point = toFramePoint(e);
    if (session.kind === 'move') {
      const dx = point.x - session.startPointer.x;
      const dy = point.y - session.startPointer.y;
      onChange(moveTransform(frame, image, session.startTransform, dx, dy, mode), 'move');
    } else if (session.handle) {
      // 드래그 도중 Alt/Option을 누르거나 떼면: 지금 상태·마우스 위치를 새 시작점으로 삼아 모드 전환
      // → 기준점만 바뀌고 현재 크기·위치에서 이어지므로 이미지가 튀지 않음
      if (e.altKey !== session.fromCenter) {
        session.fromCenter = e.altKey;
        session.startTransform = transform;
        session.startPointer = point;
      }
      // 마우스가 조절점 정중앙을 잡지 않았어도 튀지 않도록:
      // "시작 시 조절점 위치 + 마우스가 움직인 거리"를 조절점의 새 위치로 사용
      const startRect = getImageRect(frame, image, session.startTransform);
      const handlePoint = {
        x: startRect.left + ((session.handle.dx + 1) / 2) * startRect.width + (point.x - session.startPointer.x),
        y: startRect.top + ((session.handle.dy + 1) / 2) * startRect.height + (point.y - session.startPointer.y),
      };
      onChange(
        resizeTransform(frame, image, session.startTransform, session.handle, handlePoint, session.fromCenter, mode),
        'resize',
      );
    }
  };

  const endDrag = () => {
    sessionRef.current = null;
  };

  const rectStyle = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  const pointerHandlers = {
    onPointerMove: handlePointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  };

  // 레이어 순서: 이동 영역(아래) < 배너 텍스트 영역 < 조절점(위)
  // → 텍스트를 누르면 텍스트 편집, 조절점은 텍스트 위에서도 항상 잡을 수 있음
  return (
    <>
      <div
        ref={boxRef}
        className="image-transform-box"
        data-editor-ui
        style={rectStyle}
        onPointerDown={(e) => startDrag(e, 'move')}
        {...pointerHandlers}
      />
      <div className="image-transform-box__handles" data-editor-ui style={rectStyle} {...pointerHandlers}>
        {RESIZE_HANDLES.map((handle) => (
          <span
            key={handle.id}
            className={`image-transform-box__handle image-transform-box__handle--${handle.id}`}
            style={{ left: `${(handle.dx + 1) * 50}%`, top: `${(handle.dy + 1) * 50}%` }}
            onPointerDown={(e) => startDrag(e, 'resize', handle)}
          />
        ))}
      </div>
    </>
  );
}
