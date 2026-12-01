import { SkeletonList } from '@/shared/ui/skeleton';
import { Spinner } from '@/shared/ui/spinner';
import { Separator } from '@/shared/ui/separator';
import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';
import { CheckRow } from '@/shared/ui/check-row';
import { PathInput } from '@/shared/ui/path-input';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Folder, RefreshCw } from 'lucide-react';
import { DisclosureChevron } from '@/shared/ui/disclosure-chevron';
import {
  managerImportSelectionLimit,
  managerImportSources,
  type Computer,
  type DesktopApi,
  type ManagerImportCatalog,
  type ManagerImportResult,
  type ManagerImportRow,
  type ManagerImportSource,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { IconButton } from '@/shared/ui/icon-button';
import { ListRow } from '@/shared/ui/list-row';
import { SectionLabel } from '@/shared/ui/section-label';
import { SelectField } from '@/shared/ui/select-field';
import { Disclosure } from '@/shared/ui/disclosure';
import { StatusMessage } from '@/shared/ui/status-message';
import { managerImportSummary, managerLabels } from './summary';

export type DetectedImports = Partial<
  Record<ManagerImportSource, ManagerImportCatalog>
>;

type Api = Pick<DesktopApi, 'listManagerImport' | 'adoptManagerImport'>;
type Props = {
  api: Api;
  computer: Computer | undefined;
  detected?: DetectedImports;
  initialSource?: ManagerImportSource;
  onBusyChange?: (busy: boolean) => void;
  onImported?: () => void;
  onSourceChange?: (source: ManagerImportSource) => void;
};

const available = (row: ManagerImportRow) =>
  row.kind === 'group' || row.disposition !== 'blocked';

const fallbackNote = 'Worktree removed, resumes in the project folder.';

const treeOf = (rows: ManagerImportRow[]) => {
  const tree = new Map<string | null, ManagerImportRow[]>();
  for (const row of rows) {
    const siblings = tree.get(row.parent) ?? [];
    siblings.push(row);
    tree.set(row.parent, siblings);
  }
  return tree;
};

const subtreeOf = (
  tree: Map<string | null, ManagerImportRow[]>,
  row: ManagerImportRow,
): ManagerImportRow[] =>
  [
    row,
    ...(tree.get(row.key) ?? []).flatMap(item => subtreeOf(tree, item)),
  ].filter(
    item =>
      available(item) && (item.kind === 'group' || !item.workspaceFallback),
  );

function Result({
  result,
  rows,
}: {
  result: ManagerImportResult;
  rows: ManagerImportRow[];
}) {
  const created = result.outcomes.filter(
    row => row.status === 'created',
  ).length;
  const existing = result.outcomes.filter(
    row => row.status === 'existing',
  ).length;
  const skipped = result.outcomes.filter(row => row.status === 'skipped');
  const reasons = [
    ...result.notTransferred
      .reduce((groups, item) => {
        const titles = groups.get(item.reason) ?? [];
        if (item.key) titles.push(item.title);
        return groups.set(item.reason, titles);
      }, new Map<string, string[]>())
      .entries(),
  ];
  return (
    <div className="space-y-2">
      <StatusMessage tone={skipped.length ? 'warning' : 'success'}>
        {created} imported · {existing} already in Nesvo · {skipped.length}{' '}
        skipped
        {result.relations
          ? ` · ${result.relations} parent ${result.relations === 1 ? 'relationship' : 'relationships'} kept`
          : ''}
      </StatusMessage>
      {skipped.map(outcome => (
        <ListRow
          key={outcome.key}
          density="two-line"
          title={
            rows.find(row => row.key === outcome.key)?.title ??
            'Unavailable item'
          }
          description={outcome.reason ?? 'This item could not be imported.'}
        />
      ))}
      {reasons.length > 0 && (
        <Disclosure
          title="Not transferred"
          meta={reasons.length}
          triggerLabel="Show what was not transferred"
        >
          {reasons.map(([reason, titles]) => (
            <ListRow
              key={reason}
              density={titles.length ? 'two-line' : 'compact'}
              title={reason}
              description={
                titles.length
                  ? titles.length === 1
                    ? titles[0]
                    : `${titles[0]} and ${titles.length - 1} more`
                  : undefined
              }
            />
          ))}
        </Disclosure>
      )}
    </div>
  );
}

export function ManagerImportPicker({
  api,
  computer,
  detected,
  initialSource,
  onBusyChange,
  onImported,
  onSourceChange,
}: Props) {
  const sourceId = useId();
  const rootId = useId();
  const sources = detected
    ? managerImportSources.filter(source => detected[source])
    : managerImportSources;
  const [source, setSource] = useState(
    initialSource ?? sources[0] ?? 't3-code',
  );
  const [root, setRoot] = useState<string>();
  const [customRoot, setCustomRoot] = useState(false);
  const [path, setPath] = useState('');
  const [busy, setBusy] = useState(false);
  const active = sources.includes(source) ? source : (sources[0] ?? 't3-code');
  if (!computer || computer.status !== 'connected')
    return (
      <StatusMessage tone="warning">
        Connect this computer to check its import sources.
      </StatusMessage>
    );
  if (!computer.capabilities.includes('manager-import'))
    return (
      <StatusMessage tone="warning">
        Update this computer’s Nesvo host and reconnect to import from other
        apps.
      </StatusMessage>
    );
  return (
    <div className="space-y-4">
      {sources.length > 1 && (
        <Field id={sourceId} label="Source" layout="inline">
          <SelectField
            value={active}
            disabled={busy}
            onValueChange={value => {
              setSource(value as ManagerImportSource);
              onSourceChange?.(value as ManagerImportSource);
              setRoot(undefined);
              setPath('');
              setCustomRoot(false);
            }}
            id={sourceId}
            className="w-44"
            fullWidth={false}
            options={sources.map(value => ({
              value: value,
              label: managerLabels[value],
            }))}
          />
        </Field>
      )}
      {!detected &&
        (customRoot ? (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={event => {
              event.preventDefault();
              setRoot(path.trim() || undefined);
            }}
          >
            <Field
              id={rootId}
              label="Data directory on this computer"
              className="min-w-48 flex-1"
            >
              <PathInput
                id={rootId}
                value={path}
                maxLength={4096}
                disabled={busy}
                onChange={event => setPath(event.currentTarget.value)}
              />
            </Field>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              disabled={busy || !path.trim()}
            >
              Check directory
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setRoot(undefined);
                setPath('');
                setCustomRoot(false);
              }}
            >
              Use default
            </Button>
          </form>
        ) : (
          <Text size="ui">
            <Button
              variant="quiet"
              size="inline"
              disabled={busy}
              onClick={() => setCustomRoot(true)}
            >
              <Folder /> Use a custom directory
            </Button>
          </Text>
        ))}
      <ImportRows
        key={JSON.stringify([computer.id, computer.instanceId, active, root])}
        api={api}
        hostId={computer.id}
        source={active}
        root={root}
        initial={root ? undefined : detected?.[active]}
        onboarding={!!detected}
        showSourceLabel={!detected && sources.length === 1}
        onRoot={setRoot}
        onImported={onImported}
        onBusy={value => {
          setBusy(value);
          onBusyChange?.(value);
        }}
      />
    </div>
  );
}

