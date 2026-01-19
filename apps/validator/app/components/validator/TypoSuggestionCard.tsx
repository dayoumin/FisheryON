'use client';
import { useEffect, useRef } from 'react';

interface TypoSuggestion {
  scientificName: string;
  editDistance: number;
  confidence: 'high' | 'medium' | 'low';
}

interface TypoSuggestionCardProps {
  suggestions: TypoSuggestion[];
  onAcceptSuggestion: (suggestion: string) => void;
  onRejectAll: () => void;
  onClearInput?: () => void;
  onCloseOnly?: () => void;
  isValidating?: boolean;
}

const CONFIDENCE_META: Record<TypoSuggestion['confidence'], string> = {
  high: '신뢰도 높음',
  medium: '신뢰도 보통',
  low: '신뢰도 낮음',
};

export default function TypoSuggestionCard({
  suggestions,
  onAcceptSuggestion,
  onRejectAll,
  onClearInput,
  onCloseOnly,
  isValidating = false,
}: TypoSuggestionCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        // 외부 클릭 시 오타 제안만 닫고 아무 동작도 하지 않음
        if (onCloseOnly) {
          onCloseOnly();
        }
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        // Enter 키를 누르면 첫 번째 제안 선택, 제안이 없으면 무시하고 검증
        if (suggestions.length > 0) {
          onAcceptSuggestion(suggestions[0].scientificName);
        } else {
          onRejectAll();
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        // Escape 키는 입력 내용을 지움
        if (onClearInput) {
          onClearInput();
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onRejectAll, onAcceptSuggestion, suggestions, onClearInput, onCloseOnly]);

  if (suggestions.length === 0) return null;

  return (
    <div ref={containerRef} className="mt-4 flex items-start gap-2">
      <div className="inline-block bg-white border border-gray-300 rounded-md shadow-lg overflow-hidden">
        <div className="px-3 py-2 text-sm font-medium text-gray-700 bg-gray-50 border-b">
          💡 오타가 감지되었습니다
        </div>
        {suggestions.map((suggestion, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onAcceptSuggestion(suggestion.scientificName)}
            disabled={isValidating}
            className="w-full px-3 py-2 pr-8 text-left hover:bg-blue-50 focus:bg-blue-50 focus:outline-none border-b border-gray-100 last:border-b-0 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm">{suggestion.scientificName}</span>
              <span className="text-[10px] text-gray-500">
                {CONFIDENCE_META[suggestion.confidence]}
              </span>
            </div>
          </button>
        ))}
        <div className="px-3 py-2 text-xs text-gray-500 bg-gray-50 border-t">
          Enter 키 또는 클릭으로 선택
        </div>
      </div>
      <button
        onClick={onRejectAll}
        className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
      >
        무시
      </button>
    </div>
  );
}
