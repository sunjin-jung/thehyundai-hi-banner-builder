/**
 * Editor 첫 진입 시 보여줄 샘플 값 (더미).
 * 이미지 업로드 기능이 생기면 sampleUploadedImages 대신 사용자가 올린 이미지가 들어갑니다.
 */
import type { BannerContent, BannerLayout, UploadedImage } from '../types/banner';
import { DEFAULT_IMAGE_TRANSFORM } from '../utils/imageTransform';
import sampleInterior from '../assets/sample/sample-interior.jpg'; // Unsplash 사진 (무료 라이선스)
import sampleCard from '../assets/sample/thehyundai-card.png'; // THE HYUNDAI 카드 (배경 투명 PNG)

/** "업로드된 이미지" 목록 더미 (Figma와 같은 4개). 지금은 모두 같은 샘플 사진을 사용 */
export const sampleUploadedImages: UploadedImage[] = [
  { id: 'img-1', fileName: 'chair01.jpg', sourceType: 'sample', src: sampleInterior, transform: DEFAULT_IMAGE_TRANSFORM },
  { id: 'img-2', fileName: 'chair01chair01chair01.jpg', sourceType: 'sample', src: sampleInterior, transform: DEFAULT_IMAGE_TRANSFORM },
  { id: 'img-3', fileName: 'chair01.jpg', sourceType: 'sample', src: sampleInterior, transform: DEFAULT_IMAGE_TRANSFORM },
  { id: 'img-4', fileName: 'chair01chair01chair01.jpg', sourceType: 'sample', src: sampleInterior, transform: DEFAULT_IMAGE_TRANSFORM },
];

/** 배너 위 텍스트·뱃지 기본값 (Preview에서 클릭해 수정) */
export const defaultBannerContent: BannerContent = {
  mainTitle: '배너 메인 타이틀은 최대 2줄까지 노출\n여기 입력해주세요',
  subtitle: '배너 서브 타이틀은 최대 2줄까지 노출\n여기를 클릭해서 입력해주세요',
  badge: { text: '퍼프데이' },
};

/** 띠 배너 문구 기본값 */
export const stripBannerContent: BannerContent = {
  mainTitle: '갓 출시된 주방 신상템 만나보기',
  subtitle: '',
  badge: { text: 'AD' },
};

/** 정방형 2열 배너 문구 기본값 (Figma: "배너 타이틀") */
export const squareBannerContent: BannerContent = {
  mainTitle: '배너 타이틀',
  subtitle: '',
  badge: { text: 'AD' },
};

/** 배너 유형별 문구 기본값 */
export const getDefaultContent = (layout: BannerLayout): BannerContent =>
  layout === 'strip-rolling' ? stripBannerContent : layout === 'square-grid' ? squareBannerContent : defaultBannerContent;

/**
 * 띠 배너 샘플 이미지 — 배너를 새로 추가할 때마다 새로 만들어 넣음
 * (배너마다 위치·크기를 따로 저장하므로 매번 새 객체)
 */
export const createStripSampleImages = (): UploadedImage[] => [
  { id: 'strip-photo', fileName: 'interior.jpg', sourceType: 'sample', src: sampleInterior, transform: DEFAULT_IMAGE_TRANSFORM },
  { id: 'strip-card', fileName: 'thehyundai-card.png', sourceType: 'sample', src: sampleCard, transform: DEFAULT_IMAGE_TRANSFORM },
];

/** 정방형 2열 배너 샘플 이미지 — 배너마다 새로 만들어 넣음 */
export const createSquareSampleImages = (): UploadedImage[] => [
  { id: 'square-photo', fileName: 'chair01.jpg', sourceType: 'sample', src: sampleInterior, transform: DEFAULT_IMAGE_TRANSFORM },
];

/** 여러 장 만드는 배너에서 새 배너가 가지고 시작할 샘플 이미지 */
export const createSlotSampleImages = (layout: BannerLayout): UploadedImage[] =>
  layout === 'square-grid' ? createSquareSampleImages() : createStripSampleImages();
