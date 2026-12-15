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

const DIALOG_MOTION =
  '[transition:opacity_.18s_ease-out,transform_.28s_cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:scale-[0.95] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:[transition:opacity_.14s_ease-out,transform_.14s_ease-out] motion-reduce:scale-100!';

export function DialogContent({
  className,
  children,
  hideClose = false,
  closeDisabled = false,
}: DialogContentProps) {
  const { Backdrop, Content, Close } = React.useContext(PartsContext);

  const widthClass = className?.includes('max-w-2xl')
    ? 'w-[min(42rem,calc(100%-2rem))]'
    : className?.includes('max-w-lg')
    ? 'w-[min(32rem,calc(100%-2rem))]'
    : 'w-[min(28rem,calc(100%-2rem))]';

  const childList = React.Children.toArray(children);
  const firstIsHeader =
    React.isValidElement(childList[0]) && childList[0].type === DialogHeader;
  const headerNode = firstIsHeader ? childList[0] : null;
  const bodyNodes = firstIsHeader ? childList.slice(1) : childList;

  return (
    <>
      <Backdrop
        data-glass-skip=""
        className="fixed inset-0 m-0 size-auto border-0 bg-slate-950/35 p-0 backdrop-blur-[2px] transition-opacity duration-200 ease-out data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0 dark:bg-black/55"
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
          'liquid-glass-dialog fixed inset-0 m-auto flex h-fit max-h-[calc(100dvh-2rem)] flex-col gap-4 rounded-[28px] p-5 text-[15px] text-slate-900 outline-none sm:p-6 dark:text-white',
          widthClass,
          DIALOG_MOTION,
          className
        )}
      >
        {!hideClose && (
          <Close
            disabled={closeDisabled}
            aria-label="Close"
            className="liquid-glass-pill absolute right-5 top-5 z-10 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-700 transition-[transform,background-color,color] duration-150 hover:text-slate-950 active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 dark:text-white/85 dark:hover:text-white"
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
