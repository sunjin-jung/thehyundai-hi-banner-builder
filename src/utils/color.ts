/**
 * 색 계산 모음 (HEX ↔ RGB ↔ HSV).
 * 색상 선택 창의 사각형(채도·명도), 색상 막대(색조), 투명도 막대가 HSV를 씁니다.
 */
import type { RGBA } from '../types/banner';

export interface HSV {
  h: number; // 0~360
  s: number; // 0~1
  v: number; // 0~1
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function rgbToHsv({ r, g, b }: RGBA): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

export function hsvToRgb({ h, s, v }: HSV, a = 1): RGBA {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rgb: [number, number, number];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return {
    r: Math.round((rgb[0] + m) * 255),
    g: Math.round((rgb[1] + m) * 255),
    b: Math.round((rgb[2] + m) * 255),
    a,
  };
}

/** {r,g,b} → "A81F1F" (# 없이, 대문자) */
export function rgbToHex({ r, g, b }: RGBA) {
  return [r, g, b].map((n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** "a81f1f" / "#A81F1F" / "fff" → RGBA. 잘못된 값이면 null */
export function hexToRgb(hex: string, a = 1): RGBA | null {
  let h = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a };
}

/** CSS용 "rgba(…)" 문자열 */
export const toCss = ({ r, g, b, a }: RGBA) => `rgba(${r}, ${g}, ${b}, ${a})`;

/** 투명도 0~1 → 0~100 정수 */
export const toPercent = (a: number) => Math.round(a * 100);
