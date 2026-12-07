import type { ReactNode } from 'react';
import { PREVIEW_SCALE } from '../../utils/bannerFrame';
import { ADD_BUTTON_GAP, ADD_BUTTON_HEIGHT } from '../StripBannerStack/StripBannerStack';
import './SquareBannerGrid.css';

/*
  정방형 2열 묶음 여백·간격 (Figma 18:2001, 화면 표시 기준 px — 폭 375)
  Figma 화면을 확대해서 잰 값입니다. 바꾸려면 여기 숫자만 수정하세요.
*/
export const GRID_PADDING_TOP = 40;
export const GRID_PADDING_BOTTOM = 36;
export const GRID_PADDING_X = 16;
/** 왼쪽 ↔ 오른쪽 배너 간격 */
export const GRID_COLUMN_GAP = 7;
/** 위 줄 타이틀 ↔ 아래 줄 이미지 간격 */
export const GRID_ROW_GAP = 16;
/** 이미지 ↔ 타이틀 간격 (SquareBanner.css의 gap과 같은 값) */
export const TITLE_GAP = 8;

/**
 * 정방형 2열 묶음 전체의 화면 표시 크기 (Workspace 맞춤 계산용)
 * @param titleHeight 타이틀 한 줄 높이 (텍스트·뱃지를 모두 끄면 0)
 */
export function getSquareGridSize(
  banner: { width: number; height: number },
  count: number,
  titleHeight: number,
  canAdd: boolean,
) {
  const card = banner.width * PREVIEW_SCALE;
  const rows = Math.ceil(count / 2);
  const rowHeight = banner.height * PREVIEW_SCALE + (titleHeight ? TITLE_GAP + titleHeight : 0);
  const width = GRID_PADDING_X * 2 + card * 2 + GRID_COLUMN_GAP;
  const gridHeight = GRID_PADDING_TOP + rows * rowHeight + (rows - 1) * GRID_ROW_GAP + GRID_PADDING_BOTTOM;
  return { width, height: gridHeight + (canAdd ? ADD_BUTTON_GAP + ADD_BUTTON_HEIGHT : 0) };
}

interface SquareBannerGridProps {
  banner: { width: number; height: number };
  children: ReactNode;
  canAdd: boolean;
  onAdd: () => void;
  maxBanners: number;
}

/** 정방형 배너를 2열로 배치하고, 아래에 "+ 배너 추가" 버튼 (Editor 전용) */
export default function SquareBannerGrid({ banner, children, canAdd, onAdd, maxBanners }: SquareBannerGridProps) {
  const card = banner.width * PREVIEW_SCALE;
  return (
    <div className="square-grid">
      <div
        className="square-grid__module"
        style={{
          padding: `${GRID_PADDING_TOP}px ${GRID_PADDING_X}px ${GRID_PADDING_BOTTOM}px`,
          // 배너가 1개여도 2열 폭(375) 유지
          gridTemplateColumns: `repeat(2, ${card}px)`,
          columnGap: GRID_COLUMN_GAP,
          rowGap: GRID_ROW_GAP,
        }}
      >
        {children}
      </div>
      {canAdd && (
        <button
          type="button"
          className="strip-stack__add"
          style={{ height: ADD_BUTTON_HEIGHT, marginTop: ADD_BUTTON_GAP }}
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
