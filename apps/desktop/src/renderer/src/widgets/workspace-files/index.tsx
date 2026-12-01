import {
  Component,
  Fragment,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  CodeView,
  type CodeViewItem,
  type CodeViewReactOptions,
} from '@pierre/diffs/react';
import type {
  DesktopApi,
  Session,
  WorkspaceDirectory,
  WorkspaceEntry,
  WorkspaceFile,
  WorkspaceSearch,
} from '@nesvo/contracts';
import {
  ChevronsDownUp,
  FileText,
  FolderOpen,
  RefreshCw,
  WrapText,
} from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { CodeBlock } from '@/shared/ui/code-block';
import { EmptyState } from '@/shared/ui/empty-state';
import { ListRow } from '@/shared/ui/list-row';
import { PanelStrip, PanelAction, Toolbar } from '@/shared/ui/panel';
import { SidePanel, SidePanelHeader } from '@/shared/ui/side-panel';
import { StatusMessage } from '@/shared/ui/status-message';
import { TabPanel, Tabs, TabsRoot } from '@/shared/ui/tabs';
import { SearchField } from '@/shared/ui/search-field';
import { FileGlyph } from './file-glyph';
import { List, ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';
import { Separator } from '@/shared/ui/separator';

type Props = {
  initialFile?: { path: string; line?: number };
  session: Session;
  api: Pick<
    DesktopApi,
    'listWorkspaceDirectory' | 'searchWorkspaceFiles' | 'readWorkspaceFile'
  >;
  savedVersion?: number;
  onSavedDiff: () => void;
  onClose: () => void;
};

type DirectoryState = {
  data?: WorkspaceDirectory;
  error?: string;
  loading: boolean;
};

const MAX_TREE_LEVEL = 12;
const treeWidth = { width: '34%' };

const fileName = (path: string) => path.split('/').at(-1) ?? path;

function TreeNote({ children }: { children: ReactNode }) {
  return (
    <ListItem className="px-2 py-1">
      <Text size="2xs" tone="muted">
        {children}
      </Text>
    </ListItem>
  );
}

function Directory({
  path,
  sessionId,
  api,
  selectedPath,
  onSelect,
  level = 0,
}: {
  path: string;
  sessionId: string;
  api: Props['api'];
  selectedPath: string;
  onSelect: (path: string) => void;
  level?: number;
}) {
  const [state, setState] = useState<DirectoryState>({ loading: true });
  const [expanded, setExpanded] = useState<string[]>([]);
  useEffect(() => {
    let current = true;
    void api.listWorkspaceDirectory({ sessionId, path }).then(
      data => {
        if (current) setState({ data, loading: false });
      },
      error => {
        if (current) setState({ error: errorDetail(error), loading: false });
      },
    );
    return () => {
      current = false;
    };
  }, [api, path, sessionId]);
  if (state.loading)
    return (
      <StatusMessage tone="loading" layout="compact">
        Loading folder…
      </StatusMessage>
    );
  if (state.error)
    return (
      <StatusMessage tone="error" layout="compact">
        {state.error}
      </StatusMessage>
    );
  return (
    <List>
      {state.data?.entries.map(entry => {
        const open = expanded.includes(entry.path);
        const isDirectory = entry.kind === 'directory';
        return (
          <ListItem key={entry.path}>
            <ListRow
              density="tree"
              level={Math.min(level, MAX_TREE_LEVEL)}
              selected={!isDirectory && selectedPath === entry.path}
              disclosure={isDirectory ? (open ? 'open' : 'closed') : undefined}
              leading={
                isDirectory ? undefined : <FileGlyph name={entry.name} />
              }
              title={entry.name}
              mainProps={{
                'aria-label': isDirectory
                  ? `${open ? 'Collapse' : 'Expand'} ${entry.path}`
                  : `Open file ${entry.path}`,
              }}
              onClick={() =>
                isDirectory
                  ? setExpanded(previous =>
                      open
                        ? previous.filter(value => value !== entry.path)
                        : [...previous, entry.path],
                    )
                  : onSelect(entry.path)
              }
            />
            {isDirectory && open && (
              <Directory
                path={entry.path}
                sessionId={sessionId}
                api={api}
                selectedPath={selectedPath}
                onSelect={onSelect}
                level={level + 1}
              />
            )}
          </ListItem>
        );
      })}
      {state.data?.entries.length === 0 && <TreeNote>Empty folder</TreeNote>}
      {state.data?.truncated && (
        <TreeNote>
          Some entries could not be listed.
          {state.data.detail ? ` ${state.data.detail}` : ''}
        </TreeNote>
      )}
    </List>
  );
}

function SearchResults({
  query,
  sessionId,
  api,
  onSelect,
  selectedPath,
}: {
  query: string;
  sessionId: string;
  api: Props['api'];
  onSelect: (path: string) => void;
  selectedPath: string;
}) {
  const [state, setState] = useState<{
    data?: WorkspaceSearch;
    error?: string;
  }>({});
  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      void api.searchWorkspaceFiles({ sessionId, path: '', query }).then(
        data => {
          if (current) setState({ data });
        },
        error => {
          if (current) setState({ error: errorDetail(error) });
        },
      );
    }, 200);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [api, query, sessionId]);
  if (state.error)
    return (
      <StatusMessage tone="error" layout="compact">
        {state.error}
      </StatusMessage>
    );
  if (!state.data)
    return (
      <StatusMessage tone="loading" layout="compact">
        Searching…
      </StatusMessage>
    );
  return (
    <List aria-label="File search results">
      {state.data.matches.map((entry: WorkspaceEntry) => (
        <ListItem key={entry.path}>
          <ListRow
            density="two-line"
            selected={selectedPath === entry.path}
            leading={<FileGlyph name={entry.name} />}
            title={entry.name}
            description={entry.path}
            mainProps={{ 'aria-label': `Open file ${entry.path}` }}
            onClick={() => onSelect(entry.path)}
          />
        </ListItem>
      ))}
      {state.data.matches.length === 0 && (
        <TreeNote>
          {state.data.truncated
            ? 'No matches in scanned files'
            : 'No matching files'}
        </TreeNote>
      )}
      {state.data.truncated && (
        <TreeNote>
          Partial results. Browse folders for more.
          {state.data.detail ? ` ${state.data.detail}` : ''}
        </TreeNote>
      )}
    </List>
  );
}