function ImportRows({
  api,
  hostId,
  source,
  root,
  initial,
  onboarding,
  showSourceLabel,
  onRoot,
  onBusy,
  onImported,
}: {
  api: Api;
  hostId: string;
  source: ManagerImportSource;
  root?: string;
  initial?: ManagerImportCatalog;
  onboarding: boolean;
  showSourceLabel: boolean;
  onRoot: (value: string) => void;
  onBusy: (busy: boolean) => void;
  onImported?: () => void;
}) {
  const [catalog, setCatalog] = useState(initial);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [result, setResult] = useState<ManagerImportResult>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!initial);
  const [appending, setAppending] = useState(false);
  const [importing, setImporting] = useState(false);
  const pending = useRef(false);
  const rowPrefix = useId();

  useEffect(() => {
    if (initial) return;
    let active = true;
    void api.listManagerImport({ source, root, offset: 0 }, hostId).then(
      value => {
        if (active) {
          setCatalog(value);
          setLoading(false);
        }
      },
      failure => {
        if (active) {
          setError(errorDetail(failure));
          setLoading(false);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [api, hostId, initial, root, source]);

  const rows = catalog?.rows ?? [];
  const tree = treeOf(rows);
  const subtree = (row: ManagerImportRow) => subtreeOf(tree, row);

  const toggle = (
    items: ManagerImportRow[],
    checked: boolean,
    current = selected,
  ) => {
    const next = new Set(current);
    for (const item of items) {
      if (checked) next.add(item.key);
      else next.delete(item.key);
    }
    if (next.size > managerImportSelectionLimit) {
      setError(`Choose up to ${managerImportSelectionLimit} items at a time.`);
      return;
    }
    setSelected(next);
    setError('');
  };

  const read = async (offset = 0) => {
    if (pending.current) return;
    pending.current = true;
    setError('');
    if (offset) setAppending(true);
    else {
      setLoading(true);
      setSelected(new Set());
      setResult(undefined);
    }
    try {
      const value = await api.listManagerImport(
        {
          source,
          root,
          offset,
          scanId: offset ? (catalog?.scanId ?? undefined) : undefined,
        },
        hostId,
      );
      if (offset && value.status === 'retry') {
        setError(
          value.message ?? 'Refresh the source before loading more items.',
        );
      } else {
        setCatalog(
          offset ? { ...value, rows: [...rows, ...value.rows] } : value,
        );
      }
    } catch (failure) {
      setError(errorDetail(failure));
    } finally {
      pending.current = false;
      setLoading(false);
      setAppending(false);
    }
  };

  const selectGroup = async (key: string) => {
    if (pending.current || !catalog) return;
    pending.current = true;
    setAppending(true);
    setError('');
    let loaded = rows;
    let offset = catalog.nextOffset;
    let latest = catalog;
    try {
      while (offset !== null) {
        const value = await api.listManagerImport(
          { source, root, offset, scanId: catalog.scanId ?? undefined },
          hostId,
        );
        if (value.status === 'retry') {
          setError(
            value.message ?? 'Refresh the source before selecting a project.',
          );
          return;
        }
        loaded = [...loaded, ...value.rows];
        latest = value;
        offset = value.nextOffset;
      }
      setCatalog({ ...latest, rows: loaded });
      const group = loaded.find(row => row.key === key);
      if (group) toggle(subtreeOf(treeOf(loaded), group), true);
    } catch (failure) {
      setError(errorDetail(failure));
    } finally {
      pending.current = false;
      setAppending(false);
    }
  };

  const adopt = async () => {
    if (pending.current || !selected.size) return;
    pending.current = true;
    setImporting(true);
    setError('');
    onBusy(true);
    try {
      const response = await api.adoptManagerImport(
        {
          source,
          root,
          requestId: crypto.randomUUID(),
          selected: rows
            .filter(row => selected.has(row.key))
            .map(row => ({
              key: row.key,
              revision: row.revision,
              ...(row.kind === 'session' && row.workspaceFallback
                ? { useProjectFolder: true as const }
                : {}),
            })),
        },
        hostId,
      );
      const adopted = new Set(
        response.outcomes
          .filter(outcome => outcome.status !== 'skipped')
          .map(outcome => outcome.key),
      );
      if (catalog)
        setCatalog({
          ...catalog,
          rows: rows.map(row =>
            row.kind === 'session' && adopted.has(row.key)
              ? {
                  ...row,
                  disposition: 'existing',
                  reason: null,
                  workspaceFallback: undefined,
                }
              : row,
          ),
        });
      setResult(response);
      setSelected(new Set());
      onImported?.();
    } catch (failure) {
      setError(errorDetail(failure));
    } finally {
      pending.current = false;
      setImporting(false);
      onBusy(false);
    }
  };

  const renderRows = (parent: string | null, level = 0): ReactNode[] =>
    (tree.get(parent) ?? []).map(row => {
      const isGroup = row.kind === 'group';
      const items = isGroup ? subtree(row) : [row];
      const checked = items.filter(item => selected.has(item.key)).length;
      const open = expanded.has(row.key);
      const children = tree.get(row.key);
      const reasonId = `${rowPrefix}-${row.key}`;
      const fallback = row.kind === 'session' && row.workspaceFallback;
      const reason =
        row.kind === 'session'
          ? (row.reason ?? (fallback ? fallbackNote : null))
          : null;
      const details = [
        row.profile,
        row.kind === 'session' ? row.provider : null,
        row.archivedAt ? 'Archived' : null,
        row.kind === 'session' && row.disposition === 'existing'
          ? 'Already in Nesvo'
          : null,
      ]
        .filter(Boolean)
        .join(' · ');
      return (
        <div key={row.key}>
          <CheckRow
            density="two-line"
            level={level}
            title={row.title}
            description={reason ? <span id={reasonId}>{reason}</span> : details}
            meta={isGroup && children ? String(children.length) : undefined}
            checkboxProps={{
              'aria-label': `Select ${row.title}${row.profile ? ` in ${row.profile}` : ''}${fallback ? ' and resume in the project folder' : ''}`,
              'aria-describedby': reason ? reasonId : undefined,
            }}
            checked={
              checked === items.length
                ? true
                : checked > 0
                  ? 'indeterminate'
                  : false
            }
            disabled={!available(row) || loading || importing || appending}
            onCheckedChange={value =>
              isGroup && value === true && catalog?.nextOffset !== null
                ? void selectGroup(row.key)
                : toggle(items, value === true)
            }
            actions={
              isGroup && children?.length ? (
                <IconButton
                  label={`${open ? 'Collapse' : 'Expand'} ${row.title}`}
                  aria-expanded={open}
                  onClick={() =>
                    setExpanded(previous => {
                      const next = new Set(previous);
                      if (open) next.delete(row.key);
                      else next.add(row.key);
                      return next;
                    })
                  }
                >
                  <DisclosureChevron state={open ? 'open' : 'closed'} />
                </IconButton>
              ) : undefined
            }
          />
          {open && renderRows(row.key, level + 1)}
        </div>
      );
    });

  const hasItems = !!catalog?.rows.length;
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <SectionLabel
          as="h2"
          action={
            <IconButton
              size={24}
              label="Refresh import sources"
              disabled={loading || importing || appending}
              onClick={() => void read()}
            >
              {loading && catalog ? <Spinner /> : <RefreshCw />}
            </IconButton>
          }
        >
          {showSourceLabel ? managerLabels[source] : 'Projects and sessions'}
        </SectionLabel>
        {hasItems && !onboarding && (
          <HelperText>{managerImportSummary(source, catalog)}</HelperText>
        )}
      </div>
      {loading && !catalog && (
        <SkeletonList
          label={`Checking this computer for ${managerLabels[source]} sessions`}
          density="two-line"
          leading={false}
          rows={4}
        />
      )}
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {catalog?.message && (
        <StatusMessage
          tone={
            catalog.status === 'partial' || catalog.status === 'retry'
              ? 'warning'
              : 'info'
          }
        >
          {catalog.message}
        </StatusMessage>
      )}
      {catalog?.roots.length ? (
        <div className="space-y-1">
          {catalog.roots.map(path => (
            <ListRow
              key={path}
              density="two-line"
              title={path}
              description="Choose this data directory"
              onClick={() => onRoot(path)}
            />
          ))}
        </div>
      ) : null}
      {catalog && !hasItems && catalog.status === 'ready' && (
        <StatusMessage>
          No projects or sessions are available in this store.
        </StatusMessage>
      )}
      {result && <Result result={result} rows={rows} />}
      {hasItems && (
        <>
          <div>
            <Separator />
            <div
              className="-mx-2"
              aria-label="Import selection"
              aria-busy={loading || undefined}
            >
              {renderRows(null)}
            </div>
            <Separator />
          </div>
          {catalog.nextOffset !== null && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <HelperText>
                Showing {rows.length} items. Selecting a project loads the rest.
              </HelperText>
              <Button
                variant="ghost"
                size="sm"
                disabled={loading || appending || importing}
                onClick={() => void read(catalog.nextOffset ?? 0)}
              >
                {appending ? 'Loading more…' : 'Load more'}
              </Button>
            </div>
          )}
          <StatusMessage>
            Imported sessions start read-only. Close the original conversation
            before resuming it here to avoid conflicting changes.
          </StatusMessage>
          <div className="flex items-center justify-between gap-2">
            <Text size="xs" tone="muted" tabular role="status">
              {selected.size} selected
            </Text>
            <Button
              size="md"
              disabled={loading || importing || appending || !selected.size}
              onClick={() => void adopt()}
            >
              {importing ? 'Importing…' : 'Import selected'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
