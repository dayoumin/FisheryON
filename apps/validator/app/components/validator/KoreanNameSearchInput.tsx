"use client"

import { ClearButton, FormField, ValidateButton, ValidationContainer } from "@/app/components/common"
import { ARIA_LABELS } from "@/app/lib/ui-constants"
import { Textarea } from "@/components/ui/textarea"
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useAutoCompleteTextarea } from "@/app/hooks/useAutoCompleteTextarea"
import { useIsMobile } from "@/app/hooks/useIsMobile"

interface KoreanNameSearchInputProps {
  searchQuery: string
  setSearchQuery: (query: string) => void
  isSearching: boolean
  onSearch: () => void
  error: string | null
}

export default function KoreanNameSearchInput({
  searchQuery,
  setSearchQuery,
  isSearching,
  onSearch,
  error
}: KoreanNameSearchInputProps) {
  const isMobile = useIsMobile()
  const justSelectedRef = useRef(false); // 방금 항목 선택했는지 추적

  const {
    textareaRef,
    dropdownRef,
    suggestions,
    showSuggestions,
    selectedSuggestionIndex,
    updateSuggestions,
    handleSuggestionSelect,
    adjustHeight,
    setShowSuggestions,
    setSelectedSuggestionIndex,
  } = useAutoCompleteTextarea();

  // 입력 값이 변경될 때마다 높이 조절
  useEffect(() => {
    adjustHeight();
  }, [searchQuery, adjustHeight]);

  // 드롭다운 표시 여부 계산 (성능 최적화)
  const shouldShowDropdown = useMemo(
    () => showSuggestions && suggestions.length > 0 && !isSearching,
    [showSuggestions, suggestions.length, isSearching]
  );

  // 입력 텍스트 지우기 (입력창의 X 버튼)
  const handleClearInput = useCallback(() => {
    setSearchQuery('');
    setShowSuggestions(false);
  }, [setSearchQuery, setShowSuggestions]);

  return (
    <ValidationContainer>
      <FormField
        label="국영문 검색"
        error={error || undefined}
        warning={undefined}
      >
        <div className="relative w-full flex items-center">
          <Textarea
            ref={textareaRef}
            id="search-query"
            placeholder={isMobile ? "" : "국명, 학명, 또는 속명 입력 (예: 고라니, Homo sapiens, Carex)"}
            aria-label={isMobile ? "국명, 학명, 또는 속명을 입력하세요" : undefined}
            value={searchQuery}
            onChange={(e) => {
              const newValue = e.target.value;
              setSearchQuery(newValue);

              // 방금 선택한 직후가 아닐 때만 자동완성 업데이트
              if (!justSelectedRef.current) {
                setTimeout(() => updateSuggestions(newValue), 0);
              } else {
                justSelectedRef.current = false;
              }
            }}
            onKeyDown={(e) => {
              // 자동완성 드롭다운이 표시 중일 때 키보드 네비게이션
              if (showSuggestions && suggestions.length > 0) {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSelectedSuggestionIndex(prev =>
                    Math.min(prev + 1, suggestions.length - 1)
                  );
                  return;
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSelectedSuggestionIndex(prev => Math.max(prev - 1, 0));
                  return;
                } else if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
                  e.preventDefault();

                  // 화살표로 선택한 항목 사용
                  const selectedSuggestion = suggestions[selectedSuggestionIndex];
                  if (selectedSuggestion) {
                    justSelectedRef.current = true;
                    handleSuggestionSelect(
                      selectedSuggestion.scientificName,
                      searchQuery,
                      setSearchQuery
                    );
                  }
                  return;
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setShowSuggestions(false);
                  return;
                }
              }

              // 검색 실행 (Ctrl+Enter)
              if (e.ctrlKey && e.key === 'Enter' && !isSearching && searchQuery.trim()) {
                e.preventDefault();
                onSearch();
              }
            }}
            onSelect={() => {
              if (!justSelectedRef.current) {
                updateSuggestions(searchQuery);
              }
            }}
            onFocus={() => {
              if (!justSelectedRef.current) {
                updateSuggestions(searchQuery);
              }
            }}
            className="h-[60px] min-h-[60px] resize-none pr-32 overflow-hidden w-full"
            disabled={isSearching}
          />
          <div className="absolute right-2 flex items-center gap-1">
            <ClearButton
              onClear={handleClearInput}
              visible={!!searchQuery}
            />
            <ValidateButton
              onClick={onSearch}
              disabled={!searchQuery.trim() || isSearching}
              isLoading={isSearching}
              ariaLabel={isSearching ? '검색 중' : ARIA_LABELS.search}
              title={isSearching ? '검색 중...' : '검색하기'}
            />
          </div>

          {/* 자동완성 드롭다운 (검색 중이거나 결과가 있을 때는 숨김) */}
          {shouldShowDropdown && (
            <div
              ref={dropdownRef}
              role="listbox"
              aria-label="국명 자동완성 목록"
              className="absolute z-50 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-y-auto"
            >
            {suggestions.map((suggestion, index) => (
              <button
                key={index}
                type="button"
                role="option"
                aria-selected={index === selectedSuggestionIndex}
                className={`w-full px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-blue-900 focus:bg-blue-50 dark:focus:bg-blue-900 focus:outline-none border-b border-gray-100 dark:border-gray-700 last:border-b-0 ${
                  index === selectedSuggestionIndex ? 'bg-blue-100 dark:bg-blue-800' : ''
                }`}
                onClick={() => {
                  justSelectedRef.current = true;
                  handleSuggestionSelect(suggestion.scientificName, searchQuery, setSearchQuery);
                }}
              >
                <div className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  {suggestion.koreanName}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                  {suggestion.scientificName}
                </div>
              </button>
            ))}
              <div className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900 border-t dark:border-gray-700">
                💡 ↑↓ 화살표로 이동, Enter로 선택, Esc로 닫기
              </div>
            </div>
          )}
        </div> {/* relative container 끝 */}
      </FormField>
    </ValidationContainer>
  );
}