import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { IMAGE_ACCEPT } from '../../utils/imageImport';
import uploadIcon from '../../assets/icons/upload.svg';
import FieldMessage from '../FieldMessage/FieldMessage';
import './ImageUploader.css';

interface ImageUploaderProps {
  /** 파일 추가 (클릭 선택·드래그 앤 드롭 공통) */
  onAddFiles: (files: File[]) => void;
  fileError: string | null;
}

/**
 * "이미지 업로드" 영역: 점선 박스(클릭/드래그 앤 드롭).
 * (URL 입력은 우선 제거 — 다시 필요하면 utils/imageImport.ts의 imageFromUrl 사용)
 * 이미지를 추가해도 이 영역은 계속 남아 있어서 여러 장을 이어서 추가할 수 있습니다.
 */
export default function ImageUploader({ onAddFiles, fileError }: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  /* ---------- 파일 선택 ---------- */
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    // 같은 파일을 연속으로 골라도 change가 다시 발생하도록 값 비우기
    e.target.value = '';
    if (files.length) onAddFiles(files);
  };

  /* ---------- 드래그 앤 드롭 ---------- */
  const handleDragOver = (e: DragEvent) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault(); // drop 허용
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    // 박스 안쪽 요소로 옮겨갈 때는 유지
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length) onAddFiles(files);
  };

  const dropzoneClass = [
    'upload-dropzone',
    isDragOver ? 'is-drag-over' : '',
    fileError ? 'is-error' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="image-uploader">
      <div className="image-uploader__file">
        <button
          type="button"
          className={dropzoneClass}
          onClick={() => inputRef.current?.click()}
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <img src={uploadIcon} alt="" width={24} height={24} />
          <span className="upload-dropzone__primary">
            {isDragOver ? '여기에 놓아 이미지 추가' : '클릭하여 이미지 업로드'}
          </span>
          <span className="upload-dropzone__secondary">드래그 앤 드롭</span>
        </button>
        <input
          ref={inputRef}
          className="image-uploader__input"
          type="file"
          accept={IMAGE_ACCEPT}
          multiple
          onChange={handleFileChange}
          tabIndex={-1}
          aria-hidden="true"
        />
        {fileError && <FieldMessage tone="error">{fileError}</FieldMessage>}
      </div>

    </div>
  );
}
