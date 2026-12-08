import type { BannerFill } from '../../types/banner';
import { fillSwatchCss } from '../../utils/fillPaint';
import { rgbToHex, toPercent } from '../../utils/color';
import { HexField, NumberField } from '../ColorPicker/ColorPicker';
import './ColorSection.css';

interface ColorSectionProps {
  fills: BannerFill[];
  onAdd: () => void;
  onChange: (fill: BannerFill) => void;
  onRemove: (id: string) => void;
  /** 색 견본을 누르면 색상 선택 창 열기 (견본 위치를 기준으로 띄움) */
  onOpenPicker: (id: string, anchor: HTMLElement) => void;
  activePickerId: string | null;
}

/**
 * Control Panel "배경 색상" 섹션 — 배너 배경(이미지 아래)에 칠해지는 색 (Figma: 색상 + / 행: 견본·HEX | 투명도 % | 눈 | −)
 * 목록 위쪽 레이어가 배너에서도 위에 그려집니다.
 */
export default function ColorSection({ fills, onAdd, onChange, onRemove, onOpenPicker, activePickerId }: ColorSectionProps) {
  // 화면 목록은 위쪽 = 맨 위 레이어 (Figma 방식), 데이터는 아래 → 위 순서
  const rows = [...fills].reverse();

  return (
    <section className="control-panel__section color-section">
      <div className="color-section__head">
        <h3 className="control-panel__section-title">배경 색상</h3>
        <button type="button" className="color-section__icon-btn" onClick={onAdd} aria-label="배경 색상 추가">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <p className="color-section__hint">이미지 아래, 배너 배경에 칠해지는 색이에요. 글자 색은 바뀌지 않아요.</p>

      {rows.length > 0 && (
        <ul className="color-section__list">
          {rows.map((fill) => (
            <li key={fill.id} className={`color-section__row${fill.visible ? '' : ' is-hidden'}`}>
              <span className={`color-section__value${activePickerId === fill.id ? ' is-active' : ''}`}>
                <button
                  type="button"
                  className="color-section__swatch"
                  style={{ background: fillSwatchCss(fill) }}
                  onClick={(e) => onOpenPicker(fill.id, e.currentTarget)}
                  data-color-picker-anchor
                  aria-label="색상 선택 창 열기"
                />
                {fill.type === 'solid' ? (
                  <HexField value={rgbToHex(fill.color)} onCommit={(rgb) => onChange({ ...fill, color: { ...rgb, a: fill.color.a } })} />
                ) : (
                  <button
                    type="button"
                    className="color-section__gradient-label"
                    onClick={(e) => onOpenPicker(fill.id, e.currentTarget)}
                    data-color-picker-anchor
                  >
                    그라데이션
                  </button>
                )}
              </span>
              <NumberField
                className="color-section__opacity"
                value={fill.type === 'solid' ? toPercent(fill.color.a) : toPercent(fill.opacity)}
                suffix="%"
                label="투명도"
                onCommit={(v) =>
                  fill.type === 'solid'
                    ? onChange({ ...fill, color: { ...fill.color, a: v / 100 } })
                    : onChange({ ...fill, opacity: v / 100 })
                }
              />
              <span className="color-section__actions">
                <button
                  type="button"
                  className="color-section__icon-btn"
                  onClick={() => onChange({ ...fill, visible: !fill.visible })}
                  aria-label={fill.visible ? '색상 숨기기' : '색상 보이기'}
                  aria-pressed={!fill.visible}
                >
                  {fill.visible ? (
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M1.8 10S4.8 4.5 10 4.5 18.2 10 18.2 10 15.2 15.5 10 15.5 1.8 10 1.8 10Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
                      <circle cx="10" cy="10" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M3 3l14 14M8.2 5a7.6 7.6 0 0 1 1.8-.5c5.2 0 8.2 5.5 8.2 5.5a14 14 0 0 1-2.4 3M5.3 6.4A14.5 14.5 0 0 0 1.8 10s3 5.5 8.2 5.5c1.3 0 2.5-.3 3.5-.9" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                  )}
                </button>
                <button type="button" className="color-section__icon-btn" onClick={() => onRemove(fill.id)} aria-label="색상 삭제">
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
