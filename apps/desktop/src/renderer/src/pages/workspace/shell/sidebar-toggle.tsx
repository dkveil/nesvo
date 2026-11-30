import { PanelLeft } from 'lucide-react';
import { shortcutKeys } from '@/shared/lib/keyboard-shortcuts';
import { IconButton } from '@/shared/ui/icon-button';
import { cn } from '@/shared/lib/cn';
import type { RefObject } from 'react';

type CreateSidebarToggleInput = {
  sidebarToggle: RefObject<HTMLButtonElement | null>;
  macWindowed: boolean;
  sidebarOpen: boolean;
  toggleSidebar: (open: boolean) => void;
};

export function createSidebarToggle({
  sidebarToggle,
  macWindowed,
  sidebarOpen,
  toggleSidebar,
}: CreateSidebarToggleInput) {
  const sidebarToggleButton = (
    <IconButton
      ref={sidebarToggle}
      size={macWindowed && sidebarOpen ? 28 : 32}
      className={cn(
        'no-drag-region',
        macWindowed && !sidebarOpen && 'hidden md:inline-flex',
      )}
      label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
      shortcut={shortcutKeys('toggleSidebar')}
      aria-pressed={sidebarOpen}
      tone="sidebar"
      tooltipSide={macWindowed && sidebarOpen ? 'bottom' : 'right'}
      onClick={() => toggleSidebar(!sidebarOpen)}
    >
      <PanelLeft />
    </IconButton>
  );
  return { sidebarToggleButton };
}
