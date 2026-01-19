"use client"

import { Loader2, Send } from 'lucide-react'
import { COLORS } from "@/app/lib/ui-constants"

interface ValidateButtonProps {
  onClick: () => void
  disabled: boolean
  isLoading: boolean
  ariaLabel: string
  title: string
}

export function ValidateButton({
  onClick,
  disabled,
  isLoading,
  ariaLabel,
  title
}: ValidateButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`p-3 sm:p-2 rounded-full ${COLORS.button.primary.full} disabled:${COLORS.button.disabled.base} disabled:${COLORS.button.disabled.cursor} transition-all duration-300 min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px]`}
      title={title}
      aria-label={ariaLabel}
    >
      {isLoading ? (
        <Loader2 className={`w-4 h-4 ${COLORS.button.text} animate-spin`} />
      ) : (
        <Send className={`w-4 h-4 ${COLORS.button.text}`} />
      )}
    </button>
  )
}