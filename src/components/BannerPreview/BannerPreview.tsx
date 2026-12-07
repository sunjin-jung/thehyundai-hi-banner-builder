import type { CSSProperties } from 'react';
import type {
  BannerContent,
  BannerTemplate,
  BannerType,
  BannerVisibility,
  ImageTransform,
  TextFieldKey,
  TextOverflowState,
  UploadedImage,
} from '../../types/banner';
import { getImageRect } from '../../utils/imageTransform';
import { getBannerFrame, getPreviewFrame, toPreviewRect } from '../../utils/bannerFrame';
import ImageTransformBox, { type TransformChangeKind } from '../ImageTransformBox/ImageTransformBox';
import EditableTextFrame from '../EditableTextFrame/EditableTextFrame';
import plusIcon from '../../assets/icons/pagination-plus.svg';
import './BannerPreview.css';

const TEXT_FIELDS: TextFieldKey[] = ['mainTitle', 'subtitle'];

interface BannerPreviewProps {
  banner: BannerType;
  /** 텍스트·뱃지 위치 규칙 (없으면 텍스트 편집 불가) */
  template?: BannerTemplate;
  /** 배경 이미지 (위치·크기 transform 포함) */
  image?: UploadedImage;
  content: BannerContent;
  visibility: BannerVisibility;
  textOverflow: TextOverflowState;
  /** 이미지 편집 중(조절점 표시) 여부 */
  isEditing: boolean;
  onStartEditing: () => void;
  onTransformChange: (next: ImageTransform, kind: TransformChangeKind) => void;
  /** 지금 편집 중인 텍스트 필드 (없으면 null) */
  editingField: TextFieldKey | null;
  onStartTextEdit: (field: TextFieldKey) => void;
  onTextChange: (field: TextFieldKey, value: string) => void;
  /** 해당 필드의 편집이 끝났을 때 (다른 필드로 바로 옮긴 경우는 무시됨) */
  onEndTextEdit: (field: TextFieldKey) => void;
}

/**
 * 실제 배너 1장.
 * 크기는 "디자인 크기"(Export 사이즈의 50%, 예: 750×936 → 375×468)로 그립니다.
 * 화면에 맞게 줄이는 일은 바깥의 PreviewWorkspace가 담당합니다.
 *
 * 레이어 순서 (아래 → 위)
 * 0. [이미지 편집 중] 프레임 밖까지 보이는 이미지 30%      ← Editor 전용
 * 1. 이미지 100% → Dim → AD/페이지네이션 (프레임으로 잘림)   ← 결과물
 * 2. [이미지 편집 중] 프레임 경계선                          ← Editor 전용
 * 3. [이미지 편집 중] 이미지 이동 영역 (파란 박스)            ← Editor 전용
 * 4. 뱃지 + 텍스트 영역 (클릭하면 텍스트 편집)               ← 결과물
 * 5. [이미지 편집 중] 조절점 8개                             ← Editor 전용
 */
export default function BannerPreview({
  banner,
  template,
  image,
  content,
  visibility,
  textOverflow,
  isEditing,
  onStartEditing,
  onTransformChange,
  editingField,
  onStartTextEdit,
  onTextChange,
  onEndTextEdit,
}: BannerPreviewProps) {
  // 실제 규격(이미지 계산용)과 화면 표시 크기(그리기용)를 구분
  const bannerFrame = getBannerFrame(banner);
  const frame = getPreviewFrame(banner);

  // Dim은 별도 옵션이 아니라 텍스트 표시 여부를 그대로 따라갑니다.
  const showDim = visibility.showText;

  // 아직 Editor가 준비되지 않은 배너 (bannerTypes.ts의 isEditorReady: false)
  if (!banner.isEditorReady) {
    return (
      <div className="banner-preview banner-preview--empty" style={frame}>
        이 배너 유형의 Editor는 준비 중이에요
      </div>
    );
  }

  const imageSize =
    image?.naturalWidth && image.naturalHeight
      ? { width: image.naturalWidth, height: image.naturalHeight }
      : null;
  // 안쪽(100%)과 바깥쪽(30%) 이미지가 똑같은 위치·크기를 쓰도록 한 번만 계산
  // 실제 배너 좌표로 계산 → 화면 표시 크기로 변환
  const rect = image && imageSize ? toPreviewRect(getImageRect(bannerFrame, imageSize, image.transform)) : null;
  const imageStyle = rect
    ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    : undefined;
  const canEdit = Boolean(rect);
  const editing = isEditing && canEdit;

  return (
    <div
      className={`banner-preview${editing ? ' is-editing' : ''}`}
      style={frame}
      onPointerDown={() => {
        if (canEdit && !editing) onStartEditing();
      }}
    >
      {/* 0. 이미지 편집 중에만: 프레임 밖으로 나간 부분까지 30%로 표시 */}
      {editing && image?.src && (
        <img className="banner-preview__image banner-preview__image--outside" src={image.src} style={imageStyle} alt="" data-editor-ui />
      )}

      {/* 1. 실제 배너 영역 (프레임 크기로 잘림) */}
      <div className="banner-preview__clip">
        {image?.src ? (
          <img
            className={`banner-preview__image${imageStyle ? '' : ' banner-preview__image--cover'}`}
            src={image.src}
            style={imageStyle}
            alt=""
          />
        ) : (
          <div className="banner-preview__image--empty">이미지를 업로드해주세요</div>
        )}
        {showDim && <div className="banner-preview__dim" />}

        {/* 실제 서비스 UI (이미지와 겹치는지 확인용) */}
        <span className="banner-preview__ad">AD</span>
        <div className="banner-preview__pagination">
          <span className="banner-preview__pause" aria-hidden="true" />
          <span>
            01<span className="banner-preview__pagination-total"> / 10</span>
          </span>
          <span className="banner-preview__plus">
            <img src={plusIcon} alt="" width={10} height={10} />
          </span>
        </div>
      </div>

      {/* 2·3·5. 이미지 편집 중에만: 프레임 경계선 + 이동 영역 + 조절점 */}
      {editing && image && imageSize && (
        <>
          <div className="banner-preview__frame-line" data-editor-ui />
          <ImageTransformBox
            frame={bannerFrame}
            image={imageSize}
            transform={image.transform}
            onChange={onTransformChange}
          />
        </>
      )}

      {/* 4. 뱃지 + 텍스트: 배너 하단에 붙은 세로 Stack (위로 커짐) */}
      {template && (
        <div className="banner-preview__text-layer">
          <div
            className="banner-preview__content-stack"
            style={
              {
                left: template.contentStack.x,
                width: template.contentStack.width,
                bottom: template.contentStack.bottomPadding,
                '--badge-gap': `${template.contentStack.badgeGap}px`,
                '--text-gap': `${template.contentStack.textGap}px`,
              } as CSSProperties
            }
          >
            {visibility.showBadge && (
              <span className="banner-preview__badge" style={{ height: template.badge.height }}>
                {content.badge.text}
              </span>
            )}
            {visibility.showText &&
              TEXT_FIELDS.map((field) => {
                const config = template.textConfig[field];
                if (!config) return null;
                return (
                <EditableTextFrame
                  key={field}
                  config={config}
                  value={content[field]}
                  isEditing={editingField === field}
                  isOverflow={textOverflow[field]}
                  onStartEdit={() => onStartTextEdit(field)}
                  onChange={(value) => onTextChange(field, value)}
                  onEndEdit={() => onEndTextEdit(field)}
                />
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
