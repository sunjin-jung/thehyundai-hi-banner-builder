import type { UploadedImage } from '../../types/banner';
import radioOn from '../../assets/icons/radio-on.svg';
import radioOff from '../../assets/icons/radio-off.svg';
import trashIcon from '../../assets/icons/trash.svg';
import './ImageListItem.css';

interface ImageListItemProps {
  image: UploadedImage;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

/** "업로드된 이미지" 한 줄: 라디오 + 번호 + 썸네일 + 파일명 (+ 마우스 올리면 삭제 버튼) */
export default function ImageListItem({ image, index, isSelected, onSelect, onDelete }: ImageListItemProps) {
  return (
    <li className="image-list-item">
      <button
        type="button"
        role="radio"
        aria-checked={isSelected}
        className="image-list-item__select"
        onClick={onSelect}
      >
        <span className="image-list-item__index">
          <img src={isSelected ? radioOn : radioOff} alt="" width={20} height={20} />
          <span className="image-list-item__number">{index + 1}</span>
        </span>
        <span className="image-list-item__file">
          {/* 작은 썸네일 (이미지가 없으면 Figma처럼 검정 박스) */}
          <span className="image-list-item__thumb">
            {image.src && <img src={image.src} alt="" />}
          </span>
          <span className="image-list-item__name">{image.fileName}</span>
        </span>
      </button>

      <button
        type="button"
        className="image-list-item__delete"
        onClick={onDelete}
        aria-label={`${image.fileName} 삭제`}
      >
        <img src={trashIcon} alt="" width={20} height={20} />
      </button>
    </li>
  );
}
