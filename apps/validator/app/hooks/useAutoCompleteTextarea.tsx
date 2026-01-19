import { useState, useRef, useCallback, useEffect } from 'react';
import { useKoreanAutoComplete } from './useKoreanAutoComplete';

export interface AutoCompleteSuggestion {
  koreanName: string;
  scientificName: string;
  isExactMatch: boolean;
}

interface CurrentWordInfo {
  word: string;
  start: number;
  end: number;
}

interface UseAutoCompleteTextareaReturn {
  // Refs
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  dropdownRef: React.RefObject<HTMLDivElement | null>;

  // State
  suggestions: AutoCompleteSuggestion[];
  showSuggestions: boolean;
  selectedSuggestionIndex: number;
  currentWordInfo: CurrentWordInfo | null;

  // Functions
  updateSuggestions: (text: string) => void;
  handleSuggestionSelect: (scientificName: string, value: string, onValueChange: (value: string) => void) => void;
  adjustHeight: () => void;
  setShowSuggestions: (show: boolean) => void;
  setSelectedSuggestionIndex: (index: number | ((prev: number) => number)) => void;

  // Korean autocomplete utilities
  isReady: boolean;
}

/**
 * Reusable Textarea Hook with Auto-complete
 *
 * Used in ManualInputForm and KoreanNameSearch for consistent auto-complete behavior
 * Provides suggestions based on Korean names or scientific names
 *
 * @example
 * const { textareaRef, suggestions, updateSuggestions, ... } = useAutoCompleteTextarea();
 */
export function useAutoCompleteTextarea(): UseAutoCompleteTextareaReturn {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [currentWordInfo, setCurrentWordInfo] = useState<CurrentWordInfo | null>(null);
  const [suggestions, setSuggestions] = useState<AutoCompleteSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(0);

  // Korean autocomplete hook
  const {
    isKoreanName,
    isReady,
    searchKoreanNames,
    searchScientificNames,
    replaceWordAtPosition
  } = useKoreanAutoComplete();

  const positionDropdown = useCallback(() => {
    const textarea = textareaRef.current;
    const dropdown = dropdownRef.current;

    if (!textarea || !dropdown) {
      return;
    }

    const offsetParent = textarea.offsetParent as HTMLElement | null;
    if (!offsetParent) {
      return;
    }

    const textareaRect = textarea.getBoundingClientRect();
    const parentRect = offsetParent.getBoundingClientRect();
    const relativeLeft = textarea.offsetLeft;
    const topPosition = textareaRect.bottom - parentRect.top + 4; // 4px gap

    dropdown.style.left = `${relativeLeft}px`;
    dropdown.style.right = 'auto';
    dropdown.style.width = `${textareaRect.width}px`;
    dropdown.style.maxWidth = `${textareaRect.width}px`;
    dropdown.style.top = `${topPosition}px`;
  }, []);

  useEffect(() => {
    if (!showSuggestions || suggestions.length === 0) {
      return;
    }
    positionDropdown();
  }, [showSuggestions, suggestions, positionDropdown]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const handleResize = () => positionDropdown();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [positionDropdown]);

  // Auto-adjust textarea height
  const adjustHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      const lineHeight = 24; // line height in pixels
      const maxLines = 10;
      const maxHeight = lineHeight * maxLines;
      const newHeight = Math.min(textarea.scrollHeight, maxHeight);
      textarea.style.height = `${Math.max(newHeight, 60)}px`; // minimum 60px
    }
    positionDropdown();
  }, [positionDropdown]);

  // Update suggestions based on current input
  const updateSuggestions = useCallback((text: string) => {
    if (!isReady) return;

    // Get the last word from comma or newline separated input
    const words = text.split(/[,\n]/).map(w => w.trim());
    const lastWord = words[words.length - 1];

    if (!lastWord) {
      setSuggestions([]);
      setShowSuggestions(false);
      setCurrentWordInfo(null);
      return;
    }

    // Search using appropriate function based on input type
    const searchFn = isKoreanName(lastWord) ? searchKoreanNames : searchScientificNames;
    const results = searchFn(lastWord, 15);

    setSuggestions(results);
    setShowSuggestions(results.length > 0);
    setSelectedSuggestionIndex(0); // Reset selection

    // Store current word position for replacement
    const lastWordStart = text.lastIndexOf(lastWord);
    setCurrentWordInfo({
      word: lastWord,
      start: lastWordStart,
      end: lastWordStart + lastWord.length
    });
  }, [isReady, searchKoreanNames, searchScientificNames, isKoreanName]);

  // Handle suggestion selection
  const handleSuggestionSelect = useCallback((
    scientificName: string,
    value: string,
    onValueChange: (value: string) => void
  ) => {
    if (!currentWordInfo) return;

    const newText = replaceWordAtPosition(
      value,
      scientificName,
      currentWordInfo.start,
      currentWordInfo.end
    );

    onValueChange(newText);
    setShowSuggestions(false);

    // Set cursor position after replacement
    setTimeout(() => {
      const textarea = textareaRef.current;
      if (textarea) {
        const newCursorPos = currentWordInfo.start + scientificName.length;
        textarea.setSelectionRange(newCursorPos, newCursorPos);
        textarea.focus();
      }
    }, 0);
  }, [currentWordInfo, replaceWordAtPosition]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        textareaRef.current &&
        !textareaRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return {
    textareaRef,
    dropdownRef,
    suggestions,
    showSuggestions,
    selectedSuggestionIndex,
    currentWordInfo,
    updateSuggestions,
    handleSuggestionSelect,
    adjustHeight,
    setShowSuggestions,
    setSelectedSuggestionIndex,
    isReady,
  };
}
