import toggleOn from '../../assets/icons/toggle-on.svg';
import toggleOff from '../../assets/icons/toggle-off.svg';
import './Toggle.css';

interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** true면 누를 수 없고 흐리게 표시 */
  disabled?: boolean;
}

/** ON/OFF 스위치 (66×36) — 라벨이 위에 붙는 형태 */
export default function Toggle({ label, checked, onChange, disabled = false }: ToggleProps) {
  return (
    <div className={`toggle${disabled ? ' is-disabled' : ''}`}>
      <span className="toggle__label">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className="toggle__switch"
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        {/* 비활성일 때는 켜짐 여부와 관계없이 회색(#DEE0E5) 트랙으로 표시 */}
        <img src={checked && !disabled ? toggleOn : toggleOff} alt="" width={66} height={36} />
      </button>
    </div>
  );
}
