import * as React from 'react';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/react/alert-dialog';
import {
  Dialog as UiDialog,
  DialogBackdrop,
  DialogClose as UiDialogClose,
  DialogContent as UiDialogContent,
  DialogDescription as UiDialogDescription,
  DialogTitle as UiDialogTitle,
} from '@ui-sdk/react/dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const DIALOG_PARTS = {
  Backdrop: DialogBackdrop,
  Content: UiDialogContent,
  Title: UiDialogTitle,
  Description: UiDialogDescription,
  Close: UiDialogClose,
};

const ALERT_PARTS: typeof DIALOG_PARTS = {
  Backdrop: AlertDialogBackdrop,
  Content: AlertDialogContent,
  Title: AlertDialogTitle,
  Description: AlertDialogDescription,
  Close: AlertDialogClose,
};

const PartsContext = React.createContext(DIALOG_PARTS);

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dismissible?: boolean;
  alert?: boolean;
  children: React.ReactNode;
}

export function Dialog({
  open,
  onOpenChange,
  dismissible = true,
  alert = false,
  children,
}: DialogProps) {
  if (alert) {
    return (
      <AlertDialog
        open={open}
        dismissible={dismissible}
        onOpenChange={(next) => onOpenChange(next)}
      >
        <PartsContext.Provider value={ALERT_PARTS}>
          {children}
        </PartsContext.Provider>
      </AlertDialog>
    );
  }
  return (
    <UiDialog
      open={open}
      dismissible={dismissible}
      onOpenChange={(next) => onOpenChange(next)}
    >
      <PartsContext.Provider value={DIALOG_PARTS}>
        {children}
      </PartsContext.Provider>
    </UiDialog>
  );
}

export function DialogHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex shrink-0 flex-col space-y-1.5 text-left pr-11',
        className
      )}
      {...props}
    />
  );
}

export interface DialogContentProps {
  children: React.ReactNode;
  className?: string;
  hideClose?: boolean;
  closeDisabled?: boolean;
}

// iPhone / iOS-style motion:
// - Tailwind v4 compiles `translate-*` and `scale-*` to standalone CSS `translate` & `scale` properties (not `transform`).
// - Explicitly declare resting `translate-y-0 scale-100 opacity-100` and transition `translate`, `scale`, `opacity` with matching exit durations.
const DIALOG_MOTION = [
  'translate-y-0 scale-100 opacity-100 will-change-[translate,scale,opacity]',
  '[transition:translate_.38s_cubic-bezier(0.32,0.72,0,1),scale_.38s_cubic-bezier(0.32,0.72,0,1),opacity_.38s_cubic-bezier(0.32,0.72,0,1)]',
  'sm:[transition:translate_.34s_cubic-bezier(0.34,1.22,0.64,1),scale_.34s_cubic-bezier(0.34,1.22,0.64,1),opacity_.34s_cubic-bezier(0.32,0.72,0,1)]',
  'data-[starting-style]:translate-y-full data-[starting-style]:opacity-0',
  'sm:data-[starting-style]:translate-y-2.5 sm:data-[starting-style]:scale-[0.94] sm:data-[starting-style]:opacity-0',
  'data-[ending-style]:translate-y-full data-[ending-style]:opacity-0',
  'sm:data-[ending-style]:translate-y-1.5 sm:data-[ending-style]:scale-[0.95] sm:data-[ending-style]:opacity-0',
  'data-[ending-style]:[transition:translate_.24s_cubic-bezier(0.32,0.72,0,1),scale_.24s_cubic-bezier(0.32,0.72,0,1),opacity_.24s_cubic-bezier(0.32,0.72,0,1)]',
  'sm:data-[ending-style]:[transition:translate_.2s_cubic-bezier(0.32,0.72,0,1),scale_.2s_cubic-bezier(0.32,0.72,0,1),opacity_.2s_cubic-bezier(0.32,0.72,0,1)]',
  'motion-reduce:translate-y-0! motion-reduce:scale-100! motion-reduce:transition-opacity!',
].join(' ');

export function DialogContent({
  className,
  children,
  hideClose = false,
  closeDisabled = false,
}: DialogContentProps) {
  const { Backdrop, Content, Close } = React.useContext(PartsContext);

  const widthClass = className?.includes('max-w-2xl')
    ? 'w-full sm:w-[min(42rem,calc(100%-2rem))]'
    : className?.includes('max-w-lg')
    ? 'w-full sm:w-[min(32rem,calc(100%-2rem))]'
    : 'w-full sm:w-[min(28rem,calc(100%-2rem))]';

  const childList = React.Children.toArray(children);
  const firstIsHeader =
    React.isValidElement(childList[0]) && childList[0].type === DialogHeader;
  const headerNode = firstIsHeader ? childList[0] : null;
  const bodyNodes = firstIsHeader ? childList.slice(1) : childList;

  return (
    <>
      <Backdrop
        data-glass-skip=""
        className="fixed inset-0 m-0 size-auto border-0 bg-slate-950/38 p-0 backdrop-blur-[3px] will-change-[opacity] [transition:opacity_.28s_cubic-bezier(0.32,0.72,0,1)] data-[ending-style]:opacity-0 data-[ending-style]:[transition:opacity_.24s_cubic-bezier(0.32,0.72,0,1)] sm:data-[ending-style]:[transition:opacity_.2s_cubic-bezier(0.32,0.72,0,1)] data-[starting-style]:opacity-0 dark:bg-black/58"
      />
      <Content
        data-glass-skip=""
        onKeyDown={(event) => {
          if (event.metaKey && event.key === '.') {
            event.preventDefault();
            event.currentTarget.dispatchEvent(
              new KeyboardEvent('keydown', {
                key: 'Escape',
                code: 'Escape',
                bubbles: true,
                cancelable: true,
              })
            );
          }
        }}
        className={cn(
          'liquid-glass-dialog fixed inset-x-0 bottom-0 top-auto m-0 flex h-fit max-h-[calc(100dvh-1.5rem)] flex-col gap-4 rounded-t-[28px] rounded-b-none px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[15px] text-slate-900 outline-none sm:inset-0 sm:m-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-[28px] sm:p-6 dark:text-white',
          widthClass,
          DIALOG_MOTION,
          className
        )}
      >
        {/* Subtle iOS sheet grabber handle on mobile */}
        <div
          aria-hidden="true"
          className="mx-auto -mb-1 h-1 w-10 shrink-0 rounded-full bg-slate-900/18 sm:hidden dark:bg-white/25"
        />
        {!hideClose && (
          <Close
            disabled={closeDisabled}
            aria-label="Close"
            className="liquid-glass-pill absolute right-4 top-4 z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-slate-700 transition-[transform,background-color,color] duration-150 hover:text-slate-950 active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 sm:right-5 sm:top-5 dark:text-white/85 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </Close>
        )}
        {headerNode}
        <div className="min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-0.5 pr-1.5">
          {bodyNodes}
        </div>
      </Content>
    </>
  );
}

export function DialogTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  const { Title } = React.useContext(PartsContext);
  return (
    <Title
      className={cn(
        'text-xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white',
        className
      )}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  const { Description } = React.useContext(PartsContext);
  return (
    <Description
      className={cn(
        'text-sm leading-relaxed text-slate-600 dark:text-white/75',
        className
      )}
      {...props}
    />
  );
}
