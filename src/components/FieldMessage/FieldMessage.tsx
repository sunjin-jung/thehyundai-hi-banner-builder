import type { ReactNode } from 'react';
import './FieldMessage.css';

interface FieldMessageProps {
  tone: 'error' | 'info';
  children: ReactNode;
}

/** 입력 영역 아래 안내/오류 문구 (Figma: ⓘ 아이콘 20 + 간격 4 + 14px Medium) */
export default function FieldMessage({ tone, children }: FieldMessageProps) {
  return (
    <p className={`field-message field-message--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <svg className="field-message__icon" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="10" cy="10" r="6.75" strokeWidth="1.5" stroke="currentColor" />
        <path d="M10 9.625V13.125" strokeWidth="1.75" strokeLinecap="round" stroke="currentColor" />
        <circle cx="10" cy="6.75" r="0.875" fill="currentColor" />
      </svg>
      <span>{children}</span>
    </p>
  );
}
