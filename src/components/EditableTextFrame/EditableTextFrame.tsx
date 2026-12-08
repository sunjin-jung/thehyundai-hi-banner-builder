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
 * - 평소: 허용 줄 수 안이면 그대로, 넘치면 숨기지 않고 모든 줄 + 빨간 테두리로 표시 (원문은 그대로)
 * - 클릭: 같은 자리에서 바로 편집 (전체 원문이 보임)
 * - 한 줄 텍스트(maxLines 1): 한 줄을 넘는 입력은 받지 않음 (Enter 줄바꿈도 막음)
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
  // 한 줄 텍스트는 한 줄 높이까지만 (그 이상 입력은 막음). 여러 줄 텍스트는 넘쳐도 모든 줄을 보여줌
  const maxHeight = config.maxLines * config.lineHeight;
  const isSingleLine = config.maxLines === 1;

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
          // 한 줄 텍스트는 끝의 띄어쓰기도 자리를 차지하게 (break-spaces) → 공백도 한 줄을 넘으면 막힘
          style={{ ...textStyle, ...(isSingleLine && { maxHeight, whiteSpace: 'break-spaces' }) }}
          initialValue={value}
          placeholder={config.placeholder}
          label={config.label}
          // 한 줄 텍스트는 한 줄 높이를 넘으면 더 입력되지 않음
          limitHeight={isSingleLine ? maxHeight : undefined}
          onChange={onChange}
          onEndEdit={onEndEdit}
        />
      ) : value ? (
        // 줄 수를 넘으면 자르지 않고 전부 보여줌 (빨간 테두리로 초과 표시)
        <div className="text-frame__text" style={{ ...textStyle, WebkitLineClamp: isOverflow ? 'none' : config.maxLines }}>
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
  /** 이 높이를 넘는 입력은 되돌림 (없으면 제한 없음 — 넘쳐도 입력은 되고 오류만 표시) */
  limitHeight?: number;
  onChange: (value: string) => void;
  onEndEdit: () => void;
}

/** 입력창 안 커서 위치 (글자 수) */
function getCaretOffset(el: HTMLElement) {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return 0;
  const current = selection.getRangeAt(0);
  const range = document.createRange();
  range.selectNodeContents(el);
  range.setEnd(current.endContainer, current.endOffset);
  return range.toString().length;
}

/** 입력창 안 커서를 offset 글자 위치로 옮김 */
function setCaretOffset(el: HTMLElement, offset: number) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let left = offset;
  let node = walker.nextNode();
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false); // 기본: 맨 끝
  while (node) {
    const length = node.textContent?.length ?? 0;
    if (left <= length) {
      range.setStart(node, left);
      range.collapse(true);
      break;
    }
    left -= length;
    node = walker.nextNode();
  }
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** 편집 중 입력창. 처음 열릴 때 원문 전체를 넣고, 이후엔 입력한 그대로 둡니다. */
function TextInput({ style, initialValue, placeholder, label, limitHeight, onChange, onEndEdit }: TextInputProps) {
  const ref = useRef<HTMLDivElement>(null);
  /** 마지막으로 허용된 문구 (한 줄을 넘으면 이 값으로 되돌림) */
  const lastValidRef = useRef(initialValue);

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

  /**
   * 입력이 바뀔 때마다 호출.
   * 한 줄 제한이 있고 글자가 늘어서 영역을 넘으면 → 방금 입력한 글자를 취소하고 커서는 입력하던 자리로.
   * (지우는 중이면 넘친 상태여도 그대로 둠 — 이미 긴 문구도 줄여 나갈 수 있게)
   */
  const commitInput = () => {
    const el = ref.current;
    if (!el) return;
    const value = readValue();
    const previous = lastValidRef.current;
    // 넘침 판정: 줄이 늘었거나(높이), 이어진 띄어쓰기처럼 줄바꿈 안 되는 글자가 옆으로 넘쳤거나(폭)
    const isOver = el.scrollHeight > (limitHeight ?? Infinity) + 1 || el.scrollWidth > el.clientWidth + 1;
    if (limitHeight !== undefined && value.length > previous.length && isOver) {
      const caret = getCaretOffset(el) - (value.length - previous.length);
      el.textContent = previous;
      setCaretOffset(el, Math.max(0, caret));
      onChange(previous);
      return;
    }
    lastValidRef.current = value;
    onChange(value);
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
      onInput={(e) => {
        // 한글 조합 중에는 화면만 갱신하고, 글자가 완성되면(compositionend) 한 줄 초과를 검사
        if ((e.nativeEvent as InputEvent).isComposing) onChange(readValue());
        else commitInput();
      }}
      onCompositionEnd={commitInput}
      onPaste={handlePaste}
      onBlur={onEndEdit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          ref.current?.blur();
        }
        // 한 줄 텍스트는 Enter 줄바꿈 없음
        if (e.key === 'Enter' && limitHeight !== undefined && !e.nativeEvent.isComposing) e.preventDefault();
      }}
    />
  );
}
