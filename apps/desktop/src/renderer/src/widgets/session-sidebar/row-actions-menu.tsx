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

export type RowAction =
  | {
      label: string;
      icon: ReactNode;
      onSelect: () => void;
      disabled?: boolean;
      destructive?: boolean;
    }
  | 'separator';

type Props = {
  label: string;
  actions: RowAction[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  headerSize?: 24 | 32;
  triggerRef?: Ref<HTMLButtonElement>;
};

export function RowActionsMenu({
  label,
  actions,
  open,
  onOpenChange,
  headerSize,
  triggerRef,
}: Props) {
  const header = headerSize !== undefined;
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange} modal={false}>
      <DropdownMenuTrigger asChild>
        <IconButton
          ref={triggerRef}
          label={label}
          size={headerSize ?? 20}
          tone={header ? undefined : 'sidebar'}
          tooltipSide="bottom"
        >
          <MoreHorizontal />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={header ? 'end' : 'start'}
        className="min-w-44"
        onCloseAutoFocus={header ? undefined : event => event.preventDefault()}
      >
        <RowActionItems actions={actions} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function RowActionItems({
  actions,
  context = false,
}: {
  actions: RowAction[];
  context?: boolean;
}) {
  const Item = context ? ContextMenuItem : DropdownMenuItem;
  const Separator = context ? ContextMenuSeparator : DropdownMenuSeparator;
  return (
    <>
      {actions.map((action, index) =>
        action === 'separator' ? (
          <Separator key={`separator-${index}`} />
        ) : (
          <Item
            key={action.label}
            variant={action.destructive ? 'destructive' : 'default'}
            disabled={action.disabled}
            onSelect={action.onSelect}
          >
            {action.icon}
            {action.label}
          </Item>
        ),
      )}
    </>
  );
}

export function RowContextMenu({
  actions,
  children,
}: {
  actions?: RowAction[];
  children: ReactElement;
}) {
  if (!actions?.length) return children;
  return (
    <ContextMenu modal={false}>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="min-w-44">
        <RowActionItems actions={actions} context />
      </ContextMenuContent>
    </ContextMenu>
  );
}
