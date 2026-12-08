/**
 * 배너 이미지 Export (배경 이미지 Crop 결과만 파일로 만들기).
 *
 * 원칙
 * - 화면(DOM)을 캡처하지 않고, image state(scale / x / y)로 원본 이미지를 Canvas에 다시 그립니다.
 * - 결과 크기 = Banner Config의 실제 width/height 그대로 (750×936 → 750×936)
 * - Preview 표시 크기, Workspace Zoom, 창 크기, devicePixelRatio는 계산에 전혀 쓰지 않습니다.
 * - 텍스트·뱃지·Dim·조절점·30% 바깥 이미지 등 Editor 화면 요소는 포함되지 않습니다.
 * - 파일은 브라우저에서 바로 다운로드되고, 서버로 전송하지 않습니다.
 *
 * 확장 포인트
 * - 형식 추가: EXPORT_FORMATS에 항목 추가 (예: jpg)
 * - 배율 변경: ExportOptions.scale (기본 1 = 실제 규격 그대로)
 * - 파일명 규칙: generateExportFilename() / sanitizeFilename()
 * - 여러 배너 일괄 Export: exportBannerImage()를 배너마다 호출
 */
import type { BannerFill, BannerType, ImageTransform } from '../types/banner';
import { hasVisibleFill, paintFills } from './fillPaint';
import { getImageRect } from './imageTransform';
import { getBannerFrame } from './bannerFrame';

/* ------------------------------------------------------------------
 * 설정
 * ------------------------------------------------------------------ */

/** 지원 형식 — 새 형식은 여기에만 추가하면 됩니다 */
export const EXPORT_FORMATS = {
  png: { mime: 'image/png', extension: 'png', quality: undefined },
  jpg: { mime: 'image/jpeg', extension: 'jpg', quality: 0.92 },
} as const;

export type ExportFormat = keyof typeof EXPORT_FORMATS;

/** Export 배율: 1 = Banner Config 실제 규격 그대로 (750×936 → 750×936) */
export const DEFAULT_EXPORT_SCALE = 1;

export interface ExportOptions {
  format?: ExportFormat;
  scale?: number;
  /** 배너가 여러 개일 때 파일명에 붙일 번호 (1, 2, 3) */
  index?: number;
  /** 색상(채우기·그라디언트) 레이어 — 이미지보다 아래에 그림 */
  fills?: BannerFill[];
}

/** Export할 이미지 정보 (현재 선택된 배경 이미지) */
export interface ExportImageSource {
  src: string;
  transform: ImageTransform;
}

export const EXPORT_ERRORS = {
  noImage: '먼저 이미지를 추가해 주세요.',
  loadFailed: '이미지를 불러올 수 없어 내보내지 못했어요. 이미지를 다시 업로드해 주세요.',
  blockedBySecurity: '이 이미지 주소는 보안 설정 때문에 내보낼 수 없어요.\n이미지를 저장한 뒤 파일로 다시 업로드해 주세요.',
  failed: '이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.',
} as const;

/** 사용자에게 그대로 보여줄 수 있는 Export 오류 */
export class ExportError extends Error {}

/* ------------------------------------------------------------------
 * 1. 계산 — 화면과 무관한 순수 함수
 * ------------------------------------------------------------------ */

/** 결과 파일 크기 = Banner Config 실제 규격 (× 배율, 기본 1) */
export function getExportSize(banner: Pick<BannerType, 'width' | 'height'>, scale = DEFAULT_EXPORT_SCALE) {
  return { width: Math.round(banner.width * scale), height: Math.round(banner.height * scale) };
}

/**
 * Canvas에 이미지를 어디에, 어떤 크기로 그릴지 계산.
 * 이미지 transform은 처음부터 실제 배너 좌표로 저장되어 있으므로,
 * Editor와 같은 함수(getImageRect)에 실제 규격을 넣으면 그대로 Canvas 좌표가 됩니다.
 * → Preview와 Export의 Crop 결과가 같은 계산식에서 나옵니다.
 */
export function calculateExportTransform(
  banner: Pick<BannerType, 'width' | 'height'>,
  image: { width: number; height: number; transform: ImageTransform },
  scale = DEFAULT_EXPORT_SCALE,
) {
  const bannerFrame = getBannerFrame(banner);
  const exportSize = getExportSize(banner, scale);
  const rect = getImageRect(bannerFrame, image, image.transform);
  const factor = exportSize.width / bannerFrame.width; // 기본 1 (scale 옵션을 바꿀 때만 달라짐)

  return {
    canvasWidth: exportSize.width,
    canvasHeight: exportSize.height,
    drawX: rect.left * factor,
    drawY: rect.top * factor,
    drawWidth: rect.width * factor,
    drawHeight: rect.height * factor,
  };
}

