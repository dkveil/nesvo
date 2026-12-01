import type { TransitionEvent, ReactNode } from 'react';
import { ShellFrame } from '@/shared/ui/app-shell';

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
    <ShellFrame
      data-mac-windowed={macWindowed || undefined}
      sidebarExtent={sidebarOpen ? visibleSidebarWidth : 0}
      animating={sidebar.moving}
      onTransitionEnd={settleSidebar}
    >
      {children}
    </ShellFrame>
  );
}
