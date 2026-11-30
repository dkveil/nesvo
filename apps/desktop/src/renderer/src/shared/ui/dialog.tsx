import * as React from 'react';
import { cn } from '@/shared/lib/cn';
import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { Button } from '@/shared/ui/button';
import { IconButton } from '@/shared/ui/icon-button';
import {
  centeredDialog,
  dialogBackdrop,
  dialogDescriptionStyle,
  dialogFrame,
  dialogHeight,
  dialogScroll,
  dialogTitleStyle,
  dialogWidths,
} from './dialog-styles';

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(dialogBackdrop, className)}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  placement = 'center',
  surface = 'card',
  size = 'md',
  scroll = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean;
  placement?: 'center' | 'top' | 'fullscreen' | 'left';
  size?: keyof typeof dialogWidths;
  scroll?: boolean | 'body';
  surface?: 'card' | 'panel';
}) {
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-placement={placement}
        data-surface={surface}
        data-size={size}
        className={cn(
          dialogFrame,
          (placement === 'center' || placement === 'top') && centeredDialog,
          (placement === 'center' || placement === 'top') && dialogWidths[size],
          placement === 'top' &&
            'top-[12vh] translate-y-0 gap-0 overflow-hidden p-0',
          placement === 'fullscreen' &&
            'inset-3 flex flex-col overflow-hidden rounded-overlay border data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          placement === 'left' &&
            'inset-y-0 left-0 flex w-72 max-w-[calc(100%-2rem)] flex-col border-r data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left',
          surface === 'panel' &&
            'border-info-panel-border bg-info-panel text-card-foreground',
          scroll && dialogHeight,
          scroll === true && dialogScroll,
          scroll === 'body' && 'overflow-hidden',
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close asChild>
            <IconButton
              data-slot="dialog-close"
              label="Close"
              tooltip={false}
              className="absolute top-3 right-3"
            >
              <XIcon />
            </IconButton>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex min-w-0 flex-col gap-1 pr-8 text-left', className)}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <DialogCancel>Close</DialogCancel>
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogCancel({
  children = 'Cancel',
  type = 'button',
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'variant' | 'size'>) {
  return (
    <Button
      data-slot="dialog-cancel"
      type={type}
      variant="ghost"
      size="lg"
      {...props}
    >
      {children}
    </Button>
  );
}

function DialogTitle({
  className,
  size = 'md',
  visuallyHidden = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title> & {
  size?: 'sm' | 'md';
  visuallyHidden?: boolean;
}) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        dialogTitleStyle,
        size === 'sm' && 'text-sm leading-5',
        visuallyHidden && 'sr-only',
        className,
      )}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  visuallyHidden = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description> & {
  visuallyHidden?: boolean;
}) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        dialogDescriptionStyle,
        visuallyHidden && 'sr-only',
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogCancel,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
};
