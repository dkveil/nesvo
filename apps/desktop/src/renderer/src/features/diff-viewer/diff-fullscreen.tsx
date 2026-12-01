import { Panel, PanelStrip } from '@/shared/ui/panel';
import type { ReactNode } from 'react';
import { Minimize2 } from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/ui/dialog';
import { IconButton } from '@/shared/ui/icon-button';
import { WrapToggle } from './diff-view-toggles';

type DiffFullscreenProps = {
  path: string | null;
  meta?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

export function DiffFullscreen({
  path,
  meta,
  onClose,
  children,
}: DiffFullscreenProps) {
  return (
    <Dialog open={!!path} onOpenChange={open => !open && onClose()}>
      <DialogContent
        placement="fullscreen"
        showCloseButton={false}
        onEscapeKeyDown={event => {
          if (
            event.target instanceof Element &&
            event.target.closest('[data-diff-comment]')
          )
            event.preventDefault();
        }}
      >
        <PanelStrip
          as="header"
          className="flex h-10 items-center gap-2 py-0 pr-1.5 pl-4"
        >
          <DialogTitle size="sm">{path}</DialogTitle>
          {meta}
          <DialogDescription visuallyHidden>
            Fullscreen diff. Press Escape to return.
          </DialogDescription>
          <span className="ml-auto flex shrink-0 items-center gap-0.5">
            <WrapToggle />
            <DialogClose asChild>
              <IconButton label="Exit fullscreen" shortcut="Esc">
                <Minimize2 />
              </IconButton>
            </DialogClose>
          </span>
        </PanelStrip>
        <Panel asChild surface="code" className="flex-1 overflow-auto">
          <div>{children}</div>
        </Panel>
      </DialogContent>
    </Dialog>
  );
}
