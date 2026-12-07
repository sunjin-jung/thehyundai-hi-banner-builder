import { useEffect, useLayoutEffect, useState } from 'react';
import type { BannerContent, BannerTemplate, TextFieldKey, TextOverflowState } from '../types/banner';
import { measureTextOverflow } from '../utils/textLayout';

const NO_OVERFLOW: TextOverflowState = { mainTitle: false, subtitle: false };

/** 이 Template에서 실제로 쓰는 텍스트 필드 목록 (예: 띠 배너는 mainTitle만) */
export const getTextFields = (template: BannerTemplate | undefined): TextFieldKey[] =>
  template ? (Object.keys(template.textConfig) as TextFieldKey[]) : [];

/**
 * [validationState] 배너마다 필드별로 텍스트가 허용 줄 수를 넘었는지 계산.
 * contents[i]의 결과가 반환값[i]에 들어갑니다. (배너가 1개면 길이 1)
 * 텍스트가 바뀌거나 웹폰트가 늦게 로드되면 다시 계산합니다.
 */
export function useTextOverflow(template: BannerTemplate | undefined, contents: BannerContent[]) {
  const [overflow, setOverflow] = useState<TextOverflowState[]>([]);
  const [fontVersion, setFontVersion] = useState(0);

  // 폰트 로드가 끝나면 다시 측정 (폰트가 바뀌면 글자 폭이 달라지므로)
  useEffect(() => {
    const remeasure = () => setFontVersion((v) => v + 1);
    document.fonts.ready.then(remeasure);
    document.fonts.addEventListener('loadingdone', remeasure);
    return () => document.fonts.removeEventListener('loadingdone', remeasure);
  }, []);

  // 문구가 바뀔 때만 다시 계산하도록 비교용 키 생성
  const textKey = JSON.stringify(contents.map((c) => [c.mainTitle, c.subtitle]));

  useLayoutEffect(() => {
    if (!template) {
      setOverflow(contents.map(() => NO_OVERFLOW));
      return;
    }
    // 화면에 보이지 않는 측정용 요소
    const measureEl = document.createElement('div');
    measureEl.setAttribute('aria-hidden', 'true');
    Object.assign(measureEl.style, {
      position: 'absolute',
      left: '-10000px',
      top: '0',
      visibility: 'hidden',
      pointerEvents: 'none',
    });
    document.body.appendChild(measureEl);

    const next = contents.map((content) => {
      const result = { ...NO_OVERFLOW };
      getTextFields(template).forEach((field) => {
        const config = template.textConfig[field];
        if (config) result[field] = measureTextOverflow(measureEl, config, template.contentStack.width, content[field]);
      });
      return result;
    });
    measureEl.remove();

    setOverflow((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, textKey, fontVersion]);

  return overflow;
}
