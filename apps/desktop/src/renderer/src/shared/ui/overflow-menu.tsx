import type { ReactElement, ReactNode, Ref } from 'react';
import { MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/shared/ui/context-menu';
import { IconButton } from '@/shared/ui/icon-button';

export type MenuAction =
  | {
      label: string;
      icon: ReactNode;
      onSelect: () => void;
      disabled?: boolean;
      destructive?: boolean;
    }
  | 'separator';

type OverflowMenuProps = {
  label: string;
  actions: MenuAction[];
  trigger?: ReactElement;
  triggerRef?: Ref<HTMLButtonElement>;
};

export function OverflowMenu({
  label,
  actions,
  trigger,
  triggerRef,
}: OverflowMenuProps) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        {trigger ?? (
          <IconButton
            ref={triggerRef}
            label={label}
            size={20}
            tone="sidebar"
            tooltipSide="bottom"
          >
            <MoreHorizontal />
          </IconButton>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        aria-label={label}
        align={trigger ? 'end' : 'start'}
        className="min-w-44"
        onCloseAutoFocus={trigger ? undefined : event => event.preventDefault()}
      >
        {actions.map((action, index) =>
          action === 'separator' ? (
            <DropdownMenuSeparator key={`separator-${index}`} />
          ) : (
            <DropdownMenuItem
              key={action.label}
              variant={action.destructive ? 'destructive' : 'default'}
              disabled={action.disabled}
              onSelect={action.onSelect}
            >
              {action.icon}
              {action.label}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ActionContextMenu({
  actions,
  children,
}: {
  actions?: MenuAction[];
  children: ReactElement;
}) {
  if (!actions?.length) return children;
  return (
    <ContextMenu modal={false}>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="min-w-44">
        {actions.map((action, index) =>
          action === 'separator' ? (
            <ContextMenuSeparator key={`separator-${index}`} />
          ) : (
            <ContextMenuItem
              key={action.label}
              destructive={action.destructive}
              disabled={action.disabled}
              onSelect={action.onSelect}
            >
              {action.icon}
              {action.label}
            </ContextMenuItem>
          ),
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
