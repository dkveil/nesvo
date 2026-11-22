import { useEffect, useState } from 'react';
import { File, X } from 'lucide-react';
import { Chip } from '@/shared/ui/chip';
import type { ComposerEditorToken } from '@/shared/ui/composer-editor';
import type { AttachmentPlacement } from '@/features/attach-files/use-composer-attachments';

export type FileReference = { id: string; path: string; offset: number };
export type ReferenceDraft = {
  items: FileReference[];
  onChange: (items: FileReference[]) => void;
};
export const referenceLimit = 12;
const storageKey = 'nesvo.draft-file-references';

const isReference = (value: unknown): value is FileReference => {
  if (!value || typeof value !== 'object') return false;
  const { id, path, offset } = value as Partial<FileReference>;
  return (
    typeof id === 'string' &&
    /^[\da-f-]{36}$/i.test(id) &&
    typeof path === 'string' &&
    !!path &&
    path.length <= 4096 &&
    !path.startsWith('/') &&
    !path.includes('\\') &&
    !path.split('/').some(part => part === '.' || part === '..' || !part) &&
    typeof offset === 'number' &&
    Number.isInteger(offset) &&
    offset >= 0 &&
    offset <= 32000
  );
};

const readReferences = (): Record<string, FileReference[]> => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value)
        .slice(-50)
        .flatMap(([key, items]) =>
          Array.isArray(items)
            ? [[key, items.filter(isReference).slice(0, referenceLimit)]]
            : [],
        ),
    );
  } catch {
    return {};
  }
};

export function useFileReferences() {
  const [drafts, setDrafts] = useState(readReferences);
  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(
          Object.fromEntries(
            Object.entries(drafts)
              .filter(([, items]) => items.length)
              .slice(-50),
          ),
        ),
      );
    } catch {
      return;
    }
  }, [drafts]);
  return (key: string): ReferenceDraft => ({
    items: drafts[key] ?? [],
    onChange: items => setDrafts(previous => ({ ...previous, [key]: items })),
  });
}

export const referenceTokens = ({
  items,
  onChange,
}: ReferenceDraft): ComposerEditorToken[] =>
  items.map(item => ({
    id: item.id,
    offset: item.offset,
    content: (
      <Chip
        size="inline"
        icon={<File />}
        title={item.path}
        aria-label={`Remove reference to ${item.path}`}
        onClick={() =>
          onChange(items.filter(reference => reference.id !== item.id))
        }
      >
        <span>{item.path.split('/').at(-1)}</span>
        <X />
      </Chip>
    ),
  }));

export const placeReferences = (
  draft: ReferenceDraft,
  placement: AttachmentPlacement,
) => {
  if (
    !draft.items.some(
      item =>
        placement.removed.includes(item.id) ||
        (Object.hasOwn(placement.offsets, item.id) &&
          placement.offsets[item.id] !== item.offset),
    )
  )
    return;
  draft.onChange(
    draft.items
      .filter(item => !placement.removed.includes(item.id))
      .map(item => ({
        ...item,
        offset: placement.offsets[item.id] ?? item.offset,
      })),
  );
};

export const removeTextPlacement = (
  tokens: readonly { id: string; offset: number | null }[],
  start: number,
  end: number,
): AttachmentPlacement => ({
  offsets: Object.fromEntries(
    tokens.flatMap(({ id, offset }) =>
      offset == null
        ? []
        : [
            [
              id,
              offset < start ? offset : Math.max(start, offset - (end - start)),
            ],
          ],
    ),
  ),
  removed: [],
});

export const expandReferences = (
  text: string,
  items: FileReference[],
  leading: number,
  format: 'message' | 'title' = 'message',
) => {
  const references = items
    .map(item => ({
      offset: Math.max(0, Math.min(text.length, item.offset - leading)),
      path: item.path,
    }))
    .sort((a, b) => a.offset - b.offset);
  let result = '';
  let position = 0;
  const placements = references.map(({ offset, path }) => {
    result += text.slice(position, offset);
    const start = result.length;
    if (result && !/\s$/.test(result)) result += ' ';
    result += `@${format === 'message' && path.includes(' ') ? JSON.stringify(path) : path}`;
    if (offset < text.length && !/\s/.test(text.charAt(offset))) result += ' ';
    position = offset;
    return { offset, length: result.length - start };
  });
  result += text.slice(position);
  const trim = result.length - result.trimStart().length;
  const rendered = result.trim();
  return {
    text: rendered,
    offset: (offset: number) =>
      Math.min(
        rendered.length,
        Math.max(
          0,
          offset -
            trim +
            placements
              .filter(placement => placement.offset <= offset)
              .reduce((length, placement) => length + placement.length, 0),
        ),
      ),
  };
};
