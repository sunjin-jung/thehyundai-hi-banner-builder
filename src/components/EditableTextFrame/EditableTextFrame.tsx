import { useLayoutEffect, useRef, type CSSProperties, type ClipboardEvent } from 'react';
import type { TextFieldConfig } from '../../types/banner';
import { getTextStyle } from '../../utils/textLayout';
import './EditableTextFrame.css';

interface EditableTextFrameProps {
  config: TextFieldConfig;
  /** 사용자가 입력한 원문 (전체) */
  value: string;
  isEditing: boolean;
  isOverflow: boolean;
  onStartEdit: () => void;
  onChange: (value: string) => void;
  onEndEdit: () => void;
}

/**
 * 배너 위 텍스트 1개 (contentStack 안의 한 칸).
 * - 폰트·줄간격·정렬은 Template config로 고정, 폭은 Stack 폭을 따름
 * - 높이 = 실제 표시 줄 수 × lineHeight (최대 maxLines줄) → 줄 수에 따라 Stack이 위아래로 움직임
 * - 평소: 허용 줄 수까지만 보여주고 넘치면 끝을 "…"로 표시 (CSS로만 자름 → 원문은 그대로)
 * - 클릭: 같은 자리에서 바로 편집 (전체 원문이 보임)
 */
export default function EditableTextFrame({
  config,
  value,
  isEditing,
  isOverflow,
  onStartEdit,
  onChange,
  onEndEdit,
}: EditableTextFrameProps) {
  const frameStyle: CSSProperties = { opacity: config.opacity };
  const textStyle = getTextStyle(config);
  // 편집 중에도 최대 줄 수 높이까지만 차지 (넘치는 부분은 입력창 안에서 스크롤)
  const maxHeight = config.maxLines * config.lineHeight;

  return (
    <div
      className={`text-frame${isEditing ? ' is-editing' : ''}${isOverflow ? ' is-overflow' : ''}`}
      style={frameStyle}
      onPointerDown={(e) => {
        // 이미지 선택/드래그로 이어지지 않도록 여기서 멈춤
        e.stopPropagation();
        if (!isEditing) {
          // 클릭의 기본 포커스 이동이 방금 연 입력창의 포커스를 빼앗지 않도록
          e.preventDefault();
          onStartEdit();
        }
      }}
    >
      {isEditing ? (
        <TextInput
          style={{ ...textStyle, maxHeight }}
          initialValue={value}
          placeholder={config.placeholder}
          label={config.label}
          onChange={onChange}
          onEndEdit={onEndEdit}
        />
      ) : value ? (
        <div className="text-frame__text" style={{ ...textStyle, WebkitLineClamp: config.maxLines }}>
          {value}
        </div>
      ) : (
        // 비어 있을 때만 보이는 안내 문구 (Editor 전용 — Export 제외)
        <div className="text-frame__placeholder" style={textStyle} data-editor-ui>
          {config.placeholder}
        </div>
      )}
    </div>
  );
}

interface TextInputProps {
  style: CSSProperties;
  initialValue: string;
  placeholder: string;
  label: string;
  onChange: (value: string) => void;
  onEndEdit: () => void;
}

/** 편집 중 입력창. 처음 열릴 때 원문 전체를 넣고, 이후엔 입력한 그대로 둡니다. */
function TextInput({ style, initialValue, placeholder, label, onChange, onEndEdit }: TextInputProps) {
  const ref = useRef<HTMLDivElement>(null);

  // 열릴 때 1번만: 원문 채우기 + 포커스 + 커서를 맨 끝으로
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.textContent = initialValue;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const readValue = () => {
    const text = ref.current?.innerText ?? '';
    // 브라우저가 끝에 붙이는 빈 줄 하나는 제거
    return text.endsWith('\n') && !text.endsWith('\n\n') ? text.slice(0, -1) : text;
  };

  // 붙여넣기는 서식 없이 글자만
  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  };

  return (
    <div
      ref={ref}
      className="text-frame__input"
      style={style}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      data-placeholder={placeholder}
      onInput={() => onChange(readValue())}
      onPaste={handlePaste}
      onBlur={onEndEdit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          ref.current?.blur();
        }
      }}
    />
  );
}
