import { useEffect, useLayoutEffect, useState } from 'react';
import type { BannerContent, BannerTemplate, TextFieldKey, TextOverflowState } from '../types/banner';
import { measureTextOverflow } from '../utils/textLayout';

const NO_OVERFLOW: TextOverflowState = { mainTitle: false, subtitle: false };
const TEXT_FIELDS: TextFieldKey[] = ['mainTitle', 'subtitle'];

/**
 * [validationState] 필드별로 텍스트가 고정 영역을 넘었는지 계산.
 * 텍스트가 바뀌거나 웹폰트가 늦게 로드되면 다시 계산합니다.
 */
export function useTextOverflow(template: BannerTemplate | undefined, content: BannerContent) {
  const [overflow, setOverflow] = useState<TextOverflowState>(NO_OVERFLOW);
  const [fontVersion, setFontVersion] = useState(0);

  // 폰트 로드가 끝나면 다시 측정 (폰트가 바뀌면 글자 폭이 달라지므로)
  useEffect(() => {
    const remeasure = () => setFontVersion((v) => v + 1);
    document.fonts.ready.then(remeasure);
    document.fonts.addEventListener('loadingdone', remeasure);
    return () => document.fonts.removeEventListener('loadingdone', remeasure);
  }, []);

  useLayoutEffect(() => {
    if (!template) {
      setOverflow(NO_OVERFLOW);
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

    const next = { ...NO_OVERFLOW };
    TEXT_FIELDS.forEach((field) => {
      next[field] = measureTextOverflow(measureEl, template.textConfig[field], template.contentStack.width, content[field]);
    });
    measureEl.remove();

    setOverflow((prev) => (prev.mainTitle === next.mainTitle && prev.subtitle === next.subtitle ? prev : next));
  }, [template, content.mainTitle, content.subtitle, fontVersion]);

  return overflow;
}
