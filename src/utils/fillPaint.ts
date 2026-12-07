/**
 * 배너 색상(채우기·그라디언트) 그리기.
 * 화면 Preview와 Export가 같은 함수를 써서 두 결과가 똑같이 나옵니다.
 */
import type { BannerFill, GradientStop, RGBA } from '../types/banner';
import { toCss } from './color';

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `id-${Date.now()}-${Math.random()}`;

/** 새 색상 레이어 기본값 (Figma: FFFFFF 100%) */
export function createFill(): BannerFill {
  const white: RGBA = { r: 255, g: 255, b: 255, a: 1 };
  return {
    id: newId(),
    type: 'solid',
    visible: true,
    color: white,
    opacity: 1,
    gradient: {
      // 기본 그라디언트: 왼쪽 → 오른쪽 (보내주신 예시와 같은 두 색)
      stops: [
        { id: newId(), position: 0, color: { r: 168, g: 31, b: 31, a: 1 } },
        { id: newId(), position: 1, color: { r: 109, g: 114, b: 255, a: 1 } },
      ],
      start: { x: 0, y: 0.5 },
      end: { x: 1, y: 0.5 },
    },
  };
}

export const createStop = (position: number, color: RGBA): GradientStop => ({ id: newId(), position, color });

/** 위치 순서대로 정렬한 stop 목록 */
export const sortStops = (stops: GradientStop[]) => [...stops].sort((a, b) => a.position - b.position);

/** 그라디언트 위 특정 위치(0~1)의 색 — 새 stop을 추가할 때 사용 */
export function colorAt(stops: GradientStop[], position: number): RGBA {
  const sorted = sortStops(stops);
  if (position <= sorted[0].position) return sorted[0].color;
  const last = sorted[sorted.length - 1];
  if (position >= last.position) return last.color;
  const i = sorted.findIndex((s) => s.position >= position);
  const a = sorted[i - 1];
  const b = sorted[i];
  const t = (position - a.position) / (b.position - a.position || 1);
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    r: Math.round(mix(a.color.r, b.color.r)),
    g: Math.round(mix(a.color.g, b.color.g)),
    b: Math.round(mix(a.color.b, b.color.b)),
    a: +mix(a.color.a, b.color.a).toFixed(3),
  };
}

/** 패널 견본·막대에 쓰는 CSS 배경 (가로 방향 미리보기) */
export function fillSwatchCss(fill: BannerFill) {
  if (fill.type === 'solid') return toCss(fill.color);
  const stops = sortStops(fill.gradient.stops).map((s) => `${toCss(s.color)} ${s.position * 100}%`);
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

/**
 * 색상 레이어들을 Canvas에 그림 (보이는 레이어만, 목록 순서대로 아래 → 위).
 * width/height = Canvas 픽셀 크기. 그라디언트 방향은 0~1 좌표라 크기와 무관하게 같은 결과.
 */
export function paintFills(ctx: CanvasRenderingContext2D, fills: BannerFill[], width: number, height: number) {
  fills
    .filter((fill) => fill.visible)
    .forEach((fill) => {
      if (fill.type === 'solid') {
        ctx.fillStyle = toCss(fill.color);
      } else {
        const { start, end, stops } = fill.gradient;
        const gradient = ctx.createLinearGradient(start.x * width, start.y * height, end.x * width, end.y * height);
        sortStops(stops).forEach((stop) => gradient.addColorStop(Math.min(1, Math.max(0, stop.position)), toCss(stop.color)));
        ctx.fillStyle = gradient;
      }
      ctx.globalAlpha = fill.type === 'gradient' ? fill.opacity : 1;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    });
}

/** 화면에 실제로 보이는 색상 레이어가 하나라도 있는지 */
export const hasVisibleFill = (fills: BannerFill[]) => fills.some((fill) => fill.visible);
