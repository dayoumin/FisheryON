'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useKoreanAutoComplete } from '@/app/hooks/useKoreanAutoComplete';

interface KoreanAutoCompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

const KoreanAutoComplete: React.FC<KoreanAutoCompleteProps> = ({
  value,
  onChange,
  placeholder = "학명 또는 국명을 입력하세요...",
  className = ""
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { searchKoreanNames, autoConvert, isKoreanName, isReady } = useKoreanAutoComplete();

  // 자동완성 결과 계산
  const suggestions = isKoreanName(inputValue) ? searchKoreanNames(inputValue, 8) : [];

  // 외부 클릭 감지
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 입력값 변경 처리
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    onChange(newValue);

    // 한국명 입력 시 드롭다운 열기
    if (isKoreanName(newValue)) {
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  // 제안 선택 처리
  const handleSuggestionClick = (scientificName: string) => {
    setInputValue(scientificName);
    onChange(scientificName);
    setIsOpen(false);
    inputRef.current?.focus();
  };

  // 엔터키 처리 (자동 변환)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && isKoreanName(inputValue)) {
      e.preventDefault();
      const converted = autoConvert(inputValue);
      if (converted !== inputValue) {
        setInputValue(converted);
        onChange(converted);
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  // 포커스 처리
  const handleFocus = () => {
    if (isKoreanName(inputValue) && suggestions.length > 0) {
      setIsOpen(true);
    }
  };

  return (
    <div className="relative">
      {/* 입력 필드 */}
      <input
        ref={inputRef}
        type="text"
        value={inputValue}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        placeholder={placeholder}
        className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${className}`}
      />

      {/* 로딩 인디케이터 */}
      {!isReady && (
        <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
          <div className="w-4 h-4 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
        </div>
      )}

      {/* 자동완성 힌트 */}
      {isKoreanName(inputValue) && suggestions.length === 0 && inputValue.length > 1 && (
        <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-xs text-gray-400">
          Enter로 변환
        </div>
      )}

      {/* 자동완성 드롭다운 */}
      {isOpen && suggestions.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-64 overflow-y-auto"
        >
          {suggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.scientificName}-${index}`}
              type="button"
              onClick={() => handleSuggestionClick(suggestion.scientificName)}
              className={`w-full px-3 py-2 text-left hover:bg-blue-50 focus:bg-blue-50 focus:outline-none border-b border-gray-100 last:border-b-0 transition-colors ${
                suggestion.hasMultipleMatches ? 'bg-orange-50/30' : ''
              }`}
            >
              <div className="flex justify-between items-center gap-2">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 flex items-center gap-1.5">
                    <span className="truncate">{suggestion.displayName || suggestion.koreanName}</span>
                    {suggestion.hasMultipleMatches && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800 flex-shrink-0">
                        다른 생물
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 font-mono truncate">
                    {suggestion.scientificName}
                  </div>
                </div>
                {suggestion.isExactMatch && (
                  <div className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded flex-shrink-0 font-medium">
                    정확일치
                  </div>
                )}
              </div>
            </button>
          ))}

          {/* 하단 안내 */}
          <div className="px-3 py-2 text-xs text-gray-500 bg-gray-50 border-t">
            💡 Enter 키를 눌러 학명으로 자동 변환
          </div>
        </div>
      )}
    </div>
  );
};

export default KoreanAutoComplete;