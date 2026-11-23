import logoWordmark from '../../assets/logo/logo-wordmark.svg';
import logoGem from '../../assets/logo/logo-gem.png';
import arrowLeft from '../../assets/icons/arrow-left.svg';
import './Header.css';

interface HeaderProps {
  /** 값이 있으면 로고 왼쪽에 뒤로가기 버튼이 생깁니다 (Editor 화면) */
  onBack?: () => void;
}

/** 모든 화면 상단에 고정으로 들어가는 헤더 (로고 + 서비스명) */
export default function Header({ onBack }: HeaderProps) {
  return (
    <header className="header">
      <div className="header__inner">
        {onBack && (
          <button type="button" className="header__back" onClick={onBack} aria-label="배너 선택으로 돌아가기">
            <img src={arrowLeft} alt="" width={40} height={40} />
          </button>
        )}
        <div className="header__brand">
          <span className="header__logo" aria-label="더현대Hi">
            <img className="header__logo-wordmark" src={logoWordmark} alt="" />
            <img className="header__logo-gem" src={logoGem} alt="" />
          </span>
          <h1 className="header__title">배너 빌더</h1>
        </div>
      </div>
    </header>
  );
}
