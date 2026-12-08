import type { ReactNode } from 'react';
import type { BannerType, UploadedImage } from '../../types/banner';
import ImageListItem from '../ImageListItem/ImageListItem';
import ImageUploader from '../ImageUploader/ImageUploader';
import Toggle from '../Toggle/Toggle';
import FieldMessage from '../FieldMessage/FieldMessage';
import './ControlPanel.css';

interface ControlPanelProps {
  banner: BannerType;
  images: UploadedImage[];
  selectedImageId: string | null;
  onSelectImage: (id: string) => void;
  onDeleteImage: (id: string) => void;
  showBadge: boolean;
  onShowBadgeChange: (value: boolean) => void;
  showText: boolean;
  onShowTextChange: (value: boolean) => void;
  /** "미리보기 세팅" 아래 표시할 오류 문구들 (없으면 빈 배열) */
  textErrors: string[];
  /** 이미지 파일 추가와 오류 상태 */
  onAddFiles: (files: File[]) => void;
  fileError: string | null;
  /** 이미지 다운로드(Export) */
  onExport: () => void;
  isExporting: boolean;
  exportError: string | null;
  /** 내보낼 이미지가 선택되어 있는지 */
  hasExportImage: boolean;
  /** 배너가 여러 개인데 아무것도 선택하지 않았을 때 "업로드된 이미지" 자리에 보일 안내 */
  selectionMessage?: string | null;
  /** "텍스트" 섹션 (타이틀 입력칸) */
  textSection?: ReactNode;
  /** "배경 색상" 섹션 (색상을 쓰는 배너만) */
  colorSection?: ReactNode;
  /** Export 사이즈 옆에 붙일 설명 (예: "× 3장") */
  exportNote?: string;
  /** 편집 내용을 모두 지우고 처음 상태로 */
  onReset?: () => void;
}

/**
 * 오른쪽 Control Panel (폭 360 고정).
 * 이미지 파일 업로드와 이미지 다운로드(Export: 배경 이미지 Crop 결과, PNG)가 동작합니다.
 * 준비 중인 배너(isEditorReady: false)는 토글·다운로드 버튼을 비활성화하고 사이즈 표시를 숨깁니다.
 */
export default function ControlPanel({
  banner,
  images,
  selectedImageId,
  onSelectImage,
  onDeleteImage,
  showBadge,
  onShowBadgeChange,
  showText,
  onShowTextChange,
  textErrors,
  onAddFiles,
  fileError,
  onExport,
  isExporting,
  exportError,
  hasExportImage,
  selectionMessage,
  textSection,
  colorSection,
  exportNote,
  onReset,
}: ControlPanelProps) {
  const isReady = banner.isEditorReady;

  return (
    <aside className="control-panel">
      <div className="control-panel__top">
        <div className="control-panel__bar">
          <h2 className="control-panel__title">배너 구성</h2>
          {isReady && onReset && (
            <button type="button" className="control-panel__reset" onClick={onReset}>
              처음 상태로
            </button>
          )}
        </div>

        <div className="control-panel__body">
          <div className="control-panel__image-group">
            {/* 이미지 업로드 */}
            <section className="control-panel__section">
              <h3 className="control-panel__section-title">이미지 업로드</h3>
              <ImageUploader onAddFiles={onAddFiles} fileError={fileError} />
            </section>

            {/* 업로드된 이미지 */}
            <section className="control-panel__section">
              <h3 className="control-panel__section-title">업로드된 이미지</h3>
              {selectionMessage ? (
                // 배너가 여러 개인데 선택하지 않았을 때 (Figma: 배너 하나를 선택해주세요)
                <p className="image-list__select-hint">{selectionMessage}</p>
              ) : images.length > 0 ? (
                <ul className="image-list" role="radiogroup" aria-label="사용할 이미지 선택">
                  {images.map((image, index) => (
                    <ImageListItem
                      key={image.id}
                      image={image}
                      index={index}
                      isSelected={image.id === selectedImageId}
                      onSelect={() => onSelectImage(image.id)}
                      onDelete={() => onDeleteImage(image.id)}
                    />
                  ))}
                </ul>
              ) : (
                // 업로드된 이미지가 없을 때
                <p className="image-list__empty">업로드된 이미지가 없어요</p>
              )}
            </section>
          </div>

          <hr className="control-panel__divider" />

          {/* 텍스트 (타이틀 입력칸) */}
          {textSection && (
            <>
              {textSection}
              <hr className="control-panel__divider" />
            </>
          )}

          {/* 배경 색상 (띠 배너 등 색상을 쓰는 배너만) */}
          {colorSection && (
            <>
              {colorSection}
              <hr className="control-panel__divider" />
            </>
          )}

          {/* 미리보기 세팅 */}
          <section className="control-panel__section">
            <h3 className="control-panel__section-title">미리보기 세팅</h3>
            <div className="control-panel__toggles">
              <Toggle label="뱃지" checked={showBadge} onChange={onShowBadgeChange} disabled={!isReady} />
              <Toggle label="텍스트" checked={showText} onChange={onShowTextChange} disabled={!isReady} />
            </div>
            {textErrors.length > 0 && (
              <ul className="control-panel__errors" role="alert">
                {textErrors.map((message) => (
                  <li key={message} className="control-panel__error">
                    <svg className="control-panel__error-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                      <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.3" />
                      <rect x="7.35" y="7" width="1.3" height="4.2" rx="0.65" fill="currentColor" />
                      <circle cx="8" cy="5.1" r="0.8" fill="currentColor" />
                    </svg>
                    {message}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Export */}
      <div className="control-panel__export">
        <div className="control-panel__export-head">
          <span className="control-panel__export-title">Export</span>
          {isReady && (
            <span className="control-panel__export-size">
              {banner.width}x{banner.height}px{exportNote ? ` ${exportNote}` : ''}
            </span>
          )}
        </div>
        {/* 배경 이미지 Crop 결과만 PNG로 저장 (배너 크기 × 2) */}
        <button
          type="button"
          className="button-large"
          disabled={!isReady || !hasExportImage || isExporting}
          onClick={onExport}
        >
          {isExporting ? '이미지 생성 중...' : '이미지 다운로드'}
        </button>
        {isReady && !hasExportImage && <FieldMessage tone="info">먼저 이미지를 추가해 주세요.</FieldMessage>}
        {/* 저장 이미지에는 텍스트가 들어가지 않으므로, 텍스트 줄 수 초과와 관계없이 다운로드 가능 */}
        {isReady && hasExportImage && exportError && <FieldMessage tone="error">{exportError}</FieldMessage>}
        {isReady && hasExportImage && !exportError && (
          <FieldMessage tone="info">텍스트·뱃지는 빼고 이미지만 저장돼요.</FieldMessage>
        )}
      </div>
    </aside>
  );
}