class PreviewBoundary extends Component<
  { children: ReactNode; text: string },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? (
      <div className="h-full overflow-auto p-3">
        <CodeBlock code={this.props.text} maxHeightClassName="max-h-none" />
      </div>
    ) : (
      this.props.children
    );
  }
}

function SourceCode({
  file,
  wrap,
  line,
}: {
  file: WorkspaceFile;
  wrap: boolean;
  line?: number;
}) {
  const code =
    useRef<import('@pierre/diffs/react').CodeViewHandle<undefined, undefined>>(
      null,
    );
  const scrollContainer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = scrollContainer.current;
    if (!line || !container) return;
    const lineNumber = Math.min(line, (file.text ?? '').split('\n').length);
    let timer: number | undefined;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!container.clientHeight) return;
        observer.disconnect();
        code.current?.scrollTo({
          type: 'line',
          id: file.path,
          lineNumber,
          align: 'center',
          behavior: 'instant',
        });
      }, 80);
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [file, line]);
  const items = useMemo<CodeViewItem<undefined>[]>(
    () => [
      {
        id: file.path,
        type: 'file',
        file: { name: file.path, contents: file.text ?? '' },
      },
    ],
    [file],
  );
  const options = useMemo<CodeViewReactOptions<undefined, undefined>>(
    () => ({
      theme: { dark: 'github-dark', light: 'github-light' },
      themeType: 'system',
      preferredHighlighter: 'shiki-js',
      disableFileHeader: true,
      overflow: wrap ? 'wrap' : 'scroll',
      tokenizeMaxLength: 100000,
      tokenizeMaxLineLength: 1000,
      unsafeCSS:
        ':host{--diffs-font-size:12px;--diffs-line-height:20px;--diffs-bg:var(--background);--diffs-fg:var(--foreground)} [data-diffs]{background:var(--background)} [data-code]{font-family:Consolas,monospace}',
    }),
    [wrap],
  );
  return (
    <PreviewBoundary text={file.text ?? ''}>
      <CodeView
        ref={code}
        containerRef={scrollContainer}
        items={items}
        options={options}
        disableWorkerPool
        className="h-full min-h-0"
      />
    </PreviewBoundary>
  );
}

