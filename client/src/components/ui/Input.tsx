import * as React from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

export type GlassFieldInputSize = 'sm' | 'md' | 'lg';

export interface GlassFieldInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'size' | 'onChange' | 'value' | 'defaultValue'
  > {
  size?: GlassFieldInputSize;
  start?: React.ReactNode;
  end?: React.ReactNode;
  clearable?: boolean;
  clearLabel?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  inputClassName?: string;
}

const fieldSizes: Record<
  GlassFieldInputSize,
  { host: string; clear: string; icon: string }
> = {
  sm: {
    host: 'h-8 px-3 text-[16px] sm:text-[13px]',
    clear: 'h-5 w-5',
    icon: 'h-3 w-3',
  },
  md: {
    host: 'h-10 px-4 text-[16px] sm:text-sm',
    clear: 'h-6 w-6',
    icon: 'h-3.5 w-3.5',
  },
  lg: {
    host: 'h-12 px-4 text-[16px]',
    clear: 'h-7 w-7',
    icon: 'h-3.5 w-3.5',
  },
};

/**
 * GPU-composited CSS Liquid Glass pill input with optional leading/trailing
 * slots and an inline clear button (zero WebGL drawDom overhead).
 */
export function GlassFieldInput({
  size = 'md',
  start,
  end,
  clearable = true,
  clearLabel,
  value,
  defaultValue,
  onValueChange,
  onChange,
  disabled,
  readOnly,
  className,
  inputClassName,
  ...rest
}: GlassFieldInputProps) {
  const { t } = useLanguage();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uncontrolled, setUncontrolled] = React.useState(defaultValue ?? '');
  const currentValue = value !== undefined ? value : uncontrolled;
  const showClear =
    clearable && currentValue.length > 0 && !disabled && !readOnly;
  const s = fieldSizes[size];

  const handleChange: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    const next = e.target.value;
    if (value === undefined) setUncontrolled(next);
    onValueChange?.(next);
    onChange?.(e);
  };

  const handleClear = () => {
    if (value === undefined) setUncontrolled('');
    onValueChange?.('');
    inputRef.current?.focus();
  };

  return (
    <div
      className={cn(
        'liquid-glass-input relative inline-flex w-full items-center gap-2 rounded-full text-slate-900 transition-[border-color,box-shadow] duration-150 has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-45 dark:text-white',
        s.host,
        className
      )}
    >
      {start && (
        <span className="flex shrink-0 items-center text-slate-500 select-none dark:text-white/55">
          {start}
        </span>
      )}
      <input
        ref={inputRef}
        value={currentValue}
        onChange={handleChange}
        disabled={disabled}
        readOnly={readOnly}
        className={cn(
          'h-full min-w-0 flex-1 bg-transparent font-medium text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-400 disabled:cursor-not-allowed dark:text-white dark:placeholder:text-white/45',
          inputClassName
        )}
        {...rest}
      />
      {end && <span className="flex shrink-0 items-center">{end}</span>}
      {showClear && (
        <button
          type="button"
          onClick={handleClear}
          aria-label={clearLabel ?? t('clear_input')}
          className={cn(
            'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-900/12 bg-slate-900/[0.08] text-slate-600 transition-[transform,background-color,color] duration-150 hover:bg-slate-900/[0.15] hover:text-slate-950 active:scale-[0.9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] dark:border-white/15 dark:bg-white/12 dark:text-white/80 dark:hover:bg-white/22 dark:hover:text-white',
            s.clear
          )}
        >
          <X className={s.icon} />
        </button>
      )}
    </div>
  );
}

/**
 * Lightweight CSS glass input for dense repeating form rows (60fps when editing dozens of rows).
 */
export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(
      'flex h-10 w-full rounded-xl border border-slate-900/12 bg-white/75 px-3 py-2 text-sm font-medium text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 focus-visible:border-sky-500/65 focus-visible:bg-white focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:placeholder:text-white/40 dark:focus-visible:border-sky-400/65 dark:focus-visible:bg-white/[0.1]',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[84px] w-full rounded-2xl border border-slate-900/12 bg-white/75 px-3.5 py-2.5 text-sm font-medium text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 focus-visible:border-sky-500/65 focus-visible:bg-white focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:placeholder:text-white/40 dark:focus-visible:border-sky-400/65 dark:focus-visible:bg-white/[0.1]',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';
