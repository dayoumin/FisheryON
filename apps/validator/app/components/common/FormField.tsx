'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { typography } from '@/app/components/design-tokens';

interface FormFieldProps {
  label: string;
  error?: string;
  warning?: string; // 경고 메시지 (노란색)
  helpText?: string;
  required?: boolean;
  className?: string;
  hideMessageSpace?: boolean; // 메시지 공간 숨기기 (검색 결과 등이 바로 아래에 있을 때)
  children: React.ReactNode;
}

export function FormField({
  label,
  error,
  warning,
  helpText,
  required,
  className,
  hideMessageSpace = false,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-0.5 mt-0.5 sm:mt-0', className)}>
      <Label className={cn(typography.small.className, 'font-medium', 'hidden sm:block')}>
        {label}
        {required && <span className="text-destructive ml-1">*</span>}
      </Label>
      {children}
      {/* 최소 높이 예약으로 레이아웃 안정성 확보 (공간 절약) */}
      {!hideMessageSpace && (
        <div className="min-h-[14px] mt-0">
          {helpText && !error && !warning && (
            <p className={typography.caption.className}>
              {helpText}
            </p>
          )}
          {warning && !error && (
            <p className={cn(typography.caption.className, 'text-orange-600 dark:text-orange-400')}>
              ⚠️ {warning}
            </p>
          )}
          {error && (
            <p className={cn(typography.caption.className, 'text-destructive')}>
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}