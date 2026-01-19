import { Textarea } from "@/components/ui/textarea";
import { ValidationProps } from "./types";
import { MANUAL_INPUT_LIMIT } from "../../constants";
import { FormField, ClearButton, ValidateButton, ValidationContainer } from "@/app/components/common";
import { useEffect, useCallback, useRef } from "react";
import { ARIA_LABELS } from "@/app/lib/ui-constants";
import { useAutoCompleteTextarea } from "@/app/hooks/useAutoCompleteTextarea";
import { useIsMobile } from "@/app/hooks/useIsMobile";

interface ManualInputFormProps extends ValidationProps {
  manualInput: string;
  onInputChange: (value: string) => void;
  onValidate: () => Promise<void>;
  onClearResults?: () => void;
}

export default function ManualInputForm({
  manualInput,
  onInputChange,
  onValidate,
  onClearResults,
  selectedDatabase,
  isLoading
}: ManualInputFormProps) {
  const isMobile = useIsMobile();
  const justSelectedRef = useRef(false); // 방금 선택했는지 추적

  // 자동완성 Hook 사용 (중복 코드 제거)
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

  // 입력 내용 지우기
  const handleClear = useCallback(() => {
    onInputChange('');
    // 검증 결과도 지우기
    if (onClearResults) {
      onClearResults();
    }
  }, [onInputChange, onClearResults]);

  // 입력 값이 변경될 때마다 높이 조절
  useEffect(() => {
    adjustHeight();
  }, [manualInput, adjustHeight]);

  // 입력된 학명 개수 계산
  const inputNames = manualInput
    .split(/[,\n]/)
    .map(name => name.trim())
    .filter(name => name.length > 0);

  const uniqueNames = Array.from(new Set(inputNames));

  const inputCount = uniqueNames.length;
  const isOverLimit = inputCount > MANUAL_INPUT_LIMIT;

  // 속명만 입력한 경우 감지 (대문자로 시작하는 단일 단어)
  const hasOnlyGenus = uniqueNames.length === 1 && /^[A-Z][a-z]+$/.test(uniqueNames[0]);
  const genusWarningMessage = hasOnlyGenus
    ? `속명("${uniqueNames[0]}")으로 검색하려면 '국영문 검색' 탭을 사용하세요.`
    : undefined;

  return (
    <ValidationContainer>
      <FormField
        label="직접 입력"
        error={isOverLimit ? `최대 ${MANUAL_INPUT_LIMIT}개까지 입력 가능합니다.` : undefined}
        warning={genusWarningMessage}
      >
        <div className="relative w-full flex items-center">
          <Textarea
            ref={textareaRef}
            id="manual-input-textarea"
            placeholder={isMobile ? "" : "학명 또는 국명을 입력하세요 (쉼표나 줄바꿈으로 구분)"}
            aria-label={isMobile ? "학명 또는 국명을 입력하세요" : undefined}
            value={manualInput}
            onChange={(e) => {
              const newValue = e.target.value;
              onInputChange(newValue);

              // 방금 선택한 직후가 아닐 때만 자동완성 업데이트
              if (!justSelectedRef.current) {
                setTimeout(() => updateSuggestions(newValue), 0);
              } else {
                justSelectedRef.current = false;
              }
            }}
            onKeyDown={(e) => {
              // 자동완성 키보드 네비게이션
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
                      manualInput,
                      onInputChange
                    );
                  }
                  return;
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setShowSuggestions(false);
                  return;
                }
              }

              // 검증 실행 (Ctrl+Enter)
              if (e.ctrlKey && e.key === 'Enter' && !isLoading && manualInput && selectedDatabase && !isOverLimit) {
                e.preventDefault();
                onValidate();
              }
            }}
            onSelect={() => updateSuggestions(manualInput)} // 커서 이동 시에도 체크
            onFocus={() => updateSuggestions(manualInput)} // 포커스 시에도 체크
            disabled={isLoading}
            className="min-h-[60px] resize-none pr-32 overflow-hidden w-full"
            style={{ height: '60px' }}
          />
          <div className="absolute right-2 flex items-center gap-1">
            <ClearButton
              onClear={handleClear}
              visible={!!manualInput}
            />
            <ValidateButton
              onClick={onValidate}
              disabled={!manualInput || !selectedDatabase || isLoading || isOverLimit}
              isLoading={isLoading}
              ariaLabel={isLoading ? '검증 중' : ARIA_LABELS.validate}
              title={isLoading ? '검증 중...' : '검증하기'}
            />
          </div>

          {/* 자동완성 드롭다운 (다크 모드 지원 추가) */}
          {showSuggestions && suggestions.length > 0 && (
            <div
              ref={dropdownRef}
              className="absolute z-50 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-y-auto"
            >
            {suggestions.map((suggestion, index) => (
              <button
                key={index}
                type="button"
                onClick={() => {
                  justSelectedRef.current = true;
                  handleSuggestionSelect(suggestion.scientificName, manualInput, onInputChange);
                }}
                className={`w-full px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-blue-900 focus:bg-blue-50 dark:focus:bg-blue-900 focus:outline-none border-b border-gray-100 dark:border-gray-700 last:border-b-0 ${
                  index === selectedSuggestionIndex ? 'bg-blue-100 dark:bg-blue-800' : ''
                }`}
              >
                <div className="flex justify-between items-center">
                  <div>
                    <div className="text-sm font-medium text-gray-900 dark:text-gray-100">
                      {suggestion.koreanName}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                      {suggestion.scientificName}
                    </div>
                  </div>
                  {suggestion.isExactMatch && (
                    <div className="text-xs bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 px-2 py-1 rounded">
                      정확일치
                    </div>
                  )}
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
