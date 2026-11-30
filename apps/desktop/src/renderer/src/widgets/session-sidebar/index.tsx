import { useState, type ReactNode, type RefObject } from 'react';
import {
  Archive,
  CalendarClock,
  CircleAlert,
  Cloud,
  FolderPlus,
  GitBranch,
  GitPullRequest,
  Hand,
  Inbox,
  LoaderCircle,
  Monitor,
  MoreHorizontal,
  PanelLeft,
  Pin,
  Play,
  RadioTower,
  Search,
  Settings,
  SquarePen,
  Workflow,
  X,
} from 'lucide-react';
import type { Computer } from '@nesvo/contracts';
import { DisclosureChevron } from '@/shared/ui/disclosure-chevron';
import { cn } from '@/shared/lib/cn';
import { entityKey } from '@/shared/lib/host-key';
import { useFeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import { runningAppsSummary } from '@/features/running-apps/running-apps-summary';
import type { RunningAppsBySession } from '@/features/running-apps/use-running-apps';
import { shortcutKeys } from '@/shared/lib/keyboard-shortcuts';
import { formatRelativeTime } from '@/shared/lib/relative-time';
import { useNow } from '@/shared/lib/use-now';
import {
  sessionLifecycle,
  sessionLifecycleLines,
  sessionProjectLabel,
  ModeIcon,
  ProviderGlyph,
  sessionFilterLabels,
  sessionFilters,
  type Session,
  type SessionFilter,
  type SessionFilterKeys,
} from '@/entities/session';
import type { WorkflowRun } from '@/entities/workflow';
import type { ScheduledJob } from '@/entities/scheduled-job';
import { Badge } from '@/shared/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { BrandWordmark } from '@/shared/ui/brand-wordmark';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { IconButton } from '@/shared/ui/icon-button';
import { ListRow } from '@/shared/ui/list-row';
import { NavItem } from '@/shared/ui/nav-list';
import { SearchField } from '@/shared/ui/search-field';
import { SkeletonList } from '@/shared/ui/skeleton';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { StatusDot } from '@/shared/ui/status-dot';
import { StatusMessage } from '@/shared/ui/status-message';
import type { ProviderProfile } from '@nesvo/contracts';
import { Hint } from '@/shared/ui/tooltip';
import { toDropIndicator } from './drop-indicator';
import { GroupedSessions } from './grouped-sessions';
import {
  RowActionsMenu,
  RowContextMenu,
  type RowAction,
} from './row-actions-menu';
import { SessionIndicatorDot } from './session-indicator-dot';
import { sessionIndicator, type SessionIndicator } from './session-indicator';
import type { RowDecoration, SidebarHousekeeping } from './housekeeping';
import { useCollapsedGroups } from './use-collapsed-groups';
import { useSessionBranches, type ReadBranch } from './use-session-branches';

export type { SidebarHousekeeping } from './housekeeping';

type Props = {
  sessions: Session[];
  profilesFor?: (hostId: string) => ProviderProfile[];
  accountLabel?: (session: Session) => string | undefined;
  workflowRuns: WorkflowRun[];
  computers: Computer[];
  hostName: string;
  onComputers: () => void;
  onSettings: () => void;
  pendingActions: number;
  selectedId: string;
  unreadKeys?: Set<string>;
  reviewKeys?: ReadonlySet<string>;
  inbox: boolean;
  workflows: boolean;
  onSelect: (id: string) => void;
  onSearchHistory: (query: string) => void;
  onInbox: () => void;
  onWorkflows: () => void;
  onCreate: () => void;
  onCollapse?: () => void;
  collapseToggleRef?: RefObject<HTMLButtonElement | null>;
  header?: ReactNode;
  footerStart?: ReactNode;
  scheduledJobs?: ScheduledJob[];
  automations?: boolean;
  automationsAvailable?: boolean;
  onAutomations?: () => void;
  pullRequests?: boolean;
  onPullRequests?: () => void;
  navigation?: 'inline' | 'rail';
  readBranch?: ReadBranch;
  runningApps?: RunningAppsBySession;
  housekeeping?: SidebarHousekeeping;
  currentHostId?: string;
  loading?: boolean;
  filter?: SessionFilter;
  filterKeys?: SessionFilterKeys;
  onFilterChange?: (filter: SessionFilter) => void;
  threadActions?: (session: Session) => RowAction[];
  deleteAction?: (session: Session) => RowAction | null;
  onCleanUp?: () => void;
  resumableCount?: number;
  onResumeSessions?: () => void;
};

const TREE_INDENT_PX = 12;

const filterIcons: Record<Exclude<SessionFilter, 'all'>, ReactNode> = {
  'needs-me': <Hand aria-hidden="true" />,
  running: <LoaderCircle aria-hidden="true" />,
  failed: <CircleAlert aria-hidden="true" />,
};

function SessionMeta({
  session,
  indicator,
  now,
}: {
  session: Session;
  indicator: SessionIndicator;
  now: number;
}) {
  if (indicator.needsYou)
    return (
      <span className="font-medium text-warning-foreground">Needs you</span>
    );
  if (indicator.state === 'done') return <span>Done</span>;
  return (
    <time dateTime={session.updatedAt}>
      {formatRelativeTime(session.updatedAt, now)}
    </time>
  );
}

function MetaSeparator() {
  return (
    <span aria-hidden="true" className="shrink-0 text-sidebar-icon">
      ·
    </span>
  );
}

export function SessionSidebar({
  sessions,
  profilesFor,
  accountLabel,
  workflowRuns,
  computers,
  hostName,
  onComputers,
  onSettings,
  pendingActions,
  selectedId,
  unreadKeys,
  reviewKeys,
  inbox,
  workflows,
  onSelect,
  threadActions,
  deleteAction,
  onSearchHistory,
  onInbox,
  onWorkflows,
  onCreate,
  onCollapse,
  collapseToggleRef,
  header,
  footerStart,
  scheduledJobs = [],
  automations = false,
  automationsAvailable = false,
  onAutomations,
  pullRequests = false,
  onPullRequests,
  navigation = 'inline',
  readBranch,
  runningApps,
  loading = false,
  housekeeping,
  currentHostId = 'local',
  filter = 'all',
  filterKeys,
  onFilterChange,
  onCleanUp,
  resumableCount = 0,
  onResumeSessions,
}: Props) {
  const isVisible = useFeatureVisibility();
  const [search, setSearch] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [archivedHosts, setArchivedHosts] = useState<string[]>([]);
  const collapsed = useCollapsedGroups();
  const organized = (hostId: string) => !!housekeeping?.supports(hostId);
  const hidesArchived = (session: Session) =>
    organized(session.hostId) &&
    !!session.archivedAt &&
    !archivedHosts.includes(session.hostId);
  const [closedHosts, setClosedHosts] = useState<string[]>([]);
  const [jobToggles, setJobToggles] = useState<Record<string, boolean>>({});
  const [childToggles, setChildToggles] = useState<Record<string, boolean>>({});
  const now = useNow(60_000);
  const branchOf = useSessionBranches(sessions, computers, readBranch);
  const inline = navigation === 'inline';
  const computerOf = (session: Session) =>
    computers.find(item => item.id === session.hostId);
  const filtering = filter !== 'all' && !!filterKeys;
  const narrowed = !!search.trim() || filtering;
  const matchesStatus = (session: Session) =>
    filter === 'all' ||
    !filterKeys ||
    filterKeys[filter].has(entityKey(session));
  const groupNameOf = (session: Session) =>
    session.groupId && organized(session.hostId)
      ? (housekeeping
          ?.groups(session.hostId)
          .find(group => group.id === session.groupId)?.name ?? '')
      : '';
  const matches = (session: Session) =>
    matchesStatus(session) &&
    `${session.title} ${sessionProjectLabel(session)} ${groupNameOf(session)} ${computerOf(session)?.name ?? ''}`
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase());
  const runOf = (session: Session) =>
    session.workflowRunId
      ? workflowRuns.find(
          run =>
            run.id === session.workflowRunId && run.hostId === session.hostId,
        )
      : undefined;
  const parentIdOf = (session: Session) =>
    session.parentId ??
    (session.workflowStepId ? (runOf(session)?.sessionId ?? null) : null);
  const childrenOf = (root: Session) =>
    sessions
      .filter(
        child =>
          child.id !== root.id &&
          parentIdOf(child) === root.id &&
          child.hostId === root.hostId,
      )
      .sort(
        (a, b) =>
          a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
      );
  const branchMatches = (session: Session): boolean =>
    matches(session) || childrenOf(session).some(branchMatches);
  const branchSelected = (session: Session): boolean =>
    isSelected(session) || childrenOf(session).some(branchSelected);
  const automationKey = (session: Session) =>
    session.scheduledJobId ? `${session.hostId}/${session.scheduledJobId}` : '';
  const roots = sessions.filter(session => {
    if (session.scheduledJobId) return false;
    const parentId = parentIdOf(session);
    return (
      !parentId ||
      parentId === session.id ||
      !sessions.some(
        parent => parent.id === parentId && parent.hostId === session.hostId,
      )
    );
  });
  const allRoots = roots;
  const automationSessions = sessions.filter(
    session => session.scheduledJobId && (!narrowed || matches(session)),
  );
  const filtered = roots.filter(
    root => !hidesArchived(root) && branchMatches(root),
  );
  const groups = computers
    .map(computer => ({
      computer,
      roots: filtered.filter(root => root.hostId === computer.id),
      automations: [
        ...new Set(
          automationSessions
            .filter(session => session.hostId === computer.id)
            .map(automationKey),
        ),
      ].map(key => {
        const runs = automationSessions.filter(
          session => automationKey(session) === key,
        );
        const job = scheduledJobs.find(
          item => `${item.hostId}/${item.id}` === key,
        );
        return { key, name: job?.name ?? '', runs };
      }),
    }))
    .filter(
      group =>
        group.roots.length > 0 ||
        group.automations.length > 0 ||
        (!filtering &&
          !!housekeeping &&
          organized(group.computer.id) &&
          (housekeeping.groups(group.computer.id).length > 0 ||
            roots.some(
              root => root.hostId === group.computer.id && root.archivedAt,
            ))),
    );
  const grouped = computers.length > 1;
  const isSelected = (session: Session) =>
    !inbox && !workflows && !pullRequests && selectedId === entityKey(session);
  type RowOptions = {
    child?: boolean;
    childCount?: number;
    expanded?: boolean;
    onToggle?: () => void;
    decoration?: RowDecoration;
  };
  const row = (
    session: Session,
    {
      child = false,
      childCount = 0,
      expanded = false,
      onToggle,
      decoration,
    }: RowOptions = {},
  ) => {
    const depth = decoration?.depth ?? 0;
    const computer = computerOf(session);
    const selected = isSelected(session);
    const offline = computer?.status !== 'connected';
    const directory = sessionProjectLabel(session);
    const remote = session.hostId !== 'local';
    const unread = !selected && !!unreadKeys?.has(entityKey(session));
    const branch = branchOf(session);
    const branchLabel =
      branch?.kind === 'branch'
        ? branch.name
        : branch?.kind === 'detached'
          ? branch.sha
          : null;
    const machine = computer?.name ?? session.hostId;
    const apps =
      runningApps?.get(entityKey(session))?.filter(app => app.web === true) ??
      [];
    const renamingField = decoration?.title;
    const indicator = sessionIndicator({
      session,
      run: runOf(session),
      offline,
      awaitsReview: !!reviewKeys?.has(entityKey(session)),
      needsDecision: !!filterKeys?.['needs-me'].has(entityKey(session)),
      now,
    });
    const lifecycle = sessionLifecycleLines(sessionLifecycle(session, now));
    const lifecycleId = `session-lifecycle-${entityKey(session)}`;
    const status = (
      <SessionMeta session={session} indicator={indicator} now={now} />
    );
    const profile = accountLabel?.(session);
    const title = renamingField ?? (
      <Hint label={profile && `Account: ${profile}`}>
        <span className="flex min-w-0 items-center gap-1.5">
          {session.pinned && !child && organized(session.hostId) && (
            <Pin
              className="size-2.5 shrink-0 text-sidebar-icon"
              aria-label="Pinned"
            />
          )}
          <span
            className={cn('min-w-0 truncate', unread && 'font-semibold')}
            title={session.title}
          >
            {session.title}
          </span>
        </span>
      </Hint>
    );
    const metadata = (
      <span className="flex min-w-0 items-center gap-1">
        <span
          className={cn(
            'min-w-0 shrink truncate',
            session.mode === 'full-access' && 'min-w-[5ch]',
          )}
          title={directory}
        >
          {directory}
        </span>
        {branchLabel && (
          <>
            <MetaSeparator />
            <GitBranch
              className="size-2.5 shrink-0 text-sidebar-icon"
              aria-hidden="true"
            />
            <span
              className={cn(
                'min-w-8 truncate',
                branch?.kind === 'detached' && 'font-mono',
              )}
            >
              {branchLabel}
            </span>
          </>
        )}
        {session.pullRequest && (
          <span className="flex shrink-0 items-center gap-0.5 tabular-nums">
            <GitPullRequest
              className="size-2.5 shrink-0 text-sidebar-icon"
              aria-hidden="true"
            />
            <span className="sr-only">Pull request</span>#
            {session.pullRequest.number}
          </span>
        )}
        {!grouped && (
          <>
            <MetaSeparator />
            {remote ? (
              <Cloud
                className="size-2.5 shrink-0 text-sidebar-icon"
                aria-hidden="true"
              />
            ) : (
              <Monitor
                className="size-2.5 shrink-0 text-sidebar-icon"
                aria-hidden="true"
              />
            )}
            <span className="max-w-20 shrink-0 truncate">{machine}</span>
          </>
        )}
        <span className="min-w-0 flex-1" />
        {session.mode === 'full-access' && (
          <Hint label="Full access">
            <span className="shrink-0 text-warning-foreground">
              <ModeIcon
                mode="full-access"
                className="size-3"
                aria-hidden="true"
              />
            </span>
          </Hint>
        )}
        {indicator.needsYou && (
          <span className="ml-auto shrink-0">{status}</span>
        )}
        <ProviderGlyph
          provider={session.provider}
          className="size-3 text-sidebar-icon"
        />
      </span>
    );
    const removal = decoration?.menu ? null : (deleteAction?.(session) ?? null);
    const thread = decoration?.menu ? [] : (threadActions?.(session) ?? []);
    const details = apps.length ? (
      <span className="block space-y-0.5">
        {metadata}
        <span
          data-running-apps=""
          className="flex min-w-0 items-center gap-1 tabular-nums"
          title={apps.map(app => String(app.port)).join(', ')}
        >
          <RadioTower
            className="size-2.5 shrink-0 text-sidebar-icon"
            aria-hidden="true"
          />
          <span className="sr-only">Running apps </span>
          {runningAppsSummary(apps)}
        </span>
      </span>
    ) : (
      metadata
    );
    const actions: RowAction[] = removal
      ? [...thread, ...(thread.length ? ['separator' as const] : []), removal]
      : thread;
    const leading = (
      <span className="relative flex">
        {unread && (
          <StatusDot
            tone="neutral"
            className="absolute top-1/2 -left-2 -translate-y-1/2"
          />
        )}
        <SessionIndicatorDot indicator={indicator} lifecycle={lifecycle} />
      </span>
    );
    return (
      <li
        key={entityKey(session)}
        className={cn('relative', decoration?.dimmed && 'opacity-90')}
      >
        <RowContextMenu actions={decoration?.contextActions}>
          <ListRow
            tone="sidebar"
            size="sm"
            density={child ? 'tree' : 'two-line'}
            level={Math.min(child ? depth + 1 : depth, 2)}
            leading={leading}
            title={title}
            meta={child || indicator.needsYou ? undefined : status}
            trailing={child ? status : undefined}
            description={child ? undefined : details}
            selected={selected}
            actions={
              decoration?.menu ??
              (actions.length > 0 && (
                <RowActionsMenu
                  label={`Actions for ${session.title}`}
                  actions={actions}
                />
              ))
            }
            actionsPlacement="overlay"
            dropIndicator={toDropIndicator(decoration?.indicator)}
            className={cn(renamingField && 'focus-ring-within')}
            onClick={
              renamingField ? undefined : () => onSelect(entityKey(session))
            }
            mainProps={{
              ...{
                'data-host-id': session.hostId,
                'data-session-id': session.id,
              },
              'aria-current': selected ? 'page' : undefined,
              'aria-keyshortcuts': decoration?.contextActions
                ? 'Shift+F10'
                : undefined,
              'aria-describedby': lifecycleId,
              'aria-label': `${session.title} · ${directory} · ${indicator.label}${indicator.needsYou ? ' · Needs you' : ''}${unread ? ' · Unread' : ''}${profile ? ` · Account: ${profile}` : ''}${session.mode === 'full-access' ? ' · Full access' : ''}`,
            }}
            {...decoration?.item}
          />
        </RowContextMenu>
        <span id={lifecycleId} className="sr-only">
          {lifecycle.join('. ')}
        </span>
        {childCount > 0 && onToggle && (
          <IconButton
            label={`${expanded ? 'Hide' : 'Show'} ${childCount} subsessions of ${session.title}`}
            size={20}
            tone="sidebar"
            aria-expanded={expanded}
            className={cn('absolute', child ? 'top-0' : 'top-4.5')}
            style={{ left: 2 + (depth + (child ? 1 : 0)) * TREE_INDENT_PX }}
            onClick={onToggle}
          >
            <DisclosureChevron state={expanded ? 'open' : 'closed'} />
          </IconButton>
        )}
      </li>
    );
  };
  const rootWithChildren = (
    root: Session,
    decoration?: RowDecoration,
    child = false,
    ancestorMatches = false,
  ): ReturnType<typeof row>[] => {
    const includeAll = ancestorMatches || matches(root);
    const children = childrenOf(root).filter(
      item => includeAll || branchMatches(item),
    );
    const childDecoration = {
      depth: (decoration?.depth ?? 0) + (child ? 1 : 0),
    };
    if (children.length === 0) return [row(root, { child, decoration })];
    const key = entityKey(root);
    const expanded =
      childToggles[key] ?? (narrowed || children.some(branchSelected));
    return [
      row(root, {
        child,
        childCount: children.length,
        expanded,
        onToggle: () =>
          setChildToggles(previous => ({ ...previous, [key]: !expanded })),
        decoration,
      }),
      ...(expanded
        ? children.flatMap(item =>
            rootWithChildren(item, childDecoration, true, includeAll),
          )
        : []),
    ];
  };
  const hostIcon = (hostId: string) =>
    hostId === 'local' ? <Monitor /> : <Cloud />;
  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar text-sidebar-foreground">
      <div
        className={cn(
          'drag-region flex h-(--shell-topbar-height) shrink-0 items-center gap-1.5 pr-(--sidebar-inset)',
          header
            ? 'justify-between pl-(--mac-titlebar-padding)'
            : 'pl-[calc(0.5rem+var(--titlebar-inset-left))]',
        )}
      >
        {header}
        {inline && onCollapse && (
          <IconButton
            ref={collapseToggleRef}
            label="Toggle sidebar"
            shortcut={shortcutKeys('toggleSidebar')}
            tone="sidebar"
            aria-pressed="true"
            onClick={onCollapse}
          >
            <PanelLeft />
          </IconButton>
        )}
        {inline && (
          <BrandWordmark className={cn('select-none', !onCollapse && 'ml-1')} />
        )}
      </div>
      <div className="space-y-0.5 px-(--sidebar-inset) pb-2">
        <div className="flex items-center gap-0.5">
          <SearchField
            tone="sidebar"
            aria-label="Search sessions"
            placeholder="Search"
            containerClassName="min-w-0 flex-1"
            value={search}
            onChange={event => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            onKeyDown={event => {
              if (event.key === 'Escape' && search) {
                event.preventDefault();
                setSearch('');
              }
            }}
          />
          {housekeeping && organized(currentHostId) && (
            <IconButton
              label="New group"
              tone="sidebar"
              tooltipSide="bottom"
              onClick={() => {
                setSearch('');
                void housekeeping
                  .createGroup(currentHostId, null, 'New group')
                  .then(id => {
                    if (id) setRenaming(`g:${id}`);
                  });
              }}
            >
              <FolderPlus />
            </IconButton>
          )}
          <IconButton
            label="New session"
            shortcut={shortcutKeys('newSession')}
            tone="sidebar"
            tooltipSide="bottom"
            onClick={onCreate}
          >
            <SquarePen />
          </IconButton>
          {onCleanUp && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <IconButton
                  label="Session list options"
                  tone="sidebar"
                  tooltipSide="bottom"
                >
                  <MoreHorizontal />
                </IconButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                <DropdownMenuItem onSelect={onCleanUp}>
                  <Archive />
                  Clean up…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {filterKeys && onFilterChange && (
          <SegmentedControl
            label="Filter sessions by status"
            size="sm"
            fullWidth
            value={filter}
            onChange={onFilterChange}
            className="mt-1 mb-0.5"
            options={sessionFilters.map(value => {
              if (value === 'all')
                return { value, label: sessionFilterLabels[value] };
              const count = filterKeys[value].size;
              const name = sessionFilterLabels[value];
              return {
                value,
                label:
                  value === filter
                    ? `${name}${count ? ` ${count}` : ''}`
                    : count
                      ? String(count)
                      : '',
                icon: value === filter ? undefined : filterIcons[value],
                tooltip: name,
                ariaLabel: `${name} (${count})`,
              };
            })}
          />
        )}
        {(filter === 'needs-me' || filter === 'failed') &&
          resumableCount > 0 &&
          onResumeSessions && (
            <NavItem
              tone="sidebar"
              size="md"
              icon={<Play />}
              onClick={onResumeSessions}
              trailing={
                <Badge
                  count={resumableCount}
                  emphasis="muted"
                  aria-label={`${resumableCount} sessions to resume`}
                />
              }
            >
              Resume sessions…
            </NavItem>
          )}
        {search.trim() && (
          <NavItem
            tone="sidebar"
            size="md"
            icon={<Search />}
            onClick={() => onSearchHistory(search)}
          >
            Search all history
          </NavItem>
        )}
        {inline && (
          <>
            <NavItem
              tone="sidebar"
              size="md"
              icon={<Inbox />}
              selected={inbox}
              onClick={onInbox}
              trailing={
                pendingActions > 0 && (
                  <Badge
                    count={pendingActions}
                    emphasis="muted"
                    aria-label={`${pendingActions} pending items`}
                  />
                )
              }
            >
              Inbox
            </NavItem>
            {automationsAvailable &&
              onAutomations &&
              isVisible('automations') && (
                <NavItem
                  tone="sidebar"
                  size="md"
                  icon={<CalendarClock />}
                  selected={automations}
                  onClick={onAutomations}
                >
                  Automations
                </NavItem>
              )}
            {isVisible('workflows') && (
              <NavItem
                tone="sidebar"
                size="md"
                icon={<Workflow />}
                selected={workflows}
                onClick={onWorkflows}
              >
                Workflows
              </NavItem>
            )}
            {onPullRequests && isVisible('pull-requests') && (
              <NavItem
                tone="sidebar"
                size="md"
                icon={<GitPullRequest />}
                selected={pullRequests}
                onClick={onPullRequests}
              >
                Pull requests
              </NavItem>
            )}
          </>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        {housekeeping?.error && (
          <div className="relative mx-(--sidebar-inset) mb-1">
            <StatusMessage tone="error" variant="notice" className="pr-8">
              {housekeeping.error}
            </StatusMessage>
            <IconButton
              label="Dismiss"
              size={20}
              tone="sidebar"
              className="absolute top-1.5 right-1.5"
              onClick={housekeeping.clearError}
            >
              <X />
            </IconButton>
          </div>
        )}
        <nav
          aria-label="Sessions"
          className="space-y-1 px-(--sidebar-inset) pb-3"
        >
          {groups.map(({ computer, roots, automations: jobGroups }) => {
            const closed = grouped && closedHosts.includes(computer.id);
            return (
              <section
                key={computer.id}
                aria-label={computer.name}
                data-sidebar-section={grouped ? 'computer' : undefined}
              >
                {grouped && (
                  <ListRow
                    tone="sidebar"
                    size="sm"
                    heading
                    leading={hostIcon(computer.id)}
                    title={computer.name}
                    trailing={
                      <>{computer.status !== 'connected' && 'Offline'}</>
                    }
                    disclosure={!closed ? 'open' : 'closed'}
                    count={closed ? roots.length + jobGroups.length : undefined}
                    onClick={() =>
                      setClosedHosts(previous =>
                        closed
                          ? previous.filter(id => id !== computer.id)
                          : [...previous, computer.id],
                      )
                    }
                  />
                )}
                {!closed && (
                  <ul className="flex flex-col gap-0.5">
                    {!organized(computer.id) &&
                      roots.flatMap(root => rootWithChildren(root))}
                    {(() => {
                      const automationRows = jobGroups.map(group => {
                        const expanded =
                          jobToggles[group.key] ??
                          (narrowed ||
                            group.runs.some(
                              session =>
                                !inbox && selectedId === entityKey(session),
                            ));
                        const working = group.runs.some(
                          session =>
                            session.status === 'running' ||
                            session.status === 'stopping',
                        );
                        return (
                          <li key={`automation/${group.key}`}>
                            <ListRow
                              tone="sidebar"
                              size="sm"
                              heading
                              leading={<CalendarClock />}
                              count={group.runs.length}
                              disclosure={expanded ? 'open' : 'closed'}
                              title={
                                group.name
                                  ? `Automation · ${group.name}`
                                  : 'Automation'
                              }
                              trailing={
                                <>
                                  {working && (
                                    <span className="font-medium text-info-foreground">
                                      Working
                                    </span>
                                  )}
                                </>
                              }
                              mainProps={{
                                ...{ 'data-automation-group': group.key },
                                'aria-expanded': expanded,
                              }}
                              onClick={() =>
                                setJobToggles(previous => ({
                                  ...previous,
                                  [group.key]: !expanded,
                                }))
                              }
                            />
                            {expanded && (
                              <ul className="flex flex-col gap-0.5">
                                {group.runs.map(session =>
                                  row(session, { child: true }),
                                )}
                              </ul>
                            )}
                          </li>
                        );
                      });
                      return organized(computer.id) && housekeeping ? (
                        <GroupedSessions
                          hostId={computer.id}
                          profiles={profilesFor?.(computer.id) ?? []}
                          roots={roots}
                          allRoots={allRoots.filter(
                            root => root.hostId === computer.id,
                          )}
                          housekeeping={housekeeping}
                          searching={narrowed}
                          byTopic={filtering}
                          renaming={renaming}
                          onRenamingChange={setRenaming}
                          archivedOpen={archivedHosts.includes(computer.id)}
                          onArchivedOpenChange={open =>
                            setArchivedHosts(previous =>
                              open
                                ? [...previous, computer.id]
                                : previous.filter(id => id !== computer.id),
                            )
                          }
                          isCollapsed={collapsed.isCollapsed}
                          onToggleCollapsed={collapsed.toggle}
                          renderRoot={rootWithChildren}
                          automations={automationRows}
                          threadActions={threadActions}
                          deleteAction={deleteAction}
                        />
                      ) : (
                        automationRows
                      );
                    })()}
                  </ul>
                )}
              </section>
            );
          })}
          {groups.length === 0 && loading && (
            <SkeletonList
              label="Loading sessions"
              density="two-line"
              leading={false}
              rows={6}
              className="pt-2"
            />
          )}
          {groups.length === 0 && !loading && (
            <EmptyState
              size="sm"
              title={
                narrowed
                  ? filtering && !search.trim()
                    ? `No sessions match ${sessionFilterLabels[filter]}.`
                    : 'No matching sessions.'
                  : 'No sessions yet.'
              }
              className="text-sidebar-muted-foreground"
            />
          )}
        </nav>
      </div>
      {inline && (
        <div className="flex h-10 shrink-0 items-center gap-0.5 px-(--sidebar-inset)">
          <IconButton
            label="Settings"
            shortcut={shortcutKeys('settings')}
            tone="sidebar"
            onClick={onSettings}
          >
            <Settings />
          </IconButton>
          {footerStart}
          <div className="min-w-0 flex-1" />
          {(computers.length > 1 || isVisible('computers')) && (
            <Hint label={`Computers · ${hostName}`}>
              <Button
                variant="quiet"
                size="sm"
                className="max-w-28 min-w-0 shrink"
                aria-label="Computers"
                onClick={onComputers}
              >
                <Monitor />
                <span className="truncate">{hostName}</span>
              </Button>
            </Hint>
          )}
        </div>
      )}
    </div>
  );
}
