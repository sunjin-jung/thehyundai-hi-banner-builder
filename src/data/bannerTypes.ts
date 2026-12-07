/**
 * 배너 유형 목록 (더미 데이터).
 * 실제 사내 데이터가 정해지면 이 배열만 수정하면 카드가 자동으로 바뀝니다.
 * 카드 순서 = 배열 순서입니다.
 *
 * ▶ isEditorReady: true인 배너만 Editor가 열리고, false면 "준비 중" 화면이 보입니다.
 *   Editor를 만든 배너는 이 값만 true로 바꾸면 됩니다.
 */
import type { BannerType } from '../types/banner';

import mainVerticalCenter from '../assets/banners/main-vertical-center.png';
import list04 from '../assets/banners/list-04.png';
import oneBannerTwoProduct from '../assets/banners/one-banner-two-product.png';
import stripRolling from '../assets/banners/strip-rolling.png';

/** 세로 중앙 정렬 메인 배너 — 여러 카드에서 같이 쓰는 기본값 */
const mainVerticalCenterBase = {
  name: '세로 중앙 정렬 메인 배너',
  width: 750,
  height: 936,
  description: '이미지 하단 중앙에 타이틀이 올라가는 메인 배너',
  moduleCode: 'CO_BN_CD_02',
  moduleNumber: 7,
  previewImage: mainVerticalCenter,
  layout: 'main-vertical-center',
} satisfies Omit<BannerType, 'id' | 'isEditorReady'>;

export const bannerTypes: BannerType[] = [
  { id: 'main-vertical-center-01', ...mainVerticalCenterBase, isEditorReady: true },
  {
    id: 'strip-rolling-44',
    name: '배너_1단 띠 배너 롤링 타입',
    width: 686,
    height: 140,
    description: '한 줄 타이틀 띠 배너. 최대 3개까지 쌓아서 만들고, 색상(채우기·그라디언트)을 넣을 수 있어요.',
    moduleCode: 'CO_BN_LI_07',
    moduleNumber: 44,
    previewImage: stripRolling,
    layout: 'strip-rolling',
    isEditorReady: true,
  },
  {
    id: 'square-grid-08',
    name: '정방형 2열 타이틀 배너',
    width: 336,
    height: 336,
    description: '정사각형 이미지 + 한 줄 타이틀을 2열로 배치. 1~8개까지 만들 수 있어요.',
    moduleCode: 'CO_BN_CD_02',
    moduleNumber: 8,
    previewImage: list04,
    layout: 'square-grid',
    isEditorReady: true,
  },
  {
    id: 'one-banner-two-product-07',
    name: '배너 1 + 상품 2열 리스트',
    width: 750,
    height: 1125,
    description: '배너 1개 + 상품 2개 리스트 (더미)',
    moduleCode: 'H_Bnpd_OneBannerTwoPdList_07',
    moduleNumber: 7,
    previewImage: oneBannerTwoProduct,
    layout: 'one-banner-two-product',
    isEditorReady: false,
  },
  // 아래는 Figma 2~3번째 줄과 같은 더미 카드 (Editor 준비 중)
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `main-vertical-center-dummy-${i + 1}`,
    ...mainVerticalCenterBase,
    isEditorReady: false,
  })),
];
