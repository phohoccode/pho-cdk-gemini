import * as React from 'react';
import { Checkbox as CheckboxControl } from '@ui-sdk/react/checkbox';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CheckboxProps {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  color?: string;
}

const boxSizes = {
  sm: 'h-[18px] w-[18px]',
  md: 'h-[22px] w-[22px]',
  lg: 'h-[26px] w-[26px]',
};

const iconSizes = {
  sm: 'h-3 w-3',
  md: 'h-3.5 w-3.5',
  lg: 'h-4 w-4',
};

export function Checkbox({
  checked = false,
  onCheckedChange,
  disabled = false,
  label,
  size = 'sm',
}: CheckboxProps) {
  const id = React.useId();

  return (
    <div className="inline-flex items-start gap-2.5">
      <CheckboxControl
        id={id}
        checked={checked}
        onCheckedChange={(next) => onCheckedChange?.(next === true)}
        disabled={disabled}
        className={cn(
          'relative mt-0.5 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-[6px] border transition-[transform,background-color,border-color,box-shadow] duration-150 active:scale-[0.9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0b0e18] disabled:cursor-not-allowed disabled:opacity-45',
          boxSizes[size],
          checked
            ? 'border-sky-400/70 bg-sky-500 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_10px_rgba(14,165,233,0.35)]'
            : 'border-slate-900/25 bg-white/80 text-transparent hover:border-slate-900/40 hover:bg-white dark:border-white/30 dark:bg-white/[0.08] dark:hover:border-white/45 dark:hover:bg-white/[0.12]'
        )}
      >
        <Check
          className={cn(
            'stroke-[3] transition-transform duration-150',
            iconSizes[size],
            checked ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
          )}
        />
      </CheckboxControl>
      {label && (
        <label
          htmlFor={id}
          className="cursor-pointer text-[13px] leading-5 font-medium text-slate-800 select-none dark:text-white/90"
        >
          {label}
        </label>
      )}
    </div>
  );
}
