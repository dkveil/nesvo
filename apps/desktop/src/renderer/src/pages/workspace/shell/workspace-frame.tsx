import type { CSSProperties, TransitionEvent, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type WorkspaceFrameProps = {
  macWindowed: boolean;
  sidebar: { open: boolean; moving: boolean };
  settleSidebar: (event: TransitionEvent<HTMLDivElement>) => void;
  sidebarOpen: boolean;
  visibleSidebarWidth: number;
  children: ReactNode;
};

export function WorkspaceFrame({
  macWindowed,
  sidebar,
  settleSidebar,
  sidebarOpen,
  visibleSidebarWidth,
  children,
}: WorkspaceFrameProps) {
  return (
    <div
      data-mac-windowed={macWindowed || undefined}
      className={cn(
        'relative flex h-dvh min-h-0 overflow-hidden bg-background',
        sidebar.moving &&
          '[transition-property:--sidebar-extent] duration-slow ease-out',
      )}
      onTransitionEnd={settleSidebar}
      style={
        {
          '--sidebar-extent': sidebarOpen ? `${visibleSidebarWidth}px` : '0px',
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
