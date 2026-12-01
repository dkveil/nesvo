import {
  Cloud,
  GitBranch,
  GitPullRequest,
  Monitor,
  Pin,
  RadioTower,
} from 'lucide-react';
import type { GitBranch as SessionBranch, RunningApp } from '@nesvo/contracts';
import { entityKey } from '@/shared/lib/host-key';
import { runningAppsSummary } from '@/features/running-apps/running-apps-summary';
import {
  ModeIcon,
  ProviderGlyph,
  sessionLifecycle,
  sessionLifecycleLines,
  sessionProjectLabel,
  type Session,
} from '@/entities/session';
import type { WorkflowRun } from '@/entities/workflow';
import { DisclosureChevron } from '@/shared/ui/disclosure-chevron';
import { IconButton } from '@/shared/ui/icon-button';
import { ListItem } from '@/shared/ui/list';
import { ListRow, ListRowIcon } from '@/shared/ui/list-row';
import {
  ActionContextMenu,
  OverflowMenu,
  type MenuAction,
} from '@/shared/ui/overflow-menu';
import { RelativeTime } from '@/shared/ui/relative-time';
import { Text } from '@/shared/ui/text';
import { Hint } from '@/shared/ui/tooltip';
import { toDropIndicator } from './drop-indicator';
import type { RowDecoration } from './housekeeping';
import { sessionIndicator, type SessionIndicator } from './session-indicator';
import {
  SessionIndicatorDot,
  SessionStatusTooltip,
} from './session-indicator-dot';

const MAX_ROW_LEVEL = 2;

export type SessionRowSubsessions = {
  count: number;
  expanded: boolean;
  onToggle: () => void;
};

type SessionRowProps = {
  session: Session;
  now: number;
  machineName: string;
  offline: boolean;
  run?: WorkflowRun;
  branch?: SessionBranch;
  runningApps?: readonly RunningApp[];
  accountLabel?: string;
  child?: boolean;
  selected?: boolean;
  unread?: boolean;
  awaitsReview?: boolean;
  needsDecision?: boolean;
  showMachine?: boolean;
  showPin?: boolean;
  actions?: MenuAction[];
  decoration?: RowDecoration;
  subsessions?: SessionRowSubsessions;
  onSelect: (key: string) => void;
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
      <Text tone="warning" weight="medium">
        Needs you
      </Text>
    );
  if (indicator.state === 'done') return <span>Done</span>;
  return <RelativeTime at={session.updatedAt} now={now} hint={false} />;
}

function MetaSeparator() {
  return <ListRowIcon aria-hidden="true">·</ListRowIcon>;
}

const branchLabelOf = (branch: SessionBranch | undefined) =>
  branch?.kind === 'branch'
    ? branch.name
    : branch?.kind === 'detached'
      ? branch.sha
      : null;

