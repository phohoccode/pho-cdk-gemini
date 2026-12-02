import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative w-full rounded-[5px] border-2 border-black p-4 shadow-[4px_4px_0px_0px_#000] flex items-start gap-3',
  {
    variants: {
      variant: {
        default: 'bg-white text-black',
        warning: 'bg-nb-yellow text-black',
        destructive: 'bg-nb-red text-black',
        info: 'bg-nb-cyan text-black',
        success: 'bg-nb-lime text-black',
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
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}