function FilePreview({
  path,
  sessionId,
  api,
  wrap,
  line,
}: {
  path: string;
  line?: number;
  sessionId: string;
  api: Props['api'];
  wrap: boolean;
}) {
  const [state, setState] = useState<{ file?: WorkspaceFile; error?: string }>(
    {},
  );
  useEffect(() => {
    let current = true;
    void api.readWorkspaceFile({ sessionId, path }).then(
      file => {
        if (current) setState({ file });
      },
      error => {
        if (current) setState({ error: errorDetail(error) });
      },
    );
    return () => {
      current = false;
    };
  }, [api, path, sessionId]);
  return (
    <section
      aria-label="File preview"
      data-file-path={path}
      className="h-full min-h-0 min-w-0 overflow-hidden"
    >
      {state.error ? (
        <StatusMessage tone="error" className="p-4">
          {state.error}
        </StatusMessage>
      ) : !state.file ? (
        <StatusMessage tone="loading" className="p-4">
          Loading file…
        </StatusMessage>
      ) : state.file.status !== 'text' ? (
        <EmptyState
          size="sm"
          icon={FileText}
          title={
            state.file.status === 'binary' ? 'Binary file' : 'File too large'
          }
          description={
            state.file.detail ??
            (state.file.status === 'binary'
              ? 'This file cannot be previewed as text.'
              : 'This file is too large to preview.')
          }
        />
      ) : state.file.text === '' ? (
        <EmptyState size="sm" icon={FileText} title="Empty file" />
      ) : (
        <SourceCode file={state.file} wrap={wrap} line={line} />
      )}
    </section>
  );
}

