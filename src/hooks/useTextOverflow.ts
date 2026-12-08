import { useEffect, useLayoutEffect, useState } from 'react';
import type { BannerContent, BannerTemplate, TextFieldKey, TextOverflowState } from '../types/banner';
import { isTextOverflow, measureBadgeWidth, measureLineCount, withMeasureElement } from '../utils/textLayout';

const NO_OVERFLOW: TextOverflowState = { mainTitle: false, subtitle: false };
const NO_LINES: Record<TextFieldKey, number> = { mainTitle: 0, subtitle: 0 };

/** 배너 1개의 텍스트 측정 결과 */
export interface TextLayoutState {
  /** 필드별 실제 줄 수 (빈 칸은 0) — 패널의 "1/2줄" 표시에 사용 */
  lines: Record<TextFieldKey, number>;
  /** 필드별 허용 줄 수 초과 여부 */
  overflow: TextOverflowState;
}

/** 이 Template에서 실제로 쓰는 텍스트 필드 목록 (예: 띠 배너는 mainTitle만) */
export const getTextFields = (template: BannerTemplate | undefined): TextFieldKey[] =>
  template ? (Object.keys(template.textConfig) as TextFieldKey[]) : [];

/**
 * 텍스트가 실제로 쓸 수 있는 폭.
 * 띠·정방형 배너는 뱃지를 켜면 타이틀 왼쪽에 뱃지가 붙으므로 그만큼 좁아짐.
 */
export function getTextWidth(template: BannerTemplate, content: BannerContent, showBadge: boolean) {
  const { width, badgeGap } = template.contentStack;
  if (!template.badgeInline || !showBadge || !content.badge.text) return width;
  return width - measureBadgeWidth(content.badge.text) - badgeGap;
}

/**
 * [validationState] 배너마다 필드별 줄 수와 허용 줄 수 초과 여부를 계산.
 * contents[i]의 결과가 반환값[i]에 들어갑니다. (배너가 1개면 길이 1)
 * 텍스트·뱃지 표시가 바뀌거나 웹폰트가 늦게 로드되면 다시 계산합니다.
 */
export function useTextOverflow(template: BannerTemplate | undefined, contents: BannerContent[], showBadge: boolean) {
  const [layout, setLayout] = useState<TextLayoutState[]>([]);
  const [fontVersion, setFontVersion] = useState(0);

  // 폰트 로드가 끝나면 다시 측정 (폰트가 바뀌면 글자 폭이 달라지므로)
  useEffect(() => {
    const remeasure = () => setFontVersion((v) => v + 1);
    document.fonts.ready.then(remeasure);
    document.fonts.addEventListener('loadingdone', remeasure);
    return () => document.fonts.removeEventListener('loadingdone', remeasure);
  }, []);

  // 문구가 바뀔 때만 다시 계산하도록 비교용 키 생성
  const textKey = JSON.stringify(contents.map((c) => [c.mainTitle, c.subtitle, c.badge.text]));

  useLayoutEffect(() => {
    const next = template
      ? withMeasureElement((measureEl) =>
          contents.map((content) => {
            const result: TextLayoutState = { lines: { ...NO_LINES }, overflow: { ...NO_OVERFLOW } };
            const width = getTextWidth(template, content, showBadge);
            getTextFields(template).forEach((field) => {
              const config = template.textConfig[field];
              if (!config) return;
              const lines = measureLineCount(measureEl, config, width, content[field]);
              result.lines[field] = lines;
              result.overflow[field] = isTextOverflow(config, lines, content[field]);
            });
            return result;
          }),
        )
      : contents.map(() => ({ lines: { ...NO_LINES }, overflow: { ...NO_OVERFLOW } }));

    setLayout((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, textKey, showBadge, fontVersion]);

  return layout;
}
