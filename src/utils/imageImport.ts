/**
 * 이미지 가져오기 (로컬 파일 / 이미지 URL) → 공통 UploadedImage로 변환.
 *
 * - 모든 이미지는 브라우저 메모리 안의 blob: 주소(object URL)로 만들어 사용합니다.
 *   서버로 전송하거나 저장하지 않습니다.
 * - URL 이미지도 fetch로 내려받아 blob으로 바꾸므로, 나중에 Canvas Export에서도 안전하게 쓸 수 있습니다.
 *   (사이트가 허용하지 않으면(CORS) 우회하지 않고 오류로 안내)
 */
import type { UploadedImage } from '../types/banner';
import { DEFAULT_IMAGE_TRANSFORM } from './imageTransform';

/** 허용 형식 — 확장자와 MIME type을 둘 다 확인 */
const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ACCEPTED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];

/** <input type="file">의 accept 값 */
export const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

/** URL 이미지 최대 대기 시간 */
const URL_TIMEOUT_MS = 15000;

/** 사용자에게 보여줄 오류 문구 */
export const IMPORT_ERRORS = {
  unsupportedFile: 'JPG, PNG, WebP 이미지 파일만 업로드할 수 있어요.',
  brokenFile: '이미지 파일을 읽을 수 없어요. 다른 파일을 선택해 주세요.',
  invalidUrl: '올바른 이미지 주소를 입력해 주세요.',
  urlLoadFailed: '이미지를 불러올 수 없어요. 이미지 주소를 확인해 주세요.',
  urlNotImage: '이미지가 아닌 주소예요. JPG, PNG, WebP 이미지 주소를 입력해 주세요.',
  urlBlocked: '해당 이미지 주소는 직접 사용할 수 없어요. 이미지를 컴퓨터에 저장한 뒤 업로드해 주세요.',
  tooMany: (max: number) => `이미지는 최대 ${max}개까지 추가할 수 있어요.`,
} as const;

/** 사용자에게 그대로 보여줄 수 있는 오류 */
export class ImageImportError extends Error {}

const createId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `img-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const getExtension = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

/** 파일 형식 검사 (확장자 + MIME type) */
export function isAcceptedImageFile(file: File) {
  return ACCEPTED_MIME_TYPES.includes(file.type) && ACCEPTED_EXTENSIONS.includes(getExtension(file.name));
}

/** blob 주소의 이미지를 실제로 불러와 원본 크기 확인 (깨진 파일 걸러내기) */
function loadImageSize(src: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('decode failed'));
    img.src = src;
  });
}

/** Blob → UploadedImage (cover fit: scale 1, 가운데 정렬) */
async function blobToImage(
  blob: Blob,
  info: Pick<UploadedImage, 'fileName' | 'sourceType' | 'sourceUrl'>,
  decodeError: string,
): Promise<UploadedImage> {
  const src = URL.createObjectURL(blob);
  try {
    const size = await loadImageSize(src);
    return {
      id: createId(),
      ...info,
      src,
      naturalWidth: size.width,
      naturalHeight: size.height,
      isPng: blob.type === 'image/png',
      transform: DEFAULT_IMAGE_TRANSFORM,
    };
  } catch {
    URL.revokeObjectURL(src);
    throw new ImageImportError(decodeError);
  }
}

/* ------------------------------------------------------------------
 * 1. 로컬 파일
 * ------------------------------------------------------------------ */
export async function imageFromFile(file: File) {
  if (!isAcceptedImageFile(file)) throw new ImageImportError(IMPORT_ERRORS.unsupportedFile);
  return blobToImage(file, { fileName: file.name, sourceType: 'file' }, IMPORT_ERRORS.brokenFile);
}

/* ------------------------------------------------------------------
 * 2. 이미지 URL — ※ 현재 화면에서는 사용하지 않음 (URL 입력 UI 제거).
 *    다시 필요하면 업로드 영역에 입력창을 만들고 imageFromUrl을 호출하면 됩니다.
 * ------------------------------------------------------------------ */

/** 앞뒤 공백 제거 + http(s) 주소인지 확인 */
export function parseImageUrl(raw: string) {
  const trimmed = raw.trim();
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url;
  } catch {
    return null;
  }
}

/** URL에서 파일명 추출 (없으면 "URL 이미지 N") */
function getNameFromUrl(url: URL, fallbackIndex: number) {
  const last = decodeURIComponent(url.pathname.split('/').pop() ?? '');
  return ACCEPTED_EXTENSIONS.includes(getExtension(last)) ? last : `URL 이미지 ${fallbackIndex}`;
}

/**
 * 이미지가 <img>로는 보이는지 확인.
 * fetch는 실패했는데 <img>로는 보인다 = 사이트가 다른 곳에서의 사용을 막은 것(CORS)
 */
function canDisplayWithImgTag(src: string) {
  return new Promise<boolean>((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(false), URL_TIMEOUT_MS);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    img.src = src;
  });
}

/** @param urlImageCount 이름 붙이기용: 지금까지 URL로 추가한 이미지 수 */
export async function imageFromUrl(raw: string, urlImageCount: number): Promise<UploadedImage> {
  const url = parseImageUrl(raw);
  if (!url) throw new ImageImportError(IMPORT_ERRORS.invalidUrl);

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), URL_TIMEOUT_MS);
  let response: Response;
  try {
    // CORS를 허용한 사이트만 성공 — 우회하지 않음
    response = await fetch(url.href, { mode: 'cors', signal: controller.signal });
  } catch {
    window.clearTimeout(timer);
    const visibleButBlocked = !controller.signal.aborted && (await canDisplayWithImgTag(url.href));
    throw new ImageImportError(visibleButBlocked ? IMPORT_ERRORS.urlBlocked : IMPORT_ERRORS.urlLoadFailed);
  }
  window.clearTimeout(timer);

  if (!response.ok) throw new ImageImportError(IMPORT_ERRORS.urlLoadFailed);

  const blob = await response.blob();
  // 서버가 알려준 형식이 이미지(JPG/PNG/WebP)인지 확인
  const mime = (blob.type || response.headers.get('content-type') || '').split(';')[0].trim();
  if (!ACCEPTED_MIME_TYPES.includes(mime)) throw new ImageImportError(IMPORT_ERRORS.urlNotImage);

  return blobToImage(
    blob,
    { fileName: getNameFromUrl(url, urlImageCount + 1), sourceType: 'url', sourceUrl: url.href },
    IMPORT_ERRORS.urlNotImage,
  );
}

/** 목록에서 빠질 때 메모리 정리 (blob: 주소만) */
export function releaseImage(image: UploadedImage) {
  if (image.src?.startsWith('blob:')) URL.revokeObjectURL(image.src);
}
