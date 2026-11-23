import type { BannerType } from '../../types/banner';
import './BannerCard.css';

interface BannerCardProps {
  banner: BannerType;
  isSelected: boolean;
  onSelect: (banner: BannerType) => void;
}

/** 배너 유형 카드 1개: 이름 + 사이즈 + 미리보기 */
export default function BannerCard({ banner, isSelected, onSelect }: BannerCardProps) {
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
      </div>

      <div className="banner-card__preview">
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
