/**
 * 배경 이미지 위치·크기 계산 모음 (화면과 무관한 순수 계산 함수).
 *
 * 좌표 기준: 실제 배너 규격 (Banner Config의 width/height, 예: 750×936) — bannerFrame.ts 참고
 * - scale = 1 : 이미지가 프레임을 빈틈없이 꽉 채우는 최초 cover 상태
 * - x, y      : 이미지 중심이 프레임 중심에서 얼마나 떨어져 있는지 (실제 배너 px)
 */
import type { ImageTransform } from '../types/banner';

export const MIN_IMAGE_SCALE = 1; // 1보다 작아지면 빈 영역이 생기므로 금지
export const MAX_IMAGE_SCALE = 5;
/** 색상 배경이 있을 때(자유 크기 모드)의 최소 배율 — 누끼 이미지를 작게 둘 수 있도록 */
export const MIN_FREE_IMAGE_SCALE = 0.05;

/**
 * 이미지 배치 규칙
 * - cover: 배너를 항상 빈틈없이 채움 (기본)
 * - free : 색상 배경이 있거나 PNG 이미지인 띠 배너 — 배너보다 작게 줄이고 원하는 위치에 둘 수 있음
 */
export type FitMode = 'cover' | 'free';

export const DEFAULT_IMAGE_TRANSFORM: ImageTransform = { scale: 1, x: 0, y: 0 };

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 8개 조절점. dx/dy: 오른쪽·아래 = 1, 왼쪽·위 = -1, 가운데 = 0 */
export const RESIZE_HANDLES = [
  { id: 'nw', dx: -1, dy: -1 },
  { id: 'n', dx: 0, dy: -1 },
  { id: 'ne', dx: 1, dy: -1 },
  { id: 'e', dx: 1, dy: 0 },
  { id: 'se', dx: 1, dy: 1 },
  { id: 's', dx: 0, dy: 1 },
  { id: 'sw', dx: -1, dy: 1 },
  { id: 'w', dx: -1, dy: 0 },
] as const;

export type ResizeHandle = (typeof RESIZE_HANDLES)[number];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** scale = 1일 때(cover)의 이미지 표시 크기 */
export function getBaseSize(frame: Size, image: Size): Size {
  const cover = Math.max(frame.width / image.width, frame.height / image.height);
  return { width: image.width * cover, height: image.height * cover };
}

/** transform → 프레임 기준 이미지 사각형 (왼쪽 위 좌표 + 크기) */
export function getImageRect(frame: Size, image: Size, t: ImageTransform): Rect {
  const base = getBaseSize(frame, image);
  const width = base.width * t.scale;
  const height = base.height * t.scale;
  return {
    left: frame.width / 2 + t.x - width / 2,
    top: frame.height / 2 + t.y - height / 2,
    width,
    height,
  };
}

/**
 * scale 최소/최대 제한 + 이동 범위 제한
 * - cover: 프레임에 빈 영역이 생기지 않도록
 * - free : 이미지 중심이 배너 밖으로 나가지 않도록만
 */
export function clampTransform(frame: Size, image: Size, t: ImageTransform, mode: FitMode = 'cover'): ImageTransform {
  if (mode === 'free') {
    return {
      scale: clamp(t.scale, MIN_FREE_IMAGE_SCALE, MAX_IMAGE_SCALE),
      x: clamp(t.x, -frame.width / 2, frame.width / 2),
      y: clamp(t.y, -frame.height / 2, frame.height / 2),
    };
  }
  const scale = clamp(t.scale, MIN_IMAGE_SCALE, MAX_IMAGE_SCALE);
  const base = getBaseSize(frame, image);
  const maxX = Math.max(0, (base.width * scale - frame.width) / 2);
  const maxY = Math.max(0, (base.height * scale - frame.height) / 2);
  return { scale, x: clamp(t.x, -maxX, maxX), y: clamp(t.y, -maxY, maxY) };
}

/** 드래그 이동: 시작 transform에서 이동량만큼 옮김 */
export function moveTransform(
  frame: Size,
  image: Size,
  start: ImageTransform,
  dx: number,
  dy: number,
  mode: FitMode = 'cover',
) {
  return clampTransform(frame, image, { ...start, x: start.x + dx, y: start.y + dy }, mode);
}

