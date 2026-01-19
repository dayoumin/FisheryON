import { useState } from 'react';

/**
 * 태그 관리 커스텀 훅
 * 태그 추가/삭제 로직을 재사용 가능하게 추출
 */
export function useTagManager(initialTags: string[] = []) {
  const [tags, setTags] = useState<string[]>(initialTags);
  const [tagInput, setTagInput] = useState<string>('');

  const handleAddTag = () => {
    const trimmedInput = tagInput.trim();
    if (!trimmedInput) return;

    // 대소문자 구분 없이 중복 확인
    const lowerInput = trimmedInput.toLowerCase();
    const isDuplicate = tags.some(tag => tag.toLowerCase() === lowerInput);

    if (!isDuplicate) {
      setTags([...tags, trimmedInput]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const resetTags = () => {
    setTags([]);
    setTagInput('');
  };

  const setTagsWithInput = (newTags: string[]) => {
    setTags(newTags);
  };

  return {
    tags,
    tagInput,
    setTagInput,
    handleAddTag,
    handleRemoveTag,
    resetTags,
    setTagsWithInput,
  };
}
