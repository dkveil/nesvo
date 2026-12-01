import { SidebarInset, SidebarPanel } from '@/shared/ui/app-shell';
import { useState, type ReactNode, type RefObject } from 'react';
import {
  Archive,
  CalendarClock,
  CircleAlert,
  FolderPlus,
  Hand,
  LoaderCircle,
  MoreHorizontal,
  PanelLeft,
  Play,
  Search,
  SquarePen,
  X,
} from 'lucide-react';
import type { Computer, ProviderProfile } from '@nesvo/contracts';
import {
  ComputerGlyph,
  ComputerStatus,
} from '@/entities/computer/computer-status';
import { cn } from '@/shared/lib/cn';
import { entityKey } from '@/shared/lib/host-key';
import type { RunningAppsBySession } from '@/features/running-apps/use-running-apps';
import { shortcutKeys } from '@/shared/lib/keyboard-shortcuts';
import { useNow } from '@/shared/lib/use-now';
import {
  sessionFilterLabels,
  sessionProjectLabel,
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
import { List, ListItem } from '@/shared/ui/list';
import { ListRow } from '@/shared/ui/list-row';
import { NavItem } from '@/shared/ui/nav-list';
import { SearchField } from '@/shared/ui/search-field';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { SkeletonList } from '@/shared/ui/skeleton';
import { StatusMessage } from '@/shared/ui/status-message';
import { Text } from '@/shared/ui/text';
import { TopBar } from '@/shared/ui/top-bar';
import { Hint } from '@/shared/ui/tooltip';
import type { MenuAction } from '@/shared/ui/overflow-menu';
import type { NavigationDestination } from '@/widgets/navigation-rail/navigation-destinations';
import { GroupedSessions } from './grouped-sessions';
import type { RowDecoration, SidebarHousekeeping } from './housekeeping';
import { SessionRow, type SessionRowSubsessions } from './session-row';
import { useCollapsedGroups } from './use-collapsed-groups';
import { useSessionBranches, type ReadBranch } from './use-session-branches';

export type { SidebarHousekeeping } from './housekeeping';

type Props = {
  sessions: Session[];
  profilesFor?: (hostId: string) => ProviderProfile[];
  accountLabel?: (session: Session) => string | undefined;
  workflowRuns: WorkflowRun[];
  computers: Computer[];
  destinations: NavigationDestination[];
  selectedId: string;
  unreadKeys?: Set<string>;
  reviewKeys?: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onSearchHistory: (query: string) => void;
  onInbox: () => void;
  onCreate: () => void;
  onCollapse?: () => void;
  collapseToggleRef?: RefObject<HTMLButtonElement | null>;
  header?: ReactNode;
  footerStart?: ReactNode;
  scheduledJobs?: ScheduledJob[];
  navigation?: 'inline' | 'rail';
  readBranch?: ReadBranch;
  runningApps?: RunningAppsBySession;
  housekeeping?: SidebarHousekeeping;
  currentHostId?: string;
  loading?: boolean;
  filter?: SessionFilter;
  filterKeys?: SessionFilterKeys;
  onFilterChange?: (filter: SessionFilter) => void;
  threadActions?: (session: Session) => MenuAction[];
  deleteAction?: (session: Session) => MenuAction | null;
  onCleanUp?: () => void;
  resumableCount?: number;
  onResumeSessions?: () => void;
};

const filterIcons: Record<Exclude<SessionFilter, 'all'>, ReactNode> = {
  'needs-me': <Hand aria-hidden="true" />,
  running: <LoaderCircle aria-hidden="true" />,
  failed: <CircleAlert aria-hidden="true" />,
};

function DestinationItem({
  destination,
}: {
  destination: NavigationDestination;
}) {
  return (
    <NavItem
      tone="sidebar"
      icon={destination.icon}
      selected={destination.selected}
      onClick={destination.onSelect}
      trailing={
        !!destination.count && (
          <Badge
            count={destination.count}
            emphasis="muted"
            aria-label={destination.countLabel}
          />
        )
      }
    >
      {destination.label}
    </NavItem>
  );
}

function FooterDestination({
  destination,
}: {
  destination: NavigationDestination;
}) {
  if (destination.detail)
    return (
      <Hint label={destination.hint ?? destination.label}>
        <Button
          variant="quiet"
          size="sm"
          className="max-w-28 min-w-0 shrink"
          aria-label={destination.label}
          onClick={destination.onSelect}
        >
          {destination.icon}
          <span className="truncate">{destination.detail}</span>
        </Button>
      </Hint>
    );
  return (
    <IconButton
      label={destination.label}
      shortcut={destination.shortcut}
      tone="sidebar"
      onClick={destination.onSelect}
    >
      {destination.icon}
    </IconButton>
  );
}

export function SessionSidebar({
  sessions,
  profilesFor,
  accountLabel,
  workflowRuns,
  computers,
  destinations,
  selectedId,
  unreadKeys,
  reviewKeys,
  onSelect,
  threadActions,
  deleteAction,
  onSearchHistory,
  onCreate,
  onCollapse,
  collapseToggleRef,
  header,
  footerStart,
  scheduledJobs = [],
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
  const isSelected = (session: Session) => selectedId === entityKey(session);
  const placed = (placement: NavigationDestination['placement']) =>
    destinations.filter(destination => destination.placement === placement);
  type RowOptions = {
    child?: boolean;
    subsessions?: SessionRowSubsessions;
    decoration?: RowDecoration;
  };
  const row = (
    session: Session,
    { child = false, subsessions, decoration }: RowOptions = {},
  ) => {
    const key = entityKey(session);
    const computer = computerOf(session);
    const selected = isSelected(session);
    const removal = decoration?.menu ? null : (deleteAction?.(session) ?? null);
    const thread = decoration?.menu ? [] : (threadActions?.(session) ?? []);
    return (
      <SessionRow
        key={key}
        session={session}
        now={now}
        machineName={computer?.name ?? session.hostId}
        offline={computer?.status !== 'connected'}
        run={runOf(session)}
        branch={branchOf(session)}
        runningApps={runningApps?.get(key)}
        accountLabel={accountLabel?.(session)}
        child={child}
        selected={selected}
        unread={!selected && !!unreadKeys?.has(key)}
        awaitsReview={!!reviewKeys?.has(key)}
        needsDecision={!!filterKeys?.['needs-me'].has(key)}
        showMachine={!grouped}
        showPin={organized(session.hostId)}
        actions={
          removal
            ? [
                ...thread,
                ...(thread.length ? ['separator' as const] : []),
                removal,
              ]
            : thread
        }
        decoration={decoration}
        subsessions={subsessions}
        onSelect={onSelect}
      />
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
        subsessions: {
          count: children.length,
          expanded,
          onToggle: () =>
            setChildToggles(previous => ({ ...previous, [key]: !expanded })),
        },
        decoration,
      }),
      ...(expanded
        ? children.flatMap(item =>
            rootWithChildren(item, childDecoration, true, includeAll),
          )
        : []),
    ];
  };
  return (
    <SidebarPanel>
      <TopBar macInset={!!header} className={cn(header && 'justify-between')}>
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
      </TopBar>
      <SidebarInset className="space-y-0.5 pb-2">
        <div className="flex items-center gap-0.5">
          <SearchField
            sidebar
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
            icon={<Search />}
            onClick={() => onSearchHistory(search)}
          >
            Search all history
          </NavItem>
        )}
        {inline &&
          placed('primary').map(destination => (
            <DestinationItem key={destination.id} destination={destination} />
          ))}
      </SidebarInset>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        {housekeeping?.error && (
          <SidebarInset className="mb-1">
            <div className="relative">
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
          </SidebarInset>
        )}
        <SidebarInset asChild className="space-y-1 pb-3">
          <nav aria-label="Sessions">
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
                      leading={
                        <ComputerGlyph remote={computer.id !== 'local'} />
                      }
                      title={computer.name}
                      trailing={
                        <ComputerStatus
                          status={computer.status}
                          hideConnected
                        />
                      }
                      disclosure={!closed ? 'open' : 'closed'}
                      count={
                        closed ? roots.length + jobGroups.length : undefined
                      }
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
                    <List className="flex flex-col gap-0.5">
                      {!organized(computer.id) &&
                        roots.flatMap(root => rootWithChildren(root))}
                      {(() => {
                        const automationRows = jobGroups.map(group => {
                          const expanded =
                            jobToggles[group.key] ??
                            (narrowed ||
                              group.runs.some(
                                session => selectedId === entityKey(session),
                              ));
                          const working = group.runs.some(
                            session =>
                              session.status === 'running' ||
                              session.status === 'stopping',
                          );
                          return (
                            <ListItem key={`automation/${group.key}`}>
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
                                      <Text tone="info" weight="medium">
                                        Working
                                      </Text>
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
                                <List className="flex flex-col gap-0.5">
                                  {group.runs.map(session =>
                                    row(session, { child: true }),
                                  )}
                                </List>
                              )}
                            </ListItem>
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
                    </List>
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
              />
            )}
          </nav>
        </SidebarInset>
      </div>
      {inline && (
        <SidebarInset className="flex h-10 shrink-0 items-center gap-0.5">
          {placed('footer')
            .filter(destination => !destination.detail)
            .map(destination => (
              <FooterDestination
                key={destination.id}
                destination={destination}
              />
            ))}
          {footerStart}
          <div className="min-w-0 flex-1" />
          {placed('footer')
            .filter(destination => !!destination.detail)
            .map(destination => (
              <FooterDestination
                key={destination.id}
                destination={destination}
              />
            ))}
        </SidebarInset>
      )}
    </SidebarPanel>
  );
}
