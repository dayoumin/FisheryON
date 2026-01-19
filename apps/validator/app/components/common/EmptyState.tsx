'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { typography } from '@/app/components/design-tokens';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-12 text-center',
        className
      )}
    >
      {icon && (
        <div className="mb-4 text-muted-foreground [&>svg]:h-12 [&>svg]:w-12">
          {icon}
        </div>
      )}
      <h3 className={cn(typography.h3.className, 'text-foreground')}>
        {title}
      </h3>
      {description && (
        <p className={cn(typography.body.className, 'mt-2 text-muted-foreground max-w-sm')}>
          {description}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}