export function SessionRow({
  session,
  now,
  machineName,
  offline,
  run,
  branch,
  runningApps = [],
  accountLabel,
  child = false,
  selected = false,
  unread = false,
  awaitsReview = false,
  needsDecision = false,
  showMachine = false,
  showPin = false,
  actions = [],
  decoration,
  subsessions,
  onSelect,
}: SessionRowProps) {
  const key = entityKey(session);
  const depth = decoration?.depth ?? 0;
  const directory = sessionProjectLabel(session);
  const branchLabel = branchLabelOf(branch);
  const apps = runningApps.filter(app => app.web === true);
  const renamingField = decoration?.title;
  const indicator = sessionIndicator({
    session,
    run,
    offline,
    awaitsReview,
    needsDecision,
    now,
  });
  const lifecycle = sessionLifecycleLines(sessionLifecycle(session, now));
  const lifecycleId = `session-lifecycle-${key}`;
  const status = (
    <SessionMeta session={session} indicator={indicator} now={now} />
  );
  const fullAccess = session.mode === 'full-access';
  const title = renamingField ?? (
    <Hint label={accountLabel && `Account: ${accountLabel}`}>
      <span className="flex min-w-0 items-center gap-1.5">
        {session.pinned && !child && showPin && (
          <ListRowIcon>
            <Pin aria-label="Pinned" />
          </ListRowIcon>
        )}
        <span className="min-w-0 truncate" title={session.title}>
          {session.title}
        </span>
      </span>
    </Hint>
  );
  const metadata = (
    <span className="flex min-w-0 items-center gap-1">
      <span className="min-w-16 shrink truncate" title={directory}>
        {directory}
      </span>
      {branchLabel && (
        <>
          <MetaSeparator />
          <ListRowIcon>
            <GitBranch aria-hidden="true" />
          </ListRowIcon>
          <Text mono={branch?.kind === 'detached'} className="min-w-8 truncate">
            {branchLabel}
          </Text>
        </>
      )}
      {session.pullRequest && (
        <Text tabular className="flex shrink-0 items-center gap-0.5">
          <ListRowIcon>
            <GitPullRequest aria-hidden="true" />
          </ListRowIcon>
          <span className="sr-only">Pull request</span>#
          {session.pullRequest.number}
        </Text>
      )}
      {showMachine && (
        <>
          <MetaSeparator />
          <ListRowIcon>
            {session.hostId !== 'local' ? (
              <Cloud aria-hidden="true" />
            ) : (
              <Monitor aria-hidden="true" />
            )}
          </ListRowIcon>
          <span className="max-w-20 min-w-0 shrink truncate">
            {machineName}
          </span>
        </>
      )}
      <span className="min-w-0 flex-1" />
      {fullAccess && (
        <Hint label="Full access">
          <Text tone="warning" className="shrink-0">
            <ModeIcon
              mode="full-access"
              className="size-3"
              aria-hidden="true"
            />
          </Text>
        </Hint>
      )}
      {indicator.needsYou && <span className="ml-auto shrink-0">{status}</span>}
      <ListRowIcon>
        <ProviderGlyph provider={session.provider} className="size-3" />
      </ListRowIcon>
    </span>
  );
  const details = apps.length ? (
    <span className="block space-y-0.5">
      {metadata}
      <Text
        data-running-apps=""
        tabular
        className="flex min-w-0 items-center gap-1"
        title={apps.map(app => String(app.port)).join(', ')}
      >
        <ListRowIcon>
          <RadioTower aria-hidden="true" />
        </ListRowIcon>
        <span className="sr-only">Running apps </span>
        {runningAppsSummary(apps)}
      </Text>
    </span>
  ) : (
    metadata
  );
  const toggle = subsessions && subsessions.count > 0 && (
    <IconButton
      label={`${subsessions.expanded ? 'Hide' : 'Show'} ${subsessions.count} subsessions of ${session.title}`}
      size={20}
      tone="sidebar"
      aria-expanded={subsessions.expanded}
      onClick={subsessions.onToggle}
    >
      <DisclosureChevron state={subsessions.expanded ? 'open' : 'closed'} />
    </IconButton>
  );
  return (
    <ListItem className="relative">
      <ActionContextMenu actions={decoration?.contextActions}>
        <ListRow
          tone="sidebar"
          size="sm"
          density={child ? 'tree' : 'two-line'}
          level={Math.min(child ? depth + 1 : depth, MAX_ROW_LEVEL)}
          leading={<SessionIndicatorDot indicator={indicator} />}
          tooltip={
            <SessionStatusTooltip indicator={indicator} lifecycle={lifecycle} />
          }
          unread={unread}
          title={title}
          meta={child || indicator.needsYou ? undefined : status}
          trailing={child ? status : undefined}
          description={child ? undefined : details}
          selected={selected}
          toggle={toggle || undefined}
          actions={
            decoration?.menu ??
            (actions.length > 0 && (
              <OverflowMenu
                label={`Actions for ${session.title}`}
                actions={actions}
              />
            ))
          }
          actionsPlacement="overlay"
          dropIndicator={toDropIndicator(decoration?.indicator)}
          onClick={renamingField ? undefined : () => onSelect(key)}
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
            'aria-label': `${session.title} · ${directory} · ${indicator.label}${indicator.needsYou ? ' · Needs you' : ''}${unread ? ' · Unread' : ''}${accountLabel ? ` · Account: ${accountLabel}` : ''}${fullAccess ? ' · Full access' : ''}`,
          }}
          {...decoration?.item}
        />
      </ActionContextMenu>
      <span id={lifecycleId} className="sr-only">
        {lifecycle.join('. ')}
      </span>
    </ListItem>
  );
}
