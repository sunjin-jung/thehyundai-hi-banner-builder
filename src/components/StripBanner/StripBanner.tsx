import type {
  BannerSlot,
  BannerTemplate,
  BannerType,
  BannerVisibility,
  ImageTransform,
  TextFieldKey,
  TextOverflowState,
} from '../../types/banner';
import { getImageRect, type FitMode } from '../../utils/imageTransform';
import { getBannerFrame, getPreviewFrame, toPreviewRect } from '../../utils/bannerFrame';
import ImageTransformBox, { type TransformChangeKind } from '../ImageTransformBox/ImageTransformBox';
import EditableTextFrame from '../EditableTextFrame/EditableTextFrame';
import FillCanvas from '../FillCanvas/FillCanvas';
import GradientHandles from '../GradientHandles/GradientHandles';
import trashIcon from '../../assets/icons/trash.svg';
import './StripBanner.css';

interface StripBannerProps {
  banner: BannerType;
  template: BannerTemplate;
  slot: BannerSlot;
  /** 지금 선택된 배너인지 (선택 테두리 + 편집 가능) */
  isActive: boolean;
  /** 선택 테두리를 보여줄지 (배너가 2개 이상일 때만) */
  showSelection: boolean;
  visibility: BannerVisibility;
  textOverflow?: TextOverflowState;
  /** 이미지 배치 규칙 (색상 배경이 있으면 free) */
  fitMode: FitMode;
  isImageEditing: boolean;
  editingField: TextFieldKey | null;
  /** 방향 조절점을 보여줄 그라디언트 레이어 id (색상 선택 창에서 그라디언트 편집 중일 때) */
  gradientFillId: string | null;
  onSelect: () => void;
  onStartImageEdit: () => void;
  onTransformChange: (next: ImageTransform, kind: TransformChangeKind) => void;
  onStartTextEdit: (field: TextFieldKey) => void;
  onTextChange: (field: TextFieldKey, value: string) => void;
  onEndTextEdit: (field: TextFieldKey) => void;
  onGradientChange: (fillId: string, start: { x: number; y: number }, end: { x: number; y: number }) => void;
  /** 배너 삭제 (배너가 2개 이상일 때만 전달) */
  onDelete?: () => void;
}

/**
 * 띠 배너 1장 (Figma: Banner_Ads_02, 686×140 → 화면 343×70).
 *
 * 레이어 순서 (아래 → 위)
 * 0. [이미지 편집 중] 프레임 밖 이미지 30%                ← Editor 전용
 * 1. 색상(채우기·그라디언트) → 이미지 → Dim (모서리 둥글게 잘림) ← 결과물
 * 2. [이미지 편집 중] 프레임 경계선 + 이동 영역              ← Editor 전용
 * 3. 뱃지(AD) + 한 줄 타이틀                               ← 결과물
 * 4. [Editor 전용] 선택 테두리 · 조절점 · 그라디언트 방향 조절점
 */
