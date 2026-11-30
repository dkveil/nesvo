import type { ComponentProps } from 'react';
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import { cn } from '@/shared/lib/cn';
import { DialogCancel } from './dialog';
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

export const AlertDialog = AlertDialogPrimitive.Root;

export function AlertDialogContent(
  props: ComponentProps<typeof AlertDialogPrimitive.Content>,
) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className={dialogBackdrop}
      />
      <AlertDialogPrimitive.Content
        data-slot="confirm-dialog"
        data-placement="center"
        data-surface="card"
        data-size="sm"
        className={cn(
          dialogFrame,
          centeredDialog,
          dialogWidths.sm,
          dialogHeight,
          dialogScroll,
        )}
        {...props}
      />
    </AlertDialogPrimitive.Portal>
  );
}

export function AlertDialogTitle(
  props: ComponentProps<typeof AlertDialogPrimitive.Title>,
) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="dialog-title"
      className={dialogTitleStyle}
      {...props}
    />
  );
}

export function AlertDialogDescription(
  props: ComponentProps<typeof AlertDialogPrimitive.Description>,
) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="dialog-description"
      className={dialogDescriptionStyle}
      {...props}
    />
  );
}

export function AlertDialogCancel(props: ComponentProps<typeof DialogCancel>) {
  return (
    <AlertDialogPrimitive.Cancel asChild>
      <DialogCancel {...props} />
    </AlertDialogPrimitive.Cancel>
  );
}
