/**
 * 텍스트 영역 계산 모음.
 * Preview 표시·편집·overflow 측정이 모두 같은 스타일 함수를 써서
 * "보이는 것"과 "판정하는 것"이 어긋나지 않게 합니다.
 */
import type { CSSProperties } from 'react';
import type { TextFieldConfig } from '../types/banner';

/** 글자 모양 스타일 (폰트·줄간격·정렬·줄바꿈 규칙) */
export function getTextStyle(config: TextFieldConfig): CSSProperties {
  return {
    fontSize: config.fontSize,
    lineHeight: `${config.lineHeight}px`,
    fontWeight: config.fontWeight,
    letterSpacing: config.letterSpacing,
    color: config.color,
    textAlign: config.textAlign,
    whiteSpace: 'pre-wrap', // 입력한 줄바꿈 유지
    overflowWrap: 'break-word', // 긴 영문/URL도 영역 안에서 줄바꿈
  };
}

/** 측정용 요소에 텍스트 스타일·폭을 입힘 */
function applyMeasureStyle(measureEl: HTMLElement, config: TextFieldConfig, width: number) {
  Object.assign(measureEl.style, getTextStyle(config), {
    width: `${width}px`,
    lineHeight: `${config.lineHeight}px`,
    fontSize: `${config.fontSize}px`,
    letterSpacing: config.letterSpacing !== undefined ? `${config.letterSpacing}px` : '',
    // 한 줄 텍스트: 끝의 띄어쓰기도 자리를 차지 (미리보기 입력창과 같은 규칙)
    whiteSpace: config.maxLines === 1 ? 'break-spaces' : 'pre-wrap',
  });
}

/**
 * 실제 렌더링 기준 줄 수 (빈 문구는 0줄).
 * 화면 밖 보이지 않는 측정용 요소에 같은 폭·스타일로 그려 높이를 잽니다.
 * (한글/영문/숫자 폭 차이까지 실제 폰트로 반영됨)
 */
export function measureLineCount(measureEl: HTMLElement, config: TextFieldConfig, width: number, text: string) {
  if (!text) return 0;
  applyMeasureStyle(measureEl, config, width);
  measureEl.textContent = text;
  return Math.max(1, Math.round(measureEl.scrollHeight / config.lineHeight));
}

/** 줄 수 또는 글자 수 제한을 넘는지 */
export function isTextOverflow(config: TextFieldConfig, lines: number, text: string) {
  const overChars = config.charLimit !== undefined && [...text].length > config.charLimit;
  return lines > config.maxLines || overChars;
}

/** 화면 밖 측정용 요소를 잠깐 만들어 fn을 실행 (끝나면 제거) */
export function withMeasureElement<T>(fn: (measureEl: HTMLElement) => T): T {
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
  try {
    return fn(measureEl);
  } finally {
    measureEl.remove();
  }
}

/** 텍스트 1개의 줄 수 (측정용 요소를 따로 만들 때) */
export const countTextLines = (config: TextFieldConfig, width: number, text: string) =>
  withMeasureElement((el) => measureLineCount(el, config, width, text));

/**
 * 뱃지가 타이틀과 한 줄에 나란히 있는 배너(띠·정방형)에서 뱃지가 차지하는 폭.
 * 뱃지 스타일(10px Medium, 좌우 여백 4)과 같은 조건으로 잽니다.
 */
export function measureBadgeWidth(text: string) {
  if (!text) return 0;
  return withMeasureElement((el) => {
    Object.assign(el.style, {
      display: 'inline-block',
      width: 'auto',
      padding: '0 4px',
      fontSize: '10px',
      fontWeight: '500',
      letterSpacing: '-0.25px',
      whiteSpace: 'nowrap',
    });
    el.textContent = text;
    return el.getBoundingClientRect().width;
  });
}

/** "메인 타이틀" → "메인 타이틀이" (받침 유무로 이/가 선택) */
export function withSubjectParticle(word: string) {
  const last = word.charCodeAt(word.length - 1);
  const isHangul = last >= 0xac00 && last <= 0xd7a3;
  const hasBatchim = isHangul && (last - 0xac00) % 28 !== 0;
  return `${word}${hasBatchim ? '이' : '가'}`;
}
