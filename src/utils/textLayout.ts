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

/**
 * 실제 렌더링 기준으로 텍스트가 영역을 넘는지 판정.
 * 화면 밖 보이지 않는 측정용 요소에 같은 폭·스타일로 그려 높이를 잽니다.
 * (한글/영문/숫자 폭 차이까지 실제 폰트로 반영됨)
 */
export function measureTextOverflow(measureEl: HTMLElement, config: TextFieldConfig, width: number, text: string) {
  Object.assign(measureEl.style, getTextStyle(config), {
    width: `${width}px`,
    lineHeight: `${config.lineHeight}px`,
    fontSize: `${config.fontSize}px`,
    letterSpacing: config.letterSpacing !== undefined ? `${config.letterSpacing}px` : '',
  });
  measureEl.textContent = text;

  const allowedHeight = config.maxLines * config.lineHeight;
  const renderedHeight = measureEl.scrollHeight;
  const overLines = renderedHeight > allowedHeight + 1; // 1px 오차 허용
  const overChars = config.charLimit !== undefined && [...text].length > config.charLimit;
  return overLines || overChars;
}

/** "메인 타이틀" → "메인 타이틀이" (받침 유무로 이/가 선택) */
export function withSubjectParticle(word: string) {
  const last = word.charCodeAt(word.length - 1);
  const isHangul = last >= 0xac00 && last <= 0xd7a3;
  const hasBatchim = isHangul && (last - 0xac00) % 28 !== 0;
  return `${word}${hasBatchim ? '이' : '가'}`;
}
