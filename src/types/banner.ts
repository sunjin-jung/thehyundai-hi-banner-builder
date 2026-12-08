/**
 * Editor에서 어떤 배너 레이아웃으로 그릴지 구분하는 값.
 * 새 레이아웃을 만들면 여기에 이름을 추가하고 BannerPreview에서 분기합니다.
 */
export type BannerLayout = 'main-vertical-center' | 'strip-rolling' | 'square-grid' | 'one-banner-two-product';

/**
 * 배너 유형 하나를 설명하는 데이터 모양.
 * 배너 선택 화면의 카드와, 이후 Editor/Export가 모두 이 정보를 사용합니다.
 */
export interface BannerType {
  /** 고유 id (URL, 선택 상태 등에 사용) */
  id: string;
  /** 카드 제목에 보이는 이름 */
  name: string;
  /** 최종 Export 사이즈 (px) */
  width: number;
  height: number;
  /** 간단한 설명 (현재 화면에는 표시하지 않음) */
  description: string;
  /** 사내 모듈 코드 (예: Banner_Main_01) */
  moduleCode: string;
  /** 모듈 번호 */
  moduleNumber: number;
  /** 카드에 보이는 미리보기 이미지 경로 */
  previewImage: string;
  /** Editor에서 사용할 배너 레이아웃 */
  layout: BannerLayout;
  /** false면 Editor에서 "준비 중" 화면을 보여줌 */
  isEditorReady: boolean;
}

/**
 * 배경 이미지의 위치·크기 (이미지마다 따로 저장).
 * - scale: 1 = 배너 프레임을 꽉 채우는 최초 상태(cover), 1.5 = 150%
 * - x, y : 이미지 중심이 배너 중심에서 이동한 거리 (실제 배너 규격 기준 px, 예: 750×936)
 */
export interface ImageTransform {
  scale: number;
  x: number;
  y: number;
}

/** 이미지가 들어온 경로 */
export type ImageSourceType = 'sample' | 'file' | 'url';

/**
 * Control Panel의 "업로드된 이미지" 목록 한 줄 = 배너 이미지 후보 1개.
 * 파일로 올렸든 URL로 넣었든 모두 이 모양으로 바꿔서 저장 → 편집 기능은 하나로 공유.
 */
export interface UploadedImage {
  id: string;
  /** 목록에 보이는 이름 (파일명 또는 URL에서 뽑은 이름) */
  fileName: string;
  sourceType: ImageSourceType;
  /** URL 이미지일 때 사용자가 입력한 원래 주소 (기록용) */
  sourceUrl?: string;
  /**
   * 화면에 그릴 이미지 주소.
   * 파일·URL 이미지는 브라우저 메모리 안의 blob: 주소 (서버 전송 없음, Export에도 안전)
   */
  src?: string;
  /** 원본 이미지 크기 (불러온 뒤 채워짐) — 비율 계산에 사용 */
  naturalWidth?: number;
  naturalHeight?: number;
  /** PNG 파일인지 — 투명 배경 누끼 이미지일 수 있어 배너보다 작게 줄일 수 있게 함 */
  isPng?: boolean;
  /** 이 이미지의 위치·크기 */
  transform: ImageTransform;
}

/* ------------------------------------------------------------------
 * 텍스트 · 뱃지
 * ------------------------------------------------------------------ */

/** Preview 안에서 직접 편집할 수 있는 텍스트 필드 이름 */
export type TextFieldKey = 'mainTitle' | 'subtitle';

/** 뱃지 내용 (나중에 색상 등 설정이 늘어나도 여기에 추가) */
export interface BadgeContent {
  text: string;
}

/**
 * [contentState] 사용자가 입력한 "원문" 그대로.
 * 말줄임(…)된 문자열은 절대 여기에 저장하지 않습니다.
 */
export interface BannerContent {
  mainTitle: string;
  subtitle: string;
  badge: BadgeContent;
}

/** [visibilityState] 표시 여부만 — 꺼도 content는 그대로 유지 */
export interface BannerVisibility {
  showText: boolean;
  showBadge: boolean;
}

/** [validationState] 필드별 영역 초과 여부 */
export type TextOverflowState = Record<TextFieldKey, boolean>;

