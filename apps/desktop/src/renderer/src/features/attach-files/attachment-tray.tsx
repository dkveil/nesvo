import { useState } from 'react';
import { attachmentKind, type MessageAttachment } from '@nesvo/contracts';
import { Attachment } from '@/shared/ui/attachment';
import { useAttachmentFileActions } from './use-attachment-file-actions';
import { useAttachmentPreview } from './use-attachment-preview';
import { ImageLightbox } from './image-lightbox';
import {
  formatBytes,
  type ComposerAttachment,
} from './use-composer-attachments';
import { List, ListItem } from '@/shared/ui/list';

type OpenImage = { name: string; src: string; detail: string };

type PreviewChipProps = {
  name: string;
  size: number;
  kind: ComposerAttachment['kind'];
  attachment: MessageAttachment | null;
  localUrl: string | null;
  status: ComposerAttachment['status'];
  error?: string;
  chipSize: 'sm' | 'md';
  onOpen: (image: OpenImage) => void;
  onRemove?: () => void;
};

function FileChip({
  name,
  size,
  attachment,
  status,
  error,
  chipSize,
  onRemove,
}: Omit<PreviewChipProps, 'kind' | 'localUrl' | 'onOpen'>) {
  const actions = useAttachmentFileActions(onRemove ? null : attachment);
  return (
    <ListItem>
      <Attachment
        layout="tile"
        name={name}
        kind="file"
        status={status}
        detail={error || formatBytes(size)}
        size={chipSize}
        menu={actions.menu}
        onRemove={onRemove}
      />
      {actions.dialog}
    </ListItem>
  );
}

function PreviewChip(props: PreviewChipProps) {
  return props.kind === 'image' ? (
    <ImageChip {...props} />
  ) : (
    <FileChip {...props} />
  );
}

function ImageChip({
  name,
  size,
  attachment,
  localUrl,
  status,
  error,
  chipSize,
  onOpen,
  onRemove,
}: PreviewChipProps) {
  const preview = useAttachmentPreview(attachment, localUrl);
  const detail =
    error ||
    (preview.failed
      ? 'Preview unavailable on this computer'
      : formatBytes(size));
  return (
    <ListItem>
      <Attachment
        layout="tile"
        name={name}
        src={preview.src}
        status={status === 'ready' && preview.failed ? 'failed' : status}
        detail={detail}
        size={chipSize}
        onOpen={
          preview.src
            ? () => onOpen({ name, src: preview.src!, detail })
            : undefined
        }
        onRemove={onRemove}
      />
    </ListItem>
  );
}

const messageWidth = { maxWidth: '85%' };

type AttachmentTrayProps = {
  items: ComposerAttachment[];
  onRemove: (localId: string) => void;
};

export function AttachmentTray({ items, onRemove }: AttachmentTrayProps) {
  const [open, setOpen] = useState<OpenImage | null>(null);
  if (!items.length) return null;
  return (
    <>
      <List
        aria-label="Attached files"
        className="mb-2 flex flex-wrap gap-2 pt-1.5 pr-1.5"
      >
        {items.map(item => (
          <PreviewChip
            key={item.localId}
            name={item.name}
            size={item.size}
            kind={item.kind}
            attachment={item.attachment}
            localUrl={item.previewUrl}
            status={item.status}
            error={item.error}
            chipSize="sm"
            onOpen={setOpen}
            onRemove={() => onRemove(item.localId)}
          />
        ))}
      </List>
      <ImageLightbox image={open} onClose={() => setOpen(null)} />
    </>
  );
}

type MessageAttachmentsProps = {
  attachments: readonly MessageAttachment[];
};

export function MessageAttachments({ attachments }: MessageAttachmentsProps) {
  const [open, setOpen] = useState<OpenImage | null>(null);
  return (
    <>
      <List
        aria-label={`${attachments.length} attached ${attachments.length === 1 ? 'file' : 'files'}`}
        className="flex flex-wrap justify-end gap-2"
        style={messageWidth}
      >
        {attachments.map(attachment => (
          <PreviewChip
            key={attachment.id}
            name={attachment.name}
            size={attachment.size}
            kind={attachmentKind(attachment.mediaType)}
            attachment={attachment}
            localUrl={null}
            status="ready"
            chipSize="md"
            onOpen={setOpen}
          />
        ))}
      </List>
      <ImageLightbox image={open} onClose={() => setOpen(null)} />
    </>
  );
}
