/**
 * 배너 Template별 텍스트·뱃지 규칙.
 *
 * ▶ 하단 여백, 요소 간격, 최대 줄 수, 폰트를 바꾸려면 이 파일만 수정하세요.
 * ▶ 새 배너 Template을 추가하면 같은 형식으로 항목을 추가하면 됩니다.
 *
 * 배치 방식: Badge / Main Title / Subtitle을 하나의 세로 Stack으로 묶어 배너 하단에 고정.
 *   - Subtitle 하단 ~ 배너 하단 여백(bottomPadding)과 요소 간격(badgeGap, textGap)은 항상 같음
 *   - 텍스트는 실제 줄 수만큼만 높이를 차지 → 줄이 늘면 Stack이 위로, 줄면 아래로
 *
 * 수치는 배너 디자인 크기 기준 px (750×936 배너 → 375×468).
 */
import type { BannerLayout, BannerTemplate } from '../types/banner';

export const bannerTemplates: Partial<Record<BannerLayout, BannerTemplate>> = {
  /* Figma: Banner_Main_01_Case (세로 중앙 정렬 메인 배너) */
  'main-vertical-center': {
    contentStack: {
      x: 16,
      width: 343,
      bottomPadding: 52,
      badgeGap: 8,
      textGap: 4,
    },
    badge: { height: 20 },
    maxImages: 10, // 이미지 후보 최대 개수
    textConfig: {
      mainTitle: {
        label: '메인 타이틀',
        maxLines: 2,
        fontSize: 20,
        lineHeight: 26,
        fontWeight: 600,
        letterSpacing: -0.25,
        color: '#ffffff',
        textAlign: 'center',
        placeholder: '배너 메인 타이틀은 최대 2줄까지 노출\n여기 입력해주세요',
      },
      subtitle: {
        label: '서브 타이틀',
        maxLines: 2,
        fontSize: 14,
        lineHeight: 20,
        fontWeight: 400,
        letterSpacing: -0.25,
        color: '#ffffff',
        opacity: 0.8,
        textAlign: 'center',
        placeholder: '배너 서브 타이틀은 최대 2줄까지 노출\n여기 입력해주세요',
      },
    },
  },

  /* Figma: Banner_Ads_02 (배너 1단 띠 배너 롤링 타입, 686×140 → 화면 343×70) */
  'strip-rolling': {
    // 한 줄 타이틀: 왼쪽 16, 폭 311, 위아래 가운데 (아래 여백 26 = (70 - 18) / 2)
    contentStack: {
      x: 16,
      width: 311,
      bottomPadding: 26,
      badgeGap: 6, // 뱃지(AD)와 타이틀 사이 가로 간격
      textGap: 0,
    },
    badge: { height: 16 },
    maxImages: 10,
    maxBanners: 3,
    badgeInline: true,
    supportsFill: true,
    textConfig: {
      mainTitle: {
        label: '타이틀',
        maxLines: 1,
        fontSize: 13,
        lineHeight: 18,
        fontWeight: 700,
        letterSpacing: -0.25,
        color: '#ffffff',
        textAlign: 'left',
        placeholder: '갓 출시된 주방 신상템 만나보기',
      },
    },
  },

  /* Figma 18:2001 (정방형 2열 타이틀 배너, 336×336 → 화면 168×168) */
  'square-grid': {
    // 타이틀은 이미지 아래 한 줄 (이미지와 8px 간격, 폭 = 이미지 폭)
    // 묶음 전체 여백·간격은 SquareBannerGrid.tsx 위쪽 상수에서 수정
    contentStack: {
      x: 0,
      width: 168,
      bottomPadding: 0,
      badgeGap: 4, // 뱃지와 타이틀 사이 가로 간격
      textGap: 0,
    },
    badge: { height: 16 },
    maxImages: 10,
    maxBanners: 8,
    badgeInline: true,
    initialBanners: 4,
    textConfig: {
      mainTitle: {
        label: '타이틀',
        maxLines: 1,
        fontSize: 13,
        lineHeight: 18,
        fontWeight: 700,
        letterSpacing: -0.2,
        color: '#000000',
        textAlign: 'left',
        placeholder: '배너 타이틀',
      },
    },
  },
};

export const getBannerTemplate = (layout: BannerLayout) => bannerTemplates[layout];