/** 파일명에 쓸 수 없는 문자(/ \ : * ? " < > | 와 제어 문자)를 "-"로 바꾸고 앞뒤 공백 제거 */
export function sanitizeFilename(name: string) {
  return (
    name
      .replace(/\s+/g, ' ') // 연속 공백·줄바꿈·탭은 띄어쓰기 하나로
      // eslint-disable-next-line no-control-regex
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
      .replace(/^[\s.]+|[\s.]+$/g, '') // 앞뒤 공백·점 제거 (OS 오류 방지)
  );
}

/**
 * 파일명 규칙: 배너명_가로x세로 + 확장자 (예: "세로 중앙 정렬 메인 배너_750x936.png")
 * 배너가 여러 개면 번호를 붙임 (예: "배너 1단 띠 배너 롤링 타입_2_686x140.png")
 * 사이즈는 실제 Export된 이미지 크기. 같은 이름이 있으면 브라우저가 "(1)" 등을 붙여 저장합니다.
 */
export function generateExportFilename(
  banner: Pick<BannerType, 'name'>,
  size: { width: number; height: number },
  format: ExportFormat = 'png',
  index?: number,
) {
  const name = sanitizeFilename(banner.name) || 'banner';
  const number = index !== undefined ? `_${index}` : '';
  return `${name}${number}_${size.width}x${size.height}.${EXPORT_FORMATS[format].extension}`;
}

/* ------------------------------------------------------------------
 * 2. 렌더링 — Canvas에 원본 이미지 다시 그리기
 * ------------------------------------------------------------------ */

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    // 다른 사이트 이미지가 Canvas를 "오염"시키지 않도록 CORS 허용 이미지로 요청
    if (!src.startsWith('blob:') && !src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ExportError(src.startsWith('blob:') ? EXPORT_ERRORS.loadFailed : EXPORT_ERRORS.blockedBySecurity));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, format: ExportFormat) {
  const { mime, quality } = EXPORT_FORMATS[format];
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new ExportError(EXPORT_ERRORS.failed))), mime, quality);
    } catch (error) {
      // 보안 정책으로 Canvas를 파일로 만들 수 없는 경우 (CORS)
      reject(
        new ExportError(
          error instanceof DOMException && error.name === 'SecurityError' ? EXPORT_ERRORS.blockedBySecurity : EXPORT_ERRORS.failed,
        ),
      );
    }
  });
}

/** 배너 1장을 이미지 파일(Blob)로 만들기 — 다운로드는 하지 않음 */
export async function exportBannerImage(
  banner: Pick<BannerType, 'width' | 'height' | 'moduleCode' | 'name'>,
  source: ExportImageSource | undefined,
  options: ExportOptions = {},
) {
  const format = options.format ?? 'png';
  const scale = options.scale ?? DEFAULT_EXPORT_SCALE;
  const fills = options.fills ?? [];
  // 이미지도 보이는 색상도 없으면 만들 것이 없음
  if (!source?.src && !hasVisibleFill(fills)) throw new ExportError(EXPORT_ERRORS.noImage);

  const size = getExportSize(banner, scale);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ExportError(EXPORT_ERRORS.failed);

  // JPG는 투명 영역이 없으므로 흰 배경
  if (format === 'jpg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  // 1) 색상 레이어 (화면 Preview와 같은 함수)
  paintFills(ctx, fills, canvas.width, canvas.height);

  // 2) 배경 이미지 — Canvas 크기 = 배너 Frame → 바깥으로 나간 부분은 자동으로 잘림 (Crop)
  if (source?.src) {
    const img = await loadImage(source.src);
    const layout = calculateExportTransform(
      banner,
      { width: img.naturalWidth, height: img.naturalHeight, transform: source.transform },
      scale,
    );
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, layout.drawX, layout.drawY, layout.drawWidth, layout.drawHeight);
  }

  const blob = await canvasToBlob(canvas, format);
  const filename = generateExportFilename(banner, { width: canvas.width, height: canvas.height }, format, options.index);
  return { blob, filename, width: canvas.width, height: canvas.height };
}

/* ------------------------------------------------------------------
 * 3. 다운로드 — 브라우저 기본 다운로드 사용
 * ------------------------------------------------------------------ */

/** Blob → object URL → <a download> 클릭 → URL 정리 */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // 다운로드가 시작될 시간을 준 뒤 메모리 정리
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
