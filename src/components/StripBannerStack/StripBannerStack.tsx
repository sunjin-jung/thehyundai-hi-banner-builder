import type { ReactNode } from 'react';
import { PREVIEW_SCALE } from '../../utils/bannerFrame';
import './StripBannerStack.css';

/** 배너 사이 간격 (Figma 8px, 화면 표시 기준) */
export const STRIP_GAP = 8;
/** "+ 배너 추가" 버튼 높이와 위 간격 */
export const ADD_BUTTON_HEIGHT = 36;
export const ADD_BUTTON_GAP = 12;

/** 띠 배너 묶음 전체의 화면 표시 크기 (Workspace 맞춤 계산용) */
export function getStripStackSize(banner: { width: number; height: number }, count: number, canAdd: boolean) {
  const width = banner.width * PREVIEW_SCALE;
  const bannersHeight = banner.height * PREVIEW_SCALE * count + STRIP_GAP * (count - 1);
  return { width, height: bannersHeight + (canAdd ? ADD_BUTTON_GAP + ADD_BUTTON_HEIGHT : 0) };
}

interface StripBannerStackProps {
  children: ReactNode;
  canAdd: boolean;
  onAdd: () => void;
  maxBanners: number;
}

/** 띠 배너 여러 장을 세로로 쌓고, 아래에 "+ 배너 추가" 버튼 (Editor 전용) */
export default function StripBannerStack({ children, canAdd, onAdd, maxBanners }: StripBannerStackProps) {
  return (
    <div className="strip-stack" style={{ gap: STRIP_GAP }}>
      {children}
      {canAdd && (
        <button
          type="button"
          className="strip-stack__add"
          style={{ height: ADD_BUTTON_HEIGHT, marginTop: ADD_BUTTON_GAP - STRIP_GAP }}
          onClick={onAdd}
          data-preview-control
          data-editor-ui
        >
          + 배너 추가 <span className="strip-stack__limit">(최대 {maxBanners}개)</span>
        </button>
      )}
    </div>
  );
}
