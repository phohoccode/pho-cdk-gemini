import * as React from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-lg border border-slate-900/10 bg-slate-900/[0.08] dark:border-white/10 dark:bg-white/[0.08]',
        className
      )}
      {...props}
    />
  );
}
