import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[5px] border-2 border-black px-2.5 py-0.5 text-xs font-bold transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-main text-black',
        yellow: 'bg-nb-yellow text-black',
        lime: 'bg-nb-lime text-black',
        pink: 'bg-nb-pink text-black',
        red: 'bg-nb-red text-black',
        cyan: 'bg-nb-cyan text-black',
        neutral: 'bg-white text-black',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
