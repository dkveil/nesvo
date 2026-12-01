import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { DialogContent } from './dialog';
import { NavList } from './nav-list';

type SettingsWindowContentProps = Omit<
  ComponentProps<typeof DialogContent>,
  'placement' | 'showCloseButton' | 'surface' | 'size' | 'scroll'
>;

export function SettingsWindowContent({
  className,
  children,
  ...props
}: SettingsWindowContentProps) {
  return (
    <DialogContent
      showCloseButton={false}
      placement="fullscreen"
      className={cn(
        'pointer-events-none! inset-0 flex-row border-0 bg-transparent shadow-none',
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-1 items-center justify-center p-4">
        <div
          data-slot="settings-window"
          className="pointer-events-auto flex h-full max-h-[54rem] w-full max-w-6xl overflow-hidden rounded-overlay border bg-card shadow-(--dialog-shadow)"
        >
          {children}
        </div>
      </div>
    </DialogContent>
  );
}

type SettingsWindowNavProps = {
  label: string;
  search?: ReactNode;
  children: ReactNode;
};

export function SettingsWindowNav({
  label,
  search,
  children,
}: SettingsWindowNavProps) {
  return (
    <div
      data-slot="settings-window-nav"
      className="flex w-44 shrink-0 flex-col border-r p-2 md:w-52"
    >
      {search}
      <NavList
        label={label}
        className="min-h-0 flex-1 overflow-y-auto py-1 [scrollbar-gutter:stable]"
      >
        {children}
      </NavList>
    </div>
  );
}

type SettingsWindowBodyProps = Omit<ComponentProps<'div'>, 'aria-label'> & {
  label: string;
  wide?: boolean;
};

export function SettingsWindowBody({
  label,
  wide = false,
  className,
  children,
  ...props
}: SettingsWindowBodyProps) {
  return (
    <div
      data-slot="settings-window-body"
      className={cn(
        'min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]',
        className,
      )}
      {...props}
    >
      <section
        aria-label={label}
        className={cn(
          'mx-auto w-full px-6 py-7',
          wide ? 'max-w-6xl' : 'max-w-[44rem]',
        )}
      >
        {children}
      </section>
    </div>
  );
}
