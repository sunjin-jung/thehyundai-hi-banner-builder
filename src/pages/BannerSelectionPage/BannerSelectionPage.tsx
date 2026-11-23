import { bannerTypes } from '../../data/bannerTypes';
import type { BannerType } from '../../types/banner';
import BannerGrid from '../../components/BannerGrid/BannerGrid';
import './BannerSelectionPage.css';

interface BannerSelectionPageProps {
  selectedId: string | null;
  onSelectBanner: (banner: BannerType) => void;
}

/** 첫 화면: 제작할 배너 유형 선택 */
export default function BannerSelectionPage({
  selectedId,
  onSelectBanner,
}: BannerSelectionPageProps) {
  return (
    <main className="selection-page">
      <div className="selection-page__content">
        <BannerGrid banners={bannerTypes} selectedId={selectedId} onSelect={onSelectBanner} />
      </div>
    </main>
  );
}
