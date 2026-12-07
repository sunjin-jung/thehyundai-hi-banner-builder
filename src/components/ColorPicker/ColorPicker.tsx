import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { BannerFill, GradientStop, RGBA } from '../../types/banner';
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv, toCss, toPercent, type HSV } from '../../utils/color';
import { colorAt, createStop, sortStops } from '../../utils/fillPaint';
import './ColorPicker.css';

interface ColorPickerProps {
  fill: BannerFill;
  onChange: (fill: BannerFill) => void;
  onClose: () => void;
  /** 기본 위치: 편집 패널 옆 (화면 기준 px) */
  position: { top: number; right: number };
  /** 사용자가 끌어서 옮긴 위치 (없으면 기본 위치) — 다른 색상을 열어도 유지 */
  draggedPosition: { top: number; left: number } | null;
  onDrag: (position: { top: number; left: number }) => void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 포인터를 누른 채 움직이는 동안 0~1 좌표를 계속 알려주는 도우미 */
function useDrag(onMove: (x: number, y: number) => void) {
  return (e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const update = (clientX: number, clientY: number) => {
      const r = el.getBoundingClientRect();
      onMove(clamp01((clientX - r.left) / r.width), clamp01((clientY - r.top) / r.height));
    };
    el.setPointerCapture(e.pointerId);
    update(e.clientX, e.clientY);
    const move = (ev: PointerEvent) => update(ev.clientX, ev.clientY);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
}

/**
 * 색상 선택 창 (Figma: 색상 팝업, 폭 245)
 * - 채우기: 한 가지 색
 * - 그라데이션: 색 지점(stop)을 추가·이동·삭제하고, 선택한 지점의 색을 아래 색상 영역에서 바꿈
 */
export default function ColorPicker({ fill, onChange, onClose, position, draggedPosition, onDrag }: ColorPickerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const sorted = sortStops(fill.gradient.stops);

  // 창이 화면 아래로 넘치면 위로 올림 (그라데이션 모드처럼 내용이 길어질 때)
  const preferredTop = draggedPosition?.top ?? position.top;
  const [top, setTop] = useState(preferredTop);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const fit = () => {
      const height = el.offsetHeight;
      setTop(Math.max(8, Math.min(preferredTop, window.innerHeight - height - 8)));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [preferredTop]);

  /** 상단 "색상 ×" 바를 잡고 끌어서 창 옮기기 (닫기 버튼 제외) */
  const startMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    const el = rootRef.current;
    if (!el) return;
    e.preventDefault();
    const rect = el.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    const bar = e.currentTarget;
    bar.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      // 화면 밖으로 완전히 나가지 않도록 (상단 바는 항상 보이게)
      const left = Math.min(window.innerWidth - rect.width - 8, Math.max(8, ev.clientX - offsetX));
      const nextTop = Math.min(window.innerHeight - 50, Math.max(8, ev.clientY - offsetY));
      onDrag({ top: nextTop, left });
    };
    const up = () => {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
      bar.removeEventListener('pointercancel', up);
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
  };
  const [selectedStopId, setSelectedStopId] = useState(sorted[0]?.id);
  const selectedStop = fill.gradient.stops.find((s) => s.id === selectedStopId) ?? sorted[0];

  // 지금 편집하는 색 (채우기면 그 색, 그라데이션이면 선택한 지점의 색)
  const currentColor: RGBA = fill.type === 'solid' ? fill.color : selectedStop.color;
  // 색조(hue)를 따로 기억 — 회색·검정에서도 색조 막대 위치가 튀지 않게
  const [hsv, setHsv] = useState<HSV>(() => rgbToHsv(currentColor));
  const lastEmitted = useRef<string>('');
  const colorKey = `${fill.type}|${selectedStop?.id}|${rgbToHex(currentColor)}`;
  useEffect(() => {
    if (colorKey !== lastEmitted.current) setHsv(rgbToHsv(currentColor));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorKey]);

  // 바깥 클릭·Esc로 닫기
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (rootRef.current?.contains(target) || target.closest('[data-color-picker-anchor], .gradient-handles')) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  /** 지금 편집 중인 색을 바꿔서 fill에 반영 */
  const setColor = (color: RGBA, nextHsv?: HSV) => {
    if (nextHsv) setHsv(nextHsv);
    lastEmitted.current = `${fill.type}|${selectedStop?.id}|${rgbToHex(color)}`;
    if (fill.type === 'solid') onChange({ ...fill, color });
    else updateStop(selectedStop.id, { color });
  };

  const updateStop = (id: string, patch: Partial<GradientStop>) =>
    onChange({ ...fill, gradient: { ...fill.gradient, stops: fill.gradient.stops.map((s) => (s.id === id ? { ...s, ...patch } : s)) } });

  const addStop = (position: number) => {
    const stop = createStop(position, colorAt(fill.gradient.stops, position));
    onChange({ ...fill, gradient: { ...fill.gradient, stops: [...fill.gradient.stops, stop] } });
    setSelectedStopId(stop.id);
  };

  const removeStop = (id: string) => {
    if (fill.gradient.stops.length <= 2) return; // 최소 2개
    const stops = fill.gradient.stops.filter((s) => s.id !== id);
    onChange({ ...fill, gradient: { ...fill.gradient, stops } });
    if (id === selectedStopId) setSelectedStopId(sortStops(stops)[0].id);
  };

  /** 가장 넓게 빈 구간의 가운데에 새 지점 추가 */
  const addStopInLargestGap = () => {
    let best = { gap: -1, at: 0.5 };
    sorted.forEach((s, i) => {
      const next = sorted[i + 1];
      if (next && next.position - s.position > best.gap) best = { gap: next.position - s.position, at: (s.position + next.position) / 2 };
    });
    addStop(best.at);
  };

  /** ⇆ 색 순서 뒤집기 */
  const flipStops = () =>
    onChange({ ...fill, gradient: { ...fill.gradient, stops: fill.gradient.stops.map((s) => ({ ...s, position: 1 - s.position })) } });

  /** ↻ 방향 90° 회전 (배너 가운데 기준) */
  const rotate90 = () => {
    const rot = (p: { x: number; y: number }) => ({ x: 0.5 - (p.y - 0.5), y: 0.5 + (p.x - 0.5) });
    onChange({ ...fill, gradient: { ...fill.gradient, start: rot(fill.gradient.start), end: rot(fill.gradient.end) } });
  };

  // ----- 색상 영역 조작 -----
  const onSV = useDrag((x, y) => {
    const next = { ...hsv, s: x, v: 1 - y };
    setColor(hsvToRgb(next, currentColor.a), next);
  });
  const onHue = useDrag((x) => {
    const next = { ...hsv, h: Math.min(359.9, x * 360) };
    setColor(hsvToRgb(next, currentColor.a), next);
  });
  const onAlpha = useDrag((x) => setColor({ ...currentColor, a: +x.toFixed(2) }));

  // ----- 그라데이션 막대: 지점 끌기 -----
  const barRef = useRef<HTMLDivElement>(null);
  const dragStop = (e: ReactPointerEvent<HTMLElement>, id: string) => {
    e.stopPropagation();
    setSelectedStopId(id);
    const bar = barRef.current!;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const r = bar.getBoundingClientRect();
      updateStopLatest(id, clamp01((ev.clientX - r.left) / r.width));
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  };
  // 끄는 동안 최신 fill 값을 쓰도록 ref 사용
  const fillRef = useRef(fill);
  fillRef.current = fill;
  const updateStopLatest = (id: string, position: number) => {
    const f = fillRef.current;
    onChange({ ...f, gradient: { ...f.gradient, stops: f.gradient.stops.map((s) => (s.id === id ? { ...s, position } : s)) } });
  };

  const hueColor = toCss(hsvToRgb({ h: hsv.h, s: 1, v: 1 }));
  const opaque = toCss({ ...currentColor, a: 1 });

  return (
    <div
      ref={rootRef}
      className="color-picker"
      style={draggedPosition ? { top, left: draggedPosition.left } : { top, right: position.right }}
      role="dialog"
      aria-label="색상 선택"
    >
      <div className="color-picker__header" onPointerDown={startMove} title="끌어서 옮기기">
        <span>색상</span>
        <button type="button" className="color-picker__close" onClick={onClose} aria-label="닫기">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="color-picker__body">
        {/* 채우기 / 그라데이션 */}
        <div className="color-picker__tabs" role="tablist">
          {(['solid', 'gradient'] as const).map((type) => (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={fill.type === type}
              className={`color-picker__tab${fill.type === type ? ' is-active' : ''}`}
              onClick={() => onChange({ ...fill, type })}
            >
              {type === 'solid' ? '채우기' : '그라데이션'}
            </button>
          ))}
        </div>

        {fill.type === 'gradient' && (
          <div className="gradient-editor">
            <div className="gradient-editor__toolbar">
              <span className="gradient-editor__type">Linear</span>
              <div className="gradient-editor__tools">
                <button type="button" onClick={flipStops} aria-label="색 순서 뒤집기" title="색 순서 뒤집기">
                  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                    <path d="M3 6h11l-3-3M15 12H4l3 3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <button type="button" onClick={rotate90} aria-label="방향 90도 회전" title="방향 90도 회전">
                  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                    <path d="M14.5 9a5.5 5.5 0 1 1-1.6-3.9M13 2.5v3h-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </div>

            {/* 그라데이션 막대: 빈 곳 클릭 = 지점 추가, 사각형 끌기 = 위치 이동 */}
            <div className="gradient-editor__bar-wrap">
              <div
                ref={barRef}
                className="gradient-editor__bar"
                onPointerDown={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  addStop(clamp01((e.clientX - r.left) / r.width));
                }}
                title="클릭해서 색 지점 추가"
              >
                <div
                  className="gradient-editor__bar-fill"
                  style={{ background: `linear-gradient(90deg, ${sorted.map((s) => `${toCss(s.color)} ${s.position * 100}%`).join(', ')})` }}
                />
              </div>
              {fill.gradient.stops.map((stop) => (
                <span
                  key={stop.id}
                  className={`gradient-editor__stop${stop.id === selectedStop.id ? ' is-selected' : ''}`}
                  style={{ left: `${stop.position * 100}%` }}
                  onPointerDown={(e) => dragStop(e, stop.id)}
                  aria-label={`색 지점 ${toPercent(stop.position)}%`}
                >
                  <span style={{ background: toCss({ ...stop.color, a: 1 }) }} />
                </span>
              ))}
            </div>

            <div className="gradient-editor__stops-head">
              <span>Stops</span>
              <button type="button" onClick={addStopInLargestGap} aria-label="색 지점 추가">
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <ul className="gradient-editor__stops">
              {sorted.map((stop) => (
                <li
                  key={stop.id}
                  className={`gradient-editor__stop-row${stop.id === selectedStop.id ? ' is-selected' : ''}`}
                  onPointerDown={() => setSelectedStopId(stop.id)}
                >
                  <NumberField
                    className="gradient-editor__pos"
                    value={toPercent(stop.position)}
                    suffix="%"
                    onCommit={(v) => updateStop(stop.id, { position: clamp01(v / 100) })}
                    label="위치"
                  />
                  <span className="gradient-editor__color">
                    <span className="color-picker__chip" style={{ background: toCss({ ...stop.color, a: 1 }) }} />
                    <HexField value={rgbToHex(stop.color)} onCommit={(rgb) => updateStop(stop.id, { color: { ...rgb, a: stop.color.a } })} />
                  </span>
                  <NumberField
                    className="gradient-editor__alpha"
                    value={toPercent(stop.color.a)}
                    suffix="%"
                    onCommit={(v) => updateStop(stop.id, { color: { ...stop.color, a: clamp01(v / 100) } })}
                    label="투명도"
                  />
                  <button
                    type="button"
                    className="gradient-editor__remove"
                    onClick={() => removeStop(stop.id)}
                    disabled={fill.gradient.stops.length <= 2}
                    aria-label="색 지점 삭제"
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                      <path d="M2 6h8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 채도·명도 사각형 */}
        <div className="color-picker__sv" style={{ background: hueColor }} onPointerDown={onSV}>
          <div className="color-picker__sv-white" />
          <div className="color-picker__sv-black" />
          <span className="color-picker__thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: opaque }} />
        </div>
      </div>

      <div className="color-picker__footer">
        <div className="color-picker__sliders-row">
          <span className="color-picker__preview">
            <span style={{ background: toCss(currentColor) }} />
          </span>
          <div className="color-picker__sliders">
            <div className="color-picker__hue" onPointerDown={onHue}>
              <span className="color-picker__slider-thumb" style={{ left: `${(hsv.h / 360) * 100}%`, background: hueColor }} />
            </div>
            <div className="color-picker__alpha" onPointerDown={onAlpha}>
              <div className="color-picker__alpha-fill" style={{ background: `linear-gradient(90deg, transparent, ${opaque})` }} />
              <span className="color-picker__slider-thumb" style={{ left: `${currentColor.a * 100}%`, background: opaque }} />
            </div>
          </div>
        </div>
        <div className="color-picker__inputs">
          <HexField className="color-picker__hex" value={rgbToHex(currentColor)} onCommit={(rgb) => setColor({ ...rgb, a: currentColor.a }, rgbToHsv(rgb))} />
          <NumberField
            className="color-picker__opacity"
            value={toPercent(currentColor.a)}
            suffix="%"
            onCommit={(v) => setColor({ ...currentColor, a: clamp01(v / 100) })}
            label="투명도"
          />
        </div>
      </div>
    </div>
  );
}

/* ---------- 작은 입력칸들 (Enter·포커스 해제 시 반영) ---------- */

export function HexField({ value, onCommit, className }: { value: string; onCommit: (rgb: RGBA) => void; className?: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const rgb = hexToRgb(draft);
    if (rgb) onCommit(rgb);
    else setDraft(value); // 잘못 입력하면 원래 값으로
  };
  return (
    <input
      className={`color-field ${className ?? ''}`}
      value={draft}
      maxLength={7}
      spellCheck={false}
      aria-label="HEX 색상 코드"
      onChange={(e) => setDraft(e.target.value.toUpperCase())}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
    />
  );
}

export function NumberField({
  value,
  onCommit,
  suffix,
  label,
  className,
}: {
  value: number;
  onCommit: (v: number) => void;
  suffix?: string;
  label: string;
  className?: string;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const n = Number(draft);
    if (Number.isFinite(n)) onCommit(Math.min(100, Math.max(0, n)));
    else setDraft(String(value));
  };
  return (
    <span className={`number-field ${className ?? ''}`}>
      <input
        value={draft}
        inputMode="numeric"
        aria-label={label}
        onChange={(e) => setDraft(e.target.value.replace(/[^0-9.]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      />
      {suffix && <span className="number-field__suffix">{suffix}</span>}
    </span>
  );
}
