/**
 * 배너 유형별 편집 내용 임시 보관 (이 브라우저 탭이 열려 있는 동안).
 *
 * - Editor에서 목록으로 나갔다가 같은 배너로 다시 들어오면 마지막 편집 상태 그대로 이어서 작업
 * - 서버·저장소에 보내지 않고 메모리에만 둠 → 새로고침하거나 탭을 닫으면 사라짐
 *   (그래서 바뀐 내용이 있으면 새로고침·닫기 전에 브라우저 확인 창을 띄움 — App.tsx)
 * - 업로드한 이미지는 브라우저 메모리 주소(blob:)라 그대로 다시 쓸 수 있음
 */
import type { BannerSlot, BannerVisibility } from '../types/banner';

export interface EditorDraft {
  slots: BannerSlot[];
  visibility: BannerVisibility;
  /** 처음 상태에서 바뀐 내용이 있는지 */
  isDirty: boolean;
}

const drafts = new Map<string, EditorDraft>();

export const getDraft = (bannerId: string) => drafts.get(bannerId);

export const saveDraft = (bannerId: string, draft: EditorDraft) => {
  drafts.set(bannerId, draft);
};

export const clearDraft = (bannerId: string) => {
  drafts.delete(bannerId);
};

/** 이 배너에 이어서 할 편집 내용이 있는지 (목록 카드의 "편집 중" 표시) */
export const isDraftDirty = (bannerId: string) => Boolean(drafts.get(bannerId)?.isDirty);

/** 어느 배너든 바뀐 내용이 있는지 (새로고침·닫기 경고용) */
export const hasDirtyDraft = () => [...drafts.values()].some((draft) => draft.isDirty);

/**
 * 결과물에 영향을 주는 값만 뽑은 비교용 문자열.
 * (배너 id, 이미지 원본 크기처럼 자동으로 채워지는 값은 제외 → "사용자가 바꿨는지"만 판단)
 */
export const getDraftSignature = (slots: BannerSlot[], visibility: BannerVisibility) =>
  JSON.stringify({
    visibility,
    slots: slots.map((slot) => ({
      content: slot.content,
      fills: slot.fills,
      selectedImageId: slot.selectedImageId,
      images: slot.images.map((image) => [image.id, image.transform]),
    })),
  });
