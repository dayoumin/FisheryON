'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { typography, animation } from '@/app/components/design-tokens';

interface ProgressIndicatorProps {
  current: number;
  total: number;
  message?: string;
  className?: string;
}

export function ProgressIndicator({
  current,
  total,
  message,
  className,
}: ProgressIndicatorProps) {
  const percentage = total > 0 ? (current / total) * 100 : 0;

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Loader2 className={cn('h-4 w-4', animation.classes.spin)} />
          <span className={typography.small.className}>
            {message || `처리 중... ${current}/${total}`}
          </span>
        </div>
        <span className={cn(typography.caption.className, 'tabular-nums')}>
          {Math.round(percentage)}%
        </span>
      </div>
      <Progress value={percentage} className="h-2" />
    </div>
  );
}