import {
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { File } from 'lucide-react';
import type { DesktopApi, WorkspaceSearch } from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Listbox } from '@/shared/ui/listbox';
import { listboxOptionId } from '@/shared/ui/listbox-option-id';
import { Popover, PopoverAnchor, PopoverContent } from '@/shared/ui/popover';
import { StatusMessage } from '@/shared/ui/status-message';

type Scope = { sessionId: string } | { directory: string };
type Mention = { start: number; end: number; query: string; draft: string };

export function useFileMentionPicker({
  scope,
  hostId,
  api,
  enabled,
  value,
  onPick,
}: {
  scope: Scope;
  hostId: string;
  api: DesktopApi['searchWorkspaceFiles'];
  enabled: boolean;
  value: string;
  onPick: (path: string, start: number, end: number) => void;
}) {
  const id = useId();
  const scopeKey = JSON.stringify(scope);
  const [input, setInput] = useState<
    (Mention & { scopeKey: string; hostId: string }) | null
  >(null);
  const [state, setState] = useState<{
    input: Mention;
    results?: WorkspaceSearch;
    error?: string;
  }>();
  const [activePath, setActivePath] = useState('');
  const mention =
    enabled &&
    input?.scopeKey === scopeKey &&
    input.hostId === hostId &&
    input.draft === value
      ? input
      : null;
  const current = state?.input === mention ? state : undefined;
  const files = current?.results?.matches ?? [];
  const active = files.find(item => item.path === activePath) ?? files[0];
  const close = () => setInput(null);
  const choose = (path: string) => {
    if (!mention || !files.some(file => file.path === path)) return;
    close();
    onPick(path, mention.start, mention.end);
  };

  useEffect(() => {
    if (!mention) return;
    let live = true;
    const selectedScope = JSON.parse(scopeKey) as Scope;
    const timer = window.setTimeout(() => {
      api(
        { ...selectedScope, path: '', query: mention.query, fuzzy: true },
        hostId,
      ).then(
        results => {
          if (live) setState({ input: mention, results });
        },
        error => {
          if (live) setState({ input: mention, error: errorDetail(error) });
        },
      );
    }, 120);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [api, hostId, mention, scopeKey]);

  return {
    onEdit: (draft: string, caret: number) => {
      const match = /(?:^|\s)@([^\s@]{0,100})$/.exec(draft.slice(0, caret));
      const query = match?.[1];
      setActivePath('');
      setInput(
        query === undefined
          ? null
          : {
              start: caret - query.length - 1,
              end: caret,
              query,
              draft,
              scopeKey,
              hostId,
            },
      );
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (!mention || event.defaultPrevented || event.nativeEvent.isComposing)
        return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const index = files.findIndex(item => item.path === active?.path);
        const next =
          files[
            (index + (event.key === 'ArrowDown' ? 1 : -1) + files.length) %
              files.length
          ];
        if (next) setActivePath(next.path);
      } else if (
        (event.key === 'Enter' || (event.key === 'Tab' && active)) &&
        !event.shiftKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey
      ) {
        event.preventDefault();
        if (active) choose(active.path);
      }
    },
    inputAria: mention
      ? {
          'aria-controls': id,
          'aria-activedescendant': active
            ? listboxOptionId(id, active.path)
            : undefined,
          'aria-autocomplete': 'list' as const,
          'aria-expanded': true,
          'data-file-mention-input': true,
        }
      : {},
    wrap: (node: ReactNode) => (
      <Popover
        open={!!mention}
        onOpenChange={open => {
          if (!open) close();
        }}
      >
        <PopoverAnchor asChild>{node}</PopoverAnchor>
        <PopoverContent
          side="top"
          align="start"
          surface="solid"
          size="lg"
          padding="none"
          onOpenAutoFocus={event => event.preventDefault()}
          onCloseAutoFocus={event => event.preventDefault()}
          onInteractOutside={event => {
            if (
              event.target instanceof Element &&
              event.target.closest('[data-file-mention-input]')
            )
              event.preventDefault();
          }}
        >
          {!current ? (
            <StatusMessage tone="loading" className="px-3 py-2">
              Finding files…
            </StatusMessage>
          ) : current.error ? (
            <StatusMessage tone="error" className="px-3 py-2">
              {current.error}
            </StatusMessage>
          ) : (
            <Listbox
              id={id}
              label="Workspace files"
              className="max-h-60"
              active={active?.path ?? null}
              onActiveChange={path => setActivePath(path ?? '')}
              onSelect={choose}
              emptyText={
                current.results?.truncated
                  ? 'No files found within the search limit'
                  : 'No matching files'
              }
              options={files.map(file => ({
                value: file.path,
                label: file.name,
                icon: <File />,
                description: file.path === file.name ? undefined : file.path,
              }))}
            />
          )}
        </PopoverContent>
      </Popover>
    ),
  };
}
