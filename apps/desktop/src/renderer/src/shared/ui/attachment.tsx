import type { ComponentProps, ReactNode } from 'react';
import { Image as ImageIcon, ImageOff, X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { fileExtension } from '@/shared/lib/file-category';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { FileTypeIcon } from '@/shared/ui/file-type-icon';
import { IconButton } from '@/shared/ui/icon-button';
import { Spinner } from '@/shared/ui/spinner';
import { Hint } from '@/shared/ui/tooltip';

type AttachmentProps = Omit<ComponentProps<'span'>, 'children'> & {
  name: string;
  layout: 'tile' | 'inline';
  kind?: 'image' | 'file';
  src?: string | null;
  status?: 'ready' | 'uploading' | 'failed';
  detail?: string;
  size?: 'sm' | 'md';
  icon?: ReactNode;
  label?: string;
  onOpen?: () => void;
  menu?: ReactNode;
  onRemove?: () => void;
};

export const Attachment = ({
  name,
  layout,
  kind = 'image',
  src,
  status = 'ready',
  detail,
  size = 'sm',
  icon,
  label,
  onOpen,
  menu,
  onRemove,
  className,
  ...props
}: AttachmentProps) => {
  const tile = layout === 'tile';
  const failed = status === 'failed';
  const uploading = status === 'uploading';
  const extension = kind === 'file' && fileExtension(name);
  const description = [name, detail].filter(Boolean).join(tile ? ' · ' : ', ');
  const accessibleLabel = tile
    ? [label, description].filter(Boolean).join(' ')
    : (label ?? (kind === 'file' ? 'File' : 'Image')) + ' ' + description;
  const Placeholder = tile ? ImageOff : ImageIcon;
  const iconSize = tile ? (size === 'sm' ? 'size-4' : 'size-6') : 'size-3.5';
  const content = (
    <>
      {uploading && !tile ? (
        <Spinner />
      ) : icon ? (
        <span
          aria-hidden="true"
          className={cn(
            'flex shrink-0 text-muted-foreground [&_svg]:size-full',
            iconSize,
          )}
        >
          {icon}
        </span>
      ) : kind === 'file' ? (
        <FileTypeIcon name={name} className={iconSize} />
      ) : src ? (
        <img
          src={src}
          alt=""
          draggable={false}
          className={cn(
            'object-cover',
            tile
              ? 'size-full transition-opacity duration-base'
              : 'size-3.5 shrink-0 rounded-sm',
            uploading && 'opacity-50',
          )}
        />
      ) : (
        <Placeholder
          aria-hidden="true"
          className={cn('shrink-0 text-muted-foreground', iconSize)}
        />
      )}
      {tile ? (
        extension && (
          <span
            className={cn(
              'max-w-full truncate px-1 font-medium text-muted-foreground uppercase',
              size === 'sm' ? 'text-micro' : 'text-2xs',
              uploading && 'opacity-50',
            )}
          >
            {extension}
          </span>
        )
      ) : (
        <>
          <span
            className={cn(
              'min-w-0 truncate font-medium text-foreground',
              failed && 'text-error-foreground',
            )}
          >
            {name}
          </span>
          {detail && (
            <span className="shrink-0 text-2xs text-muted-foreground">
              {detail}
            </span>
          )}
        </>
      )}
    </>
  );
  const surface = cn(
    tile
      ? 'flex size-full flex-col items-center justify-center gap-0.5 overflow-hidden rounded-control border bg-muted'
      : 'inline-flex h-5 min-w-0 items-center gap-1 rounded-control bg-muted px-1 text-xs leading-4 select-none',
    tile && failed && 'border-error-foreground',
  );
  const trigger = cn(
    surface,
    'focus-ring press duration-fast ease-out',
    tile
      ? 'transition-[border-color,scale] enabled:hover:border-input data-[state=open]:border-input'
      : 'transition-[background-color,scale] enabled:hover:bg-accent data-[state=open]:bg-accent',
  );

  return (
    <span
      data-slot="attachment"
      data-layout={layout}
      data-status={status}
      data-kind={kind}
      className={cn(
        tile
          ? ['relative block shrink-0', size === 'sm' ? 'size-12' : 'size-20']
          : 'inline-flex max-w-60 min-w-0 items-center gap-0.5 align-text-bottom',
        className,
      )}
      {...props}
    >
      {!uploading && menu ? (
        <DropdownMenu>
          <Hint label={tile ? description : undefined}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={'File actions for ' + description}
                className={trigger}
              >
                {content}
              </button>
            </DropdownMenuTrigger>
          </Hint>
          <DropdownMenuContent align={tile ? 'end' : 'start'}>
            {menu}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Hint label={tile ? description : undefined}>
          {!uploading && onOpen ? (
            <button
              type="button"
              aria-label={'Open ' + description}
              aria-haspopup="dialog"
              onClick={onOpen}
              className={trigger}
            >
              {content}
            </button>
          ) : (
            <span role="img" aria-label={accessibleLabel} className={surface}>
              {content}
            </span>
          )}
        </Hint>
      )}
      {tile && uploading && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Spinner className="size-4" label={'Uploading ' + name} />
        </span>
      )}
      {onRemove && (
        <IconButton
          label={'Remove ' + name}
          size={20}
          shape={tile ? 'round' : undefined}
          tooltip={!tile}
          onClick={onRemove}
          onKeyDown={tile ? undefined : event => event.stopPropagation()}
          className={
            tile
              ? 'absolute -top-1.5 -right-1.5 size-4 border bg-card text-foreground [&_svg]:size-3'
              : undefined
          }
        >
          <X />
        </IconButton>
      )}
    </span>
  );
};
