import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative w-full rounded-2xl border p-4 flex items-start gap-3',
  {
    variants: {
      variant: {
        default:
          'border-slate-900/10 bg-slate-900/[0.03] text-slate-900 dark:border-white/15 dark:bg-white/[0.06] dark:text-white',
        warning:
          'border-amber-500/35 bg-amber-500/10 text-amber-950 dark:border-amber-400/35 dark:bg-amber-400/12 dark:text-amber-100',
        destructive:
          'border-rose-500/35 bg-rose-500/10 text-rose-950 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-100',
        info:
          'border-sky-500/30 bg-sky-500/10 text-sky-950 dark:border-sky-400/35 dark:bg-sky-400/12 dark:text-sky-100',
        success:
          'border-emerald-500/30 bg-emerald-500/10 text-emerald-950 dark:border-emerald-400/35 dark:bg-emerald-400/12 dark:text-emerald-100',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <div
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}
