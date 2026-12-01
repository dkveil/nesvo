import { Menu } from 'lucide-react';
import { IconButton } from '@/shared/ui/icon-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react';

type MobileNavigationProps = {
  navigationOpen: boolean;
  setNavigationOpen: Dispatch<SetStateAction<boolean>>;
  navigationToggle: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
};

export function MobileNavigation({
  navigationOpen,
  setNavigationOpen,
  navigationToggle,
  children,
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
        {children}
      </DialogContent>
    </Dialog>
  );
}
