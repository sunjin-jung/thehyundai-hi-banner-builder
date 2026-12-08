import type { BannerType } from '../../types/banner';
import { isDraftDirty } from '../../utils/editorDraft';
import './BannerCard.css';

interface BannerCardProps {
  banner: BannerType;
  isSelected: boolean;
  onSelect: (banner: BannerType) => void;
}

/** 배너 유형 카드 1개: 이름 + 사이즈 + 모듈 번호 + 미리보기 (편집하던 배너는 "편집 중" 표시) */
export default function BannerCard({ banner, isSelected, onSelect }: BannerCardProps) {
  const isEditing = isDraftDirty(banner.id);
  return (
    <button
      type="button"
      className={`banner-card${isSelected ? ' is-selected' : ''}`}
      aria-pressed={isSelected}
      onClick={() => onSelect(banner)}
    >
      <div className="banner-card__info">
        <p className="banner-card__name">{banner.name}</p>
        <p className="banner-card__size">
          {banner.width} × {banner.height}px
        </p>
        <p className="banner-card__module">
          {banner.moduleCode} · 모듈번호 {banner.moduleNumber}
        </p>
      </div>

      <div className="banner-card__preview">
        {/* 작업 상태 — 이름(정체)과 구분해 미리보기 왼쪽 위에 표시 → 카드끼리 글자 줄이 어긋나지 않음 */}
        {isEditing && <span className="banner-card__badge">편집 중</span>}
        <img
          className="banner-card__preview-image"
          src={banner.previewImage}
          alt={`${banner.name} 미리보기`}
          loading="lazy"
        />
      </div>
    </button>
  );
}
