'use client';

import React from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { typography, colorClasses } from '@/app/components/design-tokens';

interface StatDisplayProps {
  total: number;
  valid: number;
  invalid: number;
  compact?: boolean;
  className?: string;
}

export function StatDisplay({
  total,
  valid,
  invalid,
  compact = false,
  className,
}: StatDisplayProps) {
  if (compact) {
    return (
      <div className={cn('flex items-center gap-4 text-sm', className)}>
        <span className="text-muted-foreground">
          Total: <span className="font-medium text-foreground">{total}</span>
        </span>
        <span className={cn('flex items-center gap-1', colorClasses.status.valid)}>
          <Check className="h-3 w-3" />
          {valid}
        </span>
        <span className={cn('flex items-center gap-1', colorClasses.status.invalid)}>
          <X className="h-3 w-3" />
          {invalid}
        </span>
      </div>
    );
  }

  return (
    <div className={cn('grid grid-cols-3 gap-4', className)}>
      <div className="text-center">
        <p className={typography.caption.className}>Total</p>
        <p className={cn(typography.h3.className, 'mt-1')}>{total}</p>
      </div>
      <div className="text-center">
        <p className={cn(typography.caption.className, colorClasses.status.valid)}>
          Valid
        </p>
        <p className={cn(typography.h3.className, colorClasses.status.valid, 'mt-1')}>
          {valid}
        </p>
      </div>
      <div className="text-center">
        <p className={cn(typography.caption.className, colorClasses.status.invalid)}>
          Invalid
        </p>
        <p className={cn(typography.h3.className, colorClasses.status.invalid, 'mt-1')}>
          {invalid}
        </p>
      </div>
    </div>
  );
}