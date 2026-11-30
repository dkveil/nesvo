import { Menu } from 'lucide-react';
import { UpdateRailItem } from '@/features/desktop-updates/update-rail-item';
import { IconButton } from '@/shared/ui/icon-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { SessionSidebar } from '@/widgets/session-sidebar';
import type {
  Dispatch,
  SetStateAction,
  RefObject,
  ComponentProps,
} from 'react';

type MobileNavigationProps = {
  navigationOpen: boolean;
  setNavigationOpen: Dispatch<SetStateAction<boolean>>;
  navigationToggle: RefObject<HTMLButtonElement | null>;
  sidebarProps: ComponentProps<typeof SessionSidebar> & {
    automations: boolean;
    automationsAvailable: boolean;
  };
};

export function MobileNavigation({
  navigationOpen,
  setNavigationOpen,
  navigationToggle,
  sidebarProps,
}: MobileNavigationProps) {
  return (
    <Dialog open={navigationOpen} onOpenChange={setNavigationOpen}>
      <DialogTrigger asChild>
        <IconButton
          ref={navigationToggle}
          size={32}
          className="md:hidden"
          label="Open sessions"
        >
          <Menu />
        </IconButton>
      </DialogTrigger>
      <DialogContent placement="fullscreen">
        <DialogTitle visuallyHidden>Navigation</DialogTitle>
        <DialogDescription visuallyHidden>
          Sessions and inbox.
        </DialogDescription>
        <SessionSidebar {...sidebarProps} footerStart={<UpdateRailItem />} />
      </DialogContent>
    </Dialog>
  );
}
