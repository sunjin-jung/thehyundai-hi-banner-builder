import type {
  BannerSlot,
  BannerTemplate,
  BannerType,
  BannerVisibility,
  ImageTransform,
  TextFieldKey,
  TextOverflowState,
} from '../../types/banner';
import { getImageRect } from '../../utils/imageTransform';
import { getBannerFrame, getPreviewFrame, toPreviewRect } from '../../utils/bannerFrame';
import ImageTransformBox, { type TransformChangeKind } from '../ImageTransformBox/ImageTransformBox';
import EditableTextFrame from '../EditableTextFrame/EditableTextFrame';
import trashIcon from '../../assets/icons/trash.svg';
import './SquareBanner.css';

interface SquareBannerProps {
  banner: BannerType;
  template: BannerTemplate;
  slot: BannerSlot;
  /** 지금 선택된 배너인지 (선택 테두리 + 편집 가능) */
  isActive: boolean;
  /** 선택 테두리를 보여줄지 (배너가 2개 이상일 때만) */
  showSelection: boolean;
  visibility: BannerVisibility;
  textOverflow?: TextOverflowState;
  isImageEditing: boolean;
  editingField: TextFieldKey | null;
  onSelect: () => void;
  onStartImageEdit: () => void;
  onTransformChange: (next: ImageTransform, kind: TransformChangeKind) => void;
  onStartTextEdit: (field: TextFieldKey) => void;
  onTextChange: (field: TextFieldKey, value: string) => void;
  onEndTextEdit: (field: TextFieldKey) => void;
  /** 배너 삭제 (배너가 2개 이상일 때만 전달) */
  onDelete?: () => void;
}

/**
 * 정방형 2열 배너 1칸 (Figma 18:2001, 이미지 336×336 → 화면 168×168).
 *
 * 위 → 아래
 * 1. 정사각형 이미지 (모서리 8px)          ← 결과물 (Export = 이 이미지 336×336)
 * 2. 이미지 아래 8px: 뱃지 + 한 줄 타이틀    ← 화면 표시용 (Export 이미지에는 포함되지 않음)
 * [Editor 전용] 선택 테두리 · 이미지 조절점 · 오른쪽 위 삭제 버튼
 */
export default function SquareBanner({
  banner,
  template,
  slot,
  isActive,
  showSelection,
  visibility,
  textOverflow,
  isImageEditing,
  editingField,
  onSelect,
  onStartImageEdit,
  onTransformChange,
  onStartTextEdit,
  onTextChange,
  onEndTextEdit,
  onDelete,
}: SquareBannerProps) {
  const bannerFrame = getBannerFrame(banner);
  const frame = getPreviewFrame(banner);
  const image = slot.images.find((item) => item.id === slot.selectedImageId);
  const imageSize =
    image?.naturalWidth && image.naturalHeight ? { width: image.naturalWidth, height: image.naturalHeight } : null;
  const rect = image && imageSize ? toPreviewRect(getImageRect(bannerFrame, imageSize, image.transform)) : null;
  const imageStyle = rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : undefined;
  const editing = isActive && isImageEditing && Boolean(rect);
  const titleConfig = template.textConfig.mainTitle;
  const showTitleRow = visibility.showText || visibility.showBadge;

  return (
    <div className={`square-banner${isActive ? ' is-active' : ''}`} style={{ width: frame.width }}>
      {/* 1. 정사각형 이미지 */}
      <div
        className={`banner-preview square-banner__frame${editing ? ' is-editing' : ''}`}
        style={frame}
        onPointerDown={() => {
          if (!isActive) onSelect();
          else if (rect && !editing) onStartImageEdit();
        }}
      >
        {/* 편집 중: 프레임 밖 이미지 30% */}
        {editing && image?.src && (
          <img className="banner-preview__image banner-preview__image--outside" src={image.src} style={imageStyle} alt="" data-editor-ui />
        )}

        <div className="square-banner__clip">
          {image?.src ? (
            <img
              className={`banner-preview__image${imageStyle ? '' : ' banner-preview__image--cover'}`}
              src={image.src}
              style={imageStyle}
              alt=""
            />
          ) : (
            // 이미지가 없을 때: 회색 배경만 (Editor 전용)
            <div className="square-banner__empty" data-editor-ui />
          )}
        </div>

        {/* 편집 중: 프레임 경계선 + 이동 영역·조절점 */}
        {editing && image && imageSize && (
          <>
            <div className="banner-preview__frame-line square-banner__frame-line" data-editor-ui />
            <ImageTransformBox frame={bannerFrame} image={imageSize} transform={image.transform} onChange={onTransformChange} />
          </>
        )}

        {/* Editor 전용: 선택 테두리 */}
        {showSelection && isActive && <div className="square-banner__selected" data-editor-ui />}

        {/* Editor 전용: 이미지 오른쪽 위 삭제 버튼 (선택했거나 마우스를 올렸을 때 보임) */}
        {onDelete && (
          <button
            type="button"
            className="square-banner__delete"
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

      {/* 2. 이미지 아래: 뱃지 + 한 줄 타이틀 */}
      {showTitleRow && (
        <div
          className="square-banner__title-row"
          style={{
            marginLeft: template.contentStack.x,
            width: template.contentStack.width,
            gap: template.contentStack.badgeGap,
            minHeight: titleConfig?.lineHeight,
          }}
        >
          {visibility.showBadge && (
            <span className="square-banner__badge" style={{ height: template.badge.height }}>
              {slot.content.badge.text}
            </span>
          )}
          {visibility.showText && titleConfig && (
            <div className="square-banner__title">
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
      )}
    </div>
  );
}
