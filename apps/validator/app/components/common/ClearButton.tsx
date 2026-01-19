"use client"

import { useCallback } from 'react';
import { X } from 'lucide-react';
import { ARIA_LABELS } from '@/app/lib/ui-constants';

interface ClearButtonProps {
  onClear: () => void;
  visible?: boolean;
  className?: string;
}

export function ClearButton({
  onClear,
  visible = true,
  className = ""
}: ClearButtonProps) {
  const handleClear = useCallback(() => {
    onClear();
  }, [onClear]);

  if (!visible) return null;

  return (
    <button
      onClick={handleClear}
      className={`p-1.5 sm:p-1.5 p-3 rounded-full hover:bg-gray-100 transition-colors min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] ${className}`}
      title="지우기"
      aria-label={ARIA_LABELS.clearInput}
      type="button"
    >
      <X className="w-4 h-4 text-gray-500" />
    </button>
  );
}