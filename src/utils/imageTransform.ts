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

/** scale 최소/최대 제한 + 프레임에 빈 영역이 생기지 않도록 x/y 이동 범위 제한 */
export function clampTransform(frame: Size, image: Size, t: ImageTransform): ImageTransform {
  const scale = clamp(t.scale, MIN_IMAGE_SCALE, MAX_IMAGE_SCALE);
  const base = getBaseSize(frame, image);
  const maxX = Math.max(0, (base.width * scale - frame.width) / 2);
  const maxY = Math.max(0, (base.height * scale - frame.height) / 2);
  return { scale, x: clamp(t.x, -maxX, maxX), y: clamp(t.y, -maxY, maxY) };
}

/** 드래그 이동: 시작 transform에서 이동량만큼 옮김 */
export function moveTransform(frame: Size, image: Size, start: ImageTransform, dx: number, dy: number) {
  return clampTransform(frame, image, { ...start, x: start.x + dx, y: start.y + dy });
}

/** 확대/축소: 이미지 중심을 유지한 채 scale만 변경 (마우스 휠) */
export function zoomTransform(frame: Size, image: Size, t: ImageTransform, factor: number) {
  return clampTransform(frame, image, { ...t, scale: t.scale * factor });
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

  const scale = clamp(newWidth / base.width, MIN_IMAGE_SCALE, MAX_IMAGE_SCALE);
  const width = base.width * scale;
  const height = base.height * scale;

  // 기준점을 고정한 채 새 중심 계산 (Alt면 중심 그대로)
  const newCenterX = fromCenter ? centerX : anchorX + (handle.dx * width) / 2;
  const newCenterY = fromCenter ? centerY : anchorY + (handle.dy * height) / 2;

  // 빈 영역이 생기지 않도록 마지막에 범위 제한 (최소 scale 규칙 유지)
  return clampTransform(frame, image, {
    scale,
    x: newCenterX - frame.width / 2,
    y: newCenterY - frame.height / 2,
  });
}
