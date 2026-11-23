/**
 * Editor 첫 진입 시 보여줄 샘플 값 (더미).
 * 이미지 업로드 기능이 생기면 sampleUploadedImages 대신 사용자가 올린 이미지가 들어갑니다.
 */
import type { BannerContent, UploadedImage } from '../types/banner';
import { DEFAULT_IMAGE_TRANSFORM } from '../utils/imageTransform';
import sampleInterior from '../assets/sample/sample-interior.jpg'; // Unsplash 사진 (무료 라이선스)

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
