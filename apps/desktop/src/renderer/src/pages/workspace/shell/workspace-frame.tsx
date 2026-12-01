import type { CSSProperties, TransitionEvent, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Panel } from '@/shared/ui/panel';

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
    <Panel asChild>
      <div
        data-mac-windowed={macWindowed || undefined}
        className={cn(
          'relative flex h-screen flex-row overflow-hidden',
          sidebar.moving &&
            '[transition-property:--sidebar-extent] duration-slow ease-out',
        )}
        onTransitionEnd={settleSidebar}
        style={
          {
            '--sidebar-extent': sidebarOpen
              ? `${visibleSidebarWidth}px`
              : '0px',
          } as CSSProperties
        }
      >
        {children}
      </div>
    </Panel>
  );
}
