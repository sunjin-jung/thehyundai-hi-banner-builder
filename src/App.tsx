import { useState } from 'react';
import Header from './components/Header/Header';
import BannerSelectionPage from './pages/BannerSelectionPage/BannerSelectionPage';
import EditorPage from './pages/EditorPage/EditorPage';
import type { BannerType } from './types/banner';

/**
 * 앱의 뼈대 — 화면 전환만 담당합니다.
 * - 선택된 배너가 없으면: 배너 선택 화면
 * - 선택된 배너가 있으면: Editor 화면 (헤더에 뒤로가기 버튼 표시)
 */
export default function App() {
  const [selectedBanner, setSelectedBanner] = useState<BannerType | null>(null);

  if (selectedBanner) {
    return (
      <>
        <Header onBack={() => setSelectedBanner(null)} />
        {/* key: 다른 배너로 다시 들어오면 Editor 상태를 새로 시작 */}
        <EditorPage key={selectedBanner.id} banner={selectedBanner} />
      </>
    );
  }

  return (
    <>
      <Header />
      <BannerSelectionPage selectedId={null} onSelectBanner={setSelectedBanner} />
    </>
  );
}
