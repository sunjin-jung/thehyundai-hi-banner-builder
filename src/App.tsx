import { useEffect, useState } from 'react';
import { hasDirtyDraft } from './utils/editorDraft';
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

  // 편집한 내용은 이 탭에서만 보관 → 새로고침·탭 닫기 전에 브라우저 확인 창
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!hasDirtyDraft()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  if (selectedBanner) {
    return (
      <>
        <Header onBack={() => setSelectedBanner(null)} />
        {/* key: 배너마다 Editor를 따로 시작 (같은 배너로 돌아오면 보관한 편집 내용으로 이어서) */}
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
