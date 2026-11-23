import type { BannerType } from '../../types/banner';
import BannerCard from '../BannerCard/BannerCard';
import './BannerGrid.css';

interface BannerGridProps {
  banners: BannerType[];
  selectedId: string | null;
  onSelect: (banner: BannerType) => void;
}

/** 카드 목록을 반응형 그리드로 배치 (데이터 개수만큼 카드 자동 생성) */
export default function BannerGrid({ banners, selectedId, onSelect }: BannerGridProps) {
  return (
    <ul className="banner-grid">
      {banners.map((banner) => (
        <li key={banner.id} className="banner-grid__item">
          <BannerCard
            banner={banner}
            isSelected={banner.id === selectedId}
            onSelect={onSelect}
          />
        </li>
      ))}
    </ul>
  );
}
