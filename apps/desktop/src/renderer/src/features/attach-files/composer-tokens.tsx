import type { ComposerEditorToken } from '@/shared/ui/composer-editor';
import { RemovableAttachment } from './inline-attachment';
import type { ComposerAttachment } from './use-composer-attachments';

export const composerTokens = (
  items: readonly ComposerAttachment[],
  onRemove: (id: string) => void,
): ComposerEditorToken[] =>
  items.flatMap(item =>
    item.offset == null
      ? []
      : [
          {
            id: item.localId,
            offset: item.offset,
            content: (
              <RemovableAttachment
                item={item}
                onRemove={
                  item.kind === 'image'
                    ? undefined
                    : () => onRemove(item.localId)
                }
              />
            ),
          },
        ],
  );
