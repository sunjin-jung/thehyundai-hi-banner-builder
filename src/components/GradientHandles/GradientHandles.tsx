import { useRef, type PointerEvent } from 'react';
import type { BannerFill } from '../../types/banner';
import { sortStops } from '../../utils/fillPaint';
import { toCss } from '../../utils/color';
import './GradientHandles.css';

type Point = { x: number; y: number };

interface GradientHandlesProps {
  fill: BannerFill;
  onChange: (start: Point, end: Point) => void;
}

/**
 * 그라디언트 방향 조절점 (Editor 전용 UI — Export 제외).
 * 배너 위에 시작점·끝점을 잇는 선과 두 사각형을 보여주고, 끌어서 방향·길이를 바꿉니다.
 * 좌표는 배너 크기 기준 0~1 (부모 요소 = 배너).
 */
export default function GradientHandles({ fill, onChange }: GradientHandlesProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<'start' | 'end' | null>(null);
  const { start, end, stops } = fill.gradient;
  const sorted = sortStops(stops);

  const toPoint = (e: PointerEvent): Point => {
    const bounds = layerRef.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.min(1.5, Math.max(-0.5, v)); // 배너 밖으로 조금은 나갈 수 있게
    return { x: clamp((e.clientX - bounds.left) / bounds.width), y: clamp((e.clientY - bounds.top) / bounds.height) };
  };

  const startDrag = (e: PointerEvent, which: 'start' | 'end') => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = which;
  };

  const handleMove = (e: PointerEvent) => {
    if (!dragging.current) return;
    const p = toPoint(e);
    if (dragging.current === 'start') onChange(p, end);
    else onChange(start, p);
  };

  const stop = () => {
    dragging.current = null;
  };

  const pos = (p: Point) => ({ left: `${p.x * 100}%`, top: `${p.y * 100}%` });

  return (
    <div className="gradient-handles" ref={layerRef} data-editor-ui>
      <svg className="gradient-handles__line" width="100%" height="100%" preserveAspectRatio="none">
        <line x1={`${start.x * 100}%`} y1={`${start.y * 100}%`} x2={`${end.x * 100}%`} y2={`${end.y * 100}%`} />
      </svg>
      {(['start', 'end'] as const).map((which) => {
        const point = which === 'start' ? start : end;
        const color = which === 'start' ? sorted[0].color : sorted[sorted.length - 1].color;
        return (
          <span
            key={which}
            className="gradient-handles__point"
            style={{ ...pos(point), background: toCss({ ...color, a: 1 }) }}
            onPointerDown={(e) => startDrag(e, which)}
            onPointerMove={handleMove}
            onPointerUp={stop}
            onPointerCancel={stop}
            aria-label={which === 'start' ? '그라디언트 시작점' : '그라디언트 끝점'}
          />
        );
      })}
    </div>
  );
}
