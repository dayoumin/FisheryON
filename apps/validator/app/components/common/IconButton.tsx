'use client';

import React from 'react';
import { Button, ButtonProps } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface IconButtonProps extends ButtonProps {
  icon: React.ReactNode;
  iconPosition?: 'left' | 'right';
}

export function IconButton({
  icon,
  iconPosition = 'left',
  children,
  className,
  ...props
}: IconButtonProps) {
  return (
    <Button
      className={cn(
        'inline-flex items-center',
        iconPosition === 'left' ? 'flex-row' : 'flex-row-reverse',
        className
      )}
      {...props}
    >
      <span className={cn(
        'inline-flex h-4 w-4',
        children && (iconPosition === 'left' ? 'mr-2' : 'ml-2')
      )}>
        {icon}
      </span>
      {children}
    </Button>
  );
}