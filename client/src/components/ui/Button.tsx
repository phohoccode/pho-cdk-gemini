import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-semibold tracking-tight whitespace-nowrap select-none outline-none transition-[transform,background-color,border-color,box-shadow,opacity] duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#070a12] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'border border-sky-400/40 bg-[#0088ff] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_18px_rgba(0,136,255,0.28)] hover:bg-[#1a95ff]',
        yellow:
          'border border-sky-400/40 bg-sky-500 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_16px_rgba(14,165,233,0.24)] hover:bg-sky-600 dark:bg-sky-500/85 dark:hover:bg-sky-500',
        lime:
          'border border-emerald-400/40 bg-emerald-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_16px_rgba(16,185,129,0.26)] hover:bg-emerald-500',
        destructive:
          'border border-rose-400/40 bg-rose-500 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_16px_rgba(244,63,94,0.24)] hover:bg-rose-600 dark:bg-rose-500/85 dark:hover:bg-rose-500',
        neutral: 'liquid-glass-pill text-slate-800 dark:text-white',
        noShadow:
          'border border-slate-900/10 bg-slate-900/[0.04] text-slate-800 hover:bg-slate-900/[0.08] dark:border-white/14 dark:bg-white/[0.06] dark:text-white/90 dark:hover:bg-white/[0.12]',
        ghost:
          'border border-transparent bg-transparent text-slate-700 hover:bg-slate-900/[0.06] hover:text-slate-950 dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white',
      },
      size: {
        default: 'h-10 gap-2 px-5 text-sm [&_svg]:size-4',
        sm: 'h-8 gap-1.5 px-3.5 text-[13px] [&_svg]:size-3.5',
        lg: 'h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]',
        icon: 'h-9 w-9 p-0 gap-0 [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  pull?: boolean;
  tint?: number;
}

export function Button({
  className,
  variant = 'default',
  size = 'default',
  pull: _pull,
  tint: _tint,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {children}
    </button>
  );
}