export default function StripBanner({
  banner,
  template,
  slot,
  isActive,
  showSelection,
  visibility,
  textOverflow,
  fitMode,
  isImageEditing,
  editingField,
  gradientFillId,
  onSelect,
  onStartImageEdit,
  onTransformChange,
  onStartTextEdit,
  onTextChange,
  onEndTextEdit,
  onGradientChange,
  onDelete,
}: StripBannerProps) {
  const bannerFrame = getBannerFrame(banner);
  const frame = getPreviewFrame(banner);
  const image = slot.images.find((item) => item.id === slot.selectedImageId);
  const imageSize =
    image?.naturalWidth && image.naturalHeight ? { width: image.naturalWidth, height: image.naturalHeight } : null;
  const rect = image && imageSize ? toPreviewRect(getImageRect(bannerFrame, imageSize, image.transform)) : null;
  const imageStyle = rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : undefined;
  const editing = isActive && isImageEditing && Boolean(rect);
  const titleConfig = template.textConfig.mainTitle;
  const gradientFill = isActive ? slot.fills.find((fill) => fill.id === gradientFillId && fill.type === 'gradient') : undefined;
  const isEmpty = !image?.src && !slot.fills.some((fill) => fill.visible);

  return (
    <div
      className={`banner-preview strip-banner${editing ? ' is-editing' : ''}${isActive ? ' is-active' : ''}`}
      style={frame}
      onPointerDown={() => {
        if (!isActive) onSelect();
        else if (rect && !editing) onStartImageEdit();
      }}
    >
      {/* 0. 편집 중: 프레임 밖 이미지 30% */}
      {editing && image?.src && (
        <img className="banner-preview__image banner-preview__image--outside" src={image.src} style={imageStyle} alt="" data-editor-ui />
      )}

      {/* 1. 실제 배너 영역 */}
      <div className="strip-banner__clip">
        <FillCanvas fills={slot.fills} width={bannerFrame.width} height={bannerFrame.height} />
        {image?.src && (
          <img
            className={`banner-preview__image${imageStyle ? '' : ' banner-preview__image--cover'}`}
            src={image.src}
            style={imageStyle}
            alt=""
          />
        )}
        {/* 이미지도 색상도 없을 때: 회색 배경만 (타이틀과 겹치지 않게 글자 없음) */}
        {isEmpty && <div className="strip-banner__empty" data-editor-ui />}
        {/* Dim: 텍스트 표시 여부를 그대로 따라감 */}
        {visibility.showText && <div className="strip-banner__dim" />}
      </div>

      {/* 2. 편집 중: 프레임 경계선 + 이동 영역·조절점 */}
      {editing && image && imageSize && (
        <>
          <div className="banner-preview__frame-line strip-banner__frame-line" data-editor-ui />
          <ImageTransformBox
            frame={bannerFrame}
            image={imageSize}
            transform={image.transform}
            onChange={onTransformChange}
            mode={fitMode}
          />
        </>
      )}

      {/* 3. 뱃지(AD) + 한 줄 타이틀 */}
      <div className="banner-preview__text-layer">
        <div
          className="strip-banner__title-row"
          style={{
            left: template.contentStack.x,
            width: template.contentStack.width,
            bottom: template.contentStack.bottomPadding,
            gap: template.contentStack.badgeGap,
          }}
        >
          {visibility.showBadge && (
            <span className="strip-banner__badge" style={{ height: template.badge.height }}>
              {slot.content.badge.text}
            </span>
          )}
          {visibility.showText && titleConfig && (
            <div className="strip-banner__title">
              <EditableTextFrame
                config={titleConfig}
                value={slot.content.mainTitle}
                isEditing={isActive && editingField === 'mainTitle'}
                isOverflow={Boolean(textOverflow?.mainTitle)}
                onStartEdit={() => onStartTextEdit('mainTitle')}
                onChange={(value) => onTextChange('mainTitle', value)}
                onEndEdit={() => onEndTextEdit('mainTitle')}
              />
            </div>
          )}
        </div>
      </div>

      {/* 4. Editor 전용: 선택 테두리 · 그라디언트 방향 */}
      {showSelection && isActive && <div className="strip-banner__selected" data-editor-ui />}
      {gradientFill && (
        <GradientHandles fill={gradientFill} onChange={(start, end) => onGradientChange(gradientFill.id, start, end)} />
      )}

      {/* Editor 전용: 배너 오른쪽 바깥 삭제 버튼 (선택했거나 마우스를 올렸을 때 보임) */}
      {onDelete && (
        <button
          type="button"
          className="strip-banner__delete"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onDelete}
          aria-label="이 배너 삭제"
          title="배너 삭제 (Delete)"
          data-preview-control
          data-editor-ui
        >
          <img src={trashIcon} alt="" />
        </button>
      )}
    </div>
  );
}