/** 확대/축소: 이미지 중심을 유지한 채 scale만 변경 (마우스 휠) */
export function zoomTransform(frame: Size, image: Size, t: ImageTransform, factor: number, mode: FitMode = 'cover') {
  return clampTransform(frame, image, { ...t, scale: t.scale * factor }, mode);
}

/**
 * 조절점 드래그로 크기 변경 (항상 원본 비율 유지).
 * - 기본: 모서리 → 반대쪽 모서리 고정 / 변 중앙 → 반대쪽 변의 중앙 고정
 * - fromCenter(Alt/Option): 이미지 중심 고정, 상하좌우 대칭으로 확대/축소
 * pointer = 프레임 기준 현재 마우스 좌표
 */
export function resizeTransform(
  frame: Size,
  image: Size,
  start: ImageTransform,
  handle: ResizeHandle,
  pointer: { x: number; y: number },
  fromCenter = false,
  mode: FitMode = 'cover',
): ImageTransform {
  const base = getBaseSize(frame, image);
  const rect = getImageRect(frame, image, start);
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  // 고정되는 기준점: Alt면 이미지 중심, 아니면 조절점의 정반대 위치
  const anchorX = fromCenter ? centerX : centerX - (handle.dx * rect.width) / 2;
  const anchorY = fromCenter ? centerY : centerY - (handle.dy * rect.height) / 2;
  // 중심 기준이면 마우스가 움직인 거리의 2배만큼 폭이 변함 (반대쪽도 같이 움직이므로)
  const reach = fromCenter ? 2 : 1;

  // 기준점 ~ 마우스 거리로 새 폭 계산 (세로 변화는 비율로 폭에 환산)
  const widthFromX = handle.dx * (pointer.x - anchorX) * reach;
  const widthFromY = handle.dy * (pointer.y - anchorY) * reach * (base.width / base.height);
  let newWidth: number;
  if (handle.dx !== 0 && handle.dy !== 0) newWidth = Math.max(widthFromX, widthFromY);
  else if (handle.dx !== 0) newWidth = widthFromX;
  else newWidth = widthFromY;

  const minScale = mode === 'free' ? MIN_FREE_IMAGE_SCALE : MIN_IMAGE_SCALE;
  const scale = clamp(newWidth / base.width, minScale, MAX_IMAGE_SCALE);
  const width = base.width * scale;
  const height = base.height * scale;

  // 기준점을 고정한 채 새 중심 계산 (Alt면 중심 그대로)
  const newCenterX = fromCenter ? centerX : anchorX + (handle.dx * width) / 2;
  const newCenterY = fromCenter ? centerY : anchorY + (handle.dy * height) / 2;

  // 빈 영역이 생기지 않도록 마지막에 범위 제한 (최소 scale 규칙 유지)
  return clampTransform(
    frame,
    image,
    {
      scale,
      x: newCenterX - frame.width / 2,
      y: newCenterY - frame.height / 2,
    },
    mode,
  );
}

/** 아직 한 번도 조정하지 않은 이미지인지 (scale 1, 가운데) */
export const isUntouchedTransform = (t: ImageTransform) => t.scale === 1 && t.x === 0 && t.y === 0;

/**
 * 색상 배경 위(자유 크기 모드)에 이미지를 처음 놓을 때의 위치·크기.
 * Figma 띠 배너 기준: 50×50(화면) = 100×100(실제) 상자 안에 비율 유지로 맞추고,
 * 배너 오른쪽에서 28px(화면 14px) 안쪽, 세로 가운데에 둠.
 */
export function getFreeDefaultTransform(frame: Size, image: Size, box = 100, rightMargin = 28): ImageTransform {
  const base = getBaseSize(frame, image);
  const fit = Math.min(box / image.width, box / image.height); // 상자 안에 비율 유지
  const width = image.width * fit;
  const scale = width / base.width;
  const centerX = frame.width - rightMargin - width / 2;
  return clampTransform(frame, image, { scale, x: centerX - frame.width / 2, y: 0 }, 'free');
}
