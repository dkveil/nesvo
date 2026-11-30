export const dialogBackdrop =
  'fixed inset-0 z-50 bg-(--overlay) backdrop-blur-[2px] duration-base data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0';

export const dialogFrame =
  'fixed z-50 bg-card shadow-(--dialog-shadow) duration-slow ease-out outline-none data-[state=closed]:animate-out data-[state=open]:animate-in';

export const centeredDialog =
  'grid left-1/2 top-1/2 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-overlay border p-6 data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-[0.97] data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.97]';

export const dialogHeight = 'max-h-[calc(100dvh-2rem)]';

export const dialogScroll = 'overflow-y-auto overscroll-contain';

export const dialogWidths = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-xl',
  xl: 'max-w-[44rem]',
} as const;

export const dialogTitleStyle =
  'min-w-0 break-words text-base leading-6 font-semibold';

export const dialogDescriptionStyle =
  'text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]';
