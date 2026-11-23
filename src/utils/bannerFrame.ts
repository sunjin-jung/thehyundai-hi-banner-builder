/**
 * 배너 좌표계 두 가지를 한곳에서 관리합니다.
 *
 * 1) Banner Frame (실제 규격) — Banner Config의 width/height 그대로 (예: 750×936)
 *    · 이미지 transform(x, y)은 이 좌표계 기준으로 저장
 *    · Export 결과 크기도 이것
 *
 * 2) Preview Frame (화면 표시용) — Editor에서 배너를 그리는 기본 크기 (예: 375×468)
 *    · 실제 규격 × PREVIEW_SCALE
 *    · 텍스트 위치·크기(bannerTemplates.ts)는 이 크기 기준으로 디자인되어 있음
 *    · 여기에 Workspace Zoom(Fit / 확대·축소)이 추가로 곱해져 화면에 보임
 *
 * → 화면에 몇 px로 보이든, 실제 데이터와 Export는 항상 Banner Frame 기준입니다.
 */
import type { BannerType } from '../types/banner';
import type { Rect, Size } from './imageTransform';

/** 실제 규격 → Editor 기본 표시 크기 비율 (750 → 375) */
export const PREVIEW_SCALE = 0.5;

/** 실제 규격 (Export 크기) */
export const getBannerFrame = (banner: Pick<BannerType, 'width' | 'height'>): Size => ({
  width: banner.width,
  height: banner.height,
});

/** 화면 표시용 기본 크기 */
export const getPreviewFrame = (banner: Pick<BannerType, 'width' | 'height'>): Size => ({
  width: banner.width * PREVIEW_SCALE,
  height: banner.height * PREVIEW_SCALE,
});

/** 실제 좌표의 사각형 → 화면 표시용 사각형 */
export const toPreviewRect = (rect: Rect): Rect => ({
  left: rect.left * PREVIEW_SCALE,
  top: rect.top * PREVIEW_SCALE,
  width: rect.width * PREVIEW_SCALE,
  height: rect.height * PREVIEW_SCALE,
});