/**
 * 텍스트 1개의 디자인 규칙 (배너 Template이 정하고, 사용자는 바꿀 수 없음).
 * 위치는 따로 정하지 않고 contentStack 안의 순서·간격으로 결정됩니다.
 * 높이 = 실제 표시 줄 수(최대 maxLines) × lineHeight
 */
export interface TextFieldConfig {
  /** 오류 메시지에 쓰는 이름 (예: 메인 타이틀) */
  label: string;
  maxLines: number;
  fontSize: number;
  lineHeight: number;
  fontWeight: number;
  letterSpacing?: number;
  color: string;
  opacity?: number;
  textAlign: 'left' | 'center' | 'right';
  /** 비어 있을 때 Editor에만 보이는 안내 문구 */
  placeholder: string;
  /** (선택) 글자 수 제한 — 보조 규칙. 최종 판단은 실제 렌더링 overflow */
  charLimit?: number;
}

/**
 * 배너 하단에 붙는 세로 콘텐츠 Stack (위→아래: Badge, Main Title, Subtitle).
 * 하단 여백·간격은 고정이고, 텍스트 줄 수가 늘면 Stack이 위로 커집니다.
 */
export interface ContentStackConfig {
  /** Stack 왼쪽 위치와 폭 (텍스트 줄바꿈 기준 폭) */
  x: number;
  width: number;
  /** 배너 하단 ~ Stack 맨 아래 요소(Subtitle) 하단 사이 고정 여백 */
  bottomPadding: number;
  /** Badge ↔ Main Title 고정 간격 */
  badgeGap: number;
  /** Main Title ↔ Subtitle 고정 간격 */
  textGap: number;
}

/** 배너 Template 1개의 규칙 모음 */
export interface BannerTemplate {
  contentStack: ContentStackConfig;
  /** 이 Template에서 쓰는 텍스트 필드만 정의 (예: 띠 배너는 mainTitle만) */
  textConfig: Partial<Record<TextFieldKey, TextFieldConfig>>;
  /** 뱃지 높이 (가로는 Stack 안에서 가운데 정렬) */
  badge: { height: number };
  /** 이미지 후보 최대 개수 (없으면 제한 없음) */
  maxImages?: number;
  /** 한 화면에서 만들 수 있는 배너 개수 (없으면 1) — 띠 배너 3, 정방형 2열 8 */
  maxBanners?: number;
  /** 처음 화면에 열 때 배너 개수 (없으면 1) — 정방형 2열은 Figma처럼 4 */
  initialBanners?: number;
  /** 뱃지가 타이틀 왼쪽에 나란히 붙는지 (띠·정방형) — 켜면 타이틀 폭이 그만큼 줄어듦 */
  badgeInline?: boolean;
  /** 색상(채우기·그라디언트) 기능 사용 여부 */
  supportsFill?: boolean;
}

/* ------------------------------------------------------------------
 * 색상 (채우기 · 그라디언트)
 * ------------------------------------------------------------------ */

/** 색 1개: r,g,b 0~255, a 0~1 */
export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** 그라디언트 색 지점 — position 0(시작) ~ 1(끝) */
export interface GradientStop {
  id: string;
  position: number;
  color: RGBA;
}

/**
 * 배너 색상 레이어 1개.
 * - solid: 한 가지 색으로 채우기
 * - gradient: 선형 그라디언트 (start→end 방향, 좌표는 배너 크기 기준 0~1)
 */
export interface BannerFill {
  id: string;
  type: 'solid' | 'gradient';
  /** 눈 아이콘으로 켜고 끄기 (값은 유지) */
  visible: boolean;
  /** 채우기 색 (투명도 = color.a) */
  color: RGBA;
  /** 그라디언트 레이어 전체 투명도 0~1 (각 stop의 투명도와 별개) */
  opacity: number;
  gradient: {
    stops: GradientStop[];
    start: { x: number; y: number };
    end: { x: number; y: number };
  };
}

/* ------------------------------------------------------------------
 * 배너 칸 — 한 화면에 여러 배너(띠 배너 최대 3개)를 만들 때 각 배너의 데이터
 * ------------------------------------------------------------------ */
export interface BannerSlot {
  id: string;
  /** 이 배너의 이미지 후보 목록 */
  images: UploadedImage[];
  selectedImageId: string | null;
  /** 이 배너의 문구 */
  content: BannerContent;
  /** 이 배너의 색상 레이어 (아래 → 위 순서로 그림) */
  fills: BannerFill[];
}
