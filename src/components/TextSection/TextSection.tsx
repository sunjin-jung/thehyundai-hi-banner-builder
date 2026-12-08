import { useRef, type ChangeEvent, type CompositionEvent, type RefObject } from 'react';
import type { BannerContent, BannerTemplate, TextFieldKey } from '../../types/banner';
import { countTextLines } from '../../utils/textLayout';
import { getTextFields } from '../../hooks/useTextOverflow';
import './TextSection.css';

type TextInputElement = HTMLInputElement | HTMLTextAreaElement;

interface TextSectionProps {
  template: BannerTemplate;
  /** 선택한 배너의 문구 */
  content: BannerContent;
  /** 필드별 현재 줄 수 (미리보기와 같은 측정값) */
  lines: Record<TextFieldKey, number>;
  /** 텍스트가 실제로 쓸 수 있는 폭 (뱃지가 붙으면 좁아짐) */
  textWidth: number;
  onChange: (field: TextFieldKey, value: string) => void;
}

/**
 * Control Panel "텍스트" 섹션 — 타이틀을 패널에서도 입력 (미리보기 직접 편집과 같은 값).
 * - 빈 칸에는 회색 예시 문구(placeholder)만 보이고, 입력하면 바로 그 자리에 들어감
 * - 오른쪽 "1/2줄": 실제 미리보기 기준 줄 수. 넘으면 빨간색
 * - 한 줄 텍스트는 한 줄을 넘는 입력을 받지 않음 (미리보기 편집과 같은 규칙)
 */
export default function TextSection({ template, content, lines, textWidth, onChange }: TextSectionProps) {
  const fields = getTextFields(template);

  return (
    <section className="control-panel__section">
      <h3 className="control-panel__section-title">텍스트</h3>
      <div className="text-section__fields">
        {fields.map((field) => (
          <TextField
            key={field}
            field={field}
            template={template}
            value={content[field]}
            lines={lines[field]}
            textWidth={textWidth}
            onChange={(value) => onChange(field, value)}
          />
        ))}
      </div>
    </section>
  );
}

interface TextFieldProps {
  field: TextFieldKey;
  template: BannerTemplate;
  value: string;
  lines: number;
  textWidth: number;
  onChange: (value: string) => void;
}

function TextField({ field, template, value, lines, textWidth, onChange }: TextFieldProps) {
  const config = template.textConfig[field]!;
  const isSingleLine = config.maxLines === 1;
  const isOver = lines > config.maxLines;
  const inputId = `text-field-${field}`;
  const ref = useRef<TextInputElement>(null);

  const fits = (text: string) => countTextLines(config, textWidth, text) <= 1;

  /**
   * 한 줄 텍스트: 한글 조합이 끝났을 때 한 줄을 넘으면 커서 앞 글자를 지워서 맞춤
   * (조합 중에 값을 되돌리면 한글 입력기가 꼬이므로 조합이 끝난 뒤에 처리)
   */
  const fitAfterComposition = (e: CompositionEvent<TextInputElement>) => {
    if (!isSingleLine) return;
    const el = e.currentTarget;
    let text = el.value;
    let caret = el.selectionStart ?? text.length;
    if (fits(text)) return;
    while (caret > 0 && !fits(text)) {
      text = text.slice(0, caret - 1) + text.slice(caret);
      caret -= 1;
    }
    onChange(text);
    requestAnimationFrame(() => ref.current?.setSelectionRange(caret, caret));
  };

  const handleChange = (e: ChangeEvent<TextInputElement>) => {
    const next = e.target.value;
    const composing = (e.nativeEvent as InputEvent).isComposing;
    // 한 줄 텍스트: 글자가 늘어서 한 줄을 넘으면 입력을 받지 않음 (지우는 건 항상 허용)
    if (isSingleLine && !composing && next.length > value.length && !fits(next)) return;
    onChange(next);
  };

  const common = {
    id: inputId,
    className: `text-section__input${isOver ? ' is-over' : ''}`,
    value,
    // 한 줄 입력칸은 줄바꿈을 띄어쓰기로 (여러 줄 칸은 예시 문구 줄바꿈 그대로)
    placeholder: isSingleLine ? config.placeholder.replace(/\n/g, ' ') : config.placeholder,
    onChange: handleChange,
    onCompositionEnd: fitAfterComposition,
    'aria-invalid': isOver,
  };

  return (
    <div className="text-section__field">
      <div className="text-section__head">
        <label htmlFor={inputId} className="text-section__label">
          {config.label}
        </label>
        <span className={`text-section__counter${isOver ? ' is-over' : ''}`} aria-live="polite">
          {lines}/{config.maxLines}줄
        </span>
      </div>
      {isSingleLine ? (
        <input ref={ref as RefObject<HTMLInputElement>} type="text" {...common} />
      ) : (
        <textarea ref={ref as RefObject<HTMLTextAreaElement>} rows={config.maxLines} {...common} />
      )}
    </div>
  );
}