export default function WorkspaceFiles({
  session,
  initialFile,
  api,
  savedVersion,
  onSavedDiff,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const [tabs, setTabs] = useState<string[]>(
    initialFile ? [initialFile.path] : [],
  );
  const [path, setPath] = useState(initialFile?.path ?? '');
  const [refresh, setRefresh] = useState(0);
  const [wrap, setWrap] = useState(false);
  const [collapse, setCollapse] = useState(0);
  const closeButton = useRef<HTMLButtonElement>(null);
  const close = useEffectEvent(onClose);
  const select = useCallback((value: string) => {
    setTabs(previous =>
      previous.includes(value) ? previous : [...previous, value],
    );
    setPath(value);
  }, []);
  const closeTab = (value: string) => {
    const next = tabs.filter(tab => tab !== value);
    setTabs(next);
    if (value === path)
      setPath(next[Math.min(tabs.indexOf(value), next.length - 1)] ?? '');
  };
  useEffect(() => {
    closeButton.current?.focus();
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !(
          event.target instanceof Element &&
          event.target.closest('[role="dialog"]')
        )
      ) {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, []);
  const name =
    session.directory.split(/[\\/]/).filter(Boolean).at(-1) ?? 'Workspace';
  const segments = path ? path.split('/') : [];
  const editing = tabs.length > 0;
  const tree = (
    <nav
      aria-label="Workspace folders"
      className={cn(
        'flex min-h-0 flex-col',
        editing ? 'max-w-64 min-w-44 shrink-0' : 'min-w-0 flex-1',
      )}
      style={editing ? treeWidth : undefined}
    >
      <Toolbar label="File tools" bordered={false}>
        <PanelAction
          label="Refresh files"
          onClick={() => setRefresh(value => value + 1)}
        >
          <RefreshCw />
        </PanelAction>
        <SearchField
          aria-label="Search files"
          placeholder="Search files"
          maxLength={100}
          value={query}
          onChange={event => setQuery(event.target.value)}
          containerClassName="min-w-0 flex-1"
        />
        <PanelAction
          label="Collapse folders"
          onClick={() => setCollapse(value => value + 1)}
        >
          <ChevronsDownUp />
        </PanelAction>
      </Toolbar>
      <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-1">
        {query.trim() ? (
          <SearchResults
            key={`${refresh}:${query.trim()}`}
            sessionId={session.id}
            query={query.trim()}
            api={api}
            onSelect={select}
            selectedPath={path}
          />
        ) : (
          <Directory
            key={`${refresh}:${collapse}`}
            sessionId={session.id}
            path=""
            api={api}
            onSelect={select}
            selectedPath={path}
          />
        )}
        <HelperText className="px-2 pt-3 pb-1">
          Generated and private entries are excluded. Symbolic links are not
          followed.
        </HelperText>
      </div>
    </nav>
  );
  return (
    <SidePanel
      kind={editing ? 'files-editor' : 'files-tree'}
      resizeLabel="Resize files panel"
      aria-label="Workspace files"
      data-session-id={session.id}
      data-editing={editing}
    >
      <SidePanelHeader
        closeLabel="Close files"
        onClose={onClose}
        closeRef={closeButton}
        icon={FolderOpen}
        title="Files"
        meta={
          !editing && (
            <>
              <span className="sr-only">Current workspace </span>
              <span>{name}</span>
            </>
          )
        }
      >
        {savedVersion !== undefined && (
          <Button
            type="button"
            variant="quiet"

            aria-label={`Open saved result version ${savedVersion}`}
            onClick={onSavedDiff}
          >
            Result v{savedVersion}
          </Button>
        )}
        {editing && (
          <PanelAction
            label="Wrap file lines"
            pressed={wrap}
            onClick={() => setWrap(value => !value)}
          >
            <WrapText />
          </PanelAction>
        )}
      </SidePanelHeader>
      <TabsRoot value={path} onChange={setPath}>
        {editing && (
          <>
            <Tabs
              editor
              label="Open files"
              value={path}

              onClose={closeTab}
              options={tabs.map(tab => ({
                value: tab,
                label: fileName(tab),
                icon: <FileGlyph name={fileName(tab)} />,
                closable: true,
              }))}
            />
            <PanelStrip className="flex h-7 items-center overflow-hidden py-0">
              <Breadcrumb aria-label="File path" className="min-w-0">
                <BreadcrumbList className="whitespace-nowrap">
                  <BreadcrumbItem>
                    <Text size="xs" tone="muted">
                      Current workspace
                    </Text>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <Text size="xs" tone="muted">
                      {name}
                    </Text>
                  </BreadcrumbItem>
                  {segments.map((segment, index) => (
                    <Fragment key={`${index}:${segment}`}>
                      <BreadcrumbSeparator />
                      <BreadcrumbItem>
                        {index === segments.length - 1 ? (
                          <BreadcrumbPage>{segment}</BreadcrumbPage>
                        ) : (
                          <Text size="xs" tone="muted" className="truncate">
                            {segment}
                          </Text>
                        )}
                      </BreadcrumbItem>
                    </Fragment>
                  ))}
                </BreadcrumbList>
              </Breadcrumb>
            </PanelStrip>
          </>
        )}
        <div className="flex min-h-0 min-w-0 flex-1">
          {editing && (
            <TabPanel value={path} className="min-h-0 min-w-0 flex-1">
              <FilePreview
                key={`${path}:${refresh}`}
                path={path}
                line={path === initialFile?.path ? initialFile.line : undefined}
                sessionId={session.id}
                api={api}
                wrap={wrap}
              />
            </TabPanel>
          )}
          {editing && <Separator orientation="vertical" />}
          {tree}
        </div>
      </TabsRoot>
    </SidePanel>
  );
}
