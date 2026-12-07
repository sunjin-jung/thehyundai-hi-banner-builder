import { useEffect, useRef } from 'react';
import type { BannerFill } from '../../types/banner';
import { paintFills } from '../../utils/fillPaint';

interface FillCanvasProps {
  fills: BannerFill[];
  /** 실제 배너 규격 (Canvas 픽셀 크기) — 화면에서는 CSS로 줄여서 보여줌 */
  width: number;
  height: number;
}

/**
 * 배너 색상(채우기·그라디언트)을 그리는 Canvas.
 * Export와 같은 paintFills()를 쓰므로 화면과 저장 결과가 같습니다.
 */
export default function FillCanvas({ fills, width, height }: FillCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    paintFills(ctx, fills, width, height);
  }, [fills, width, height]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  );
}
