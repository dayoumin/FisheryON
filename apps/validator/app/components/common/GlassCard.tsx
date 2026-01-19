'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { colorClasses, animation } from '@/app/components/design-tokens';

interface GlassCardProps extends React.ComponentProps<typeof Card> {
  hover?: boolean;
  ocean?: boolean;
}

export function GlassCard({
  hover = false,
  ocean = false,
  className,
  children,
  ...props
}: GlassCardProps) {
  return (
    <Card
      className={cn(
        colorClasses.background.glass,
        'border-white/20 shadow-lg',
        hover && [
          animation.classes.smoothHover,
          'hover:shadow-xl hover:scale-[1.02] hover:border-white/30',
        ],
        ocean && 'bg-gradient-to-br from-blue-50/80 via-white/80 to-blue-50/80',
        className
      )}
      {...props}
    >
      {children}
    </Card>
  );
}