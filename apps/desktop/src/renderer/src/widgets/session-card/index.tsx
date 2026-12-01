import { Text } from '@/shared/ui/text';
import { ListGroup } from '@/shared/ui/list-group';
import {
  useEffect,
  useEffectEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { Computer, GitBranch } from '@nesvo/contracts';
import {
  FolderOpen,
  GitBranch as GitBranchIcon,
  GitFork,
  Monitor,
  Play,
  Server,
  ShieldCheck,
} from 'lucide-react';
import type { WorkflowRun } from '@/entities/workflow';
import type { Session } from '@/entities/session';
import { ComputerStatus } from '@/entities/computer/computer-status';
import { computerStatusLabels } from '@/entities/computer/computer-options';
import { PanelBody } from '@/shared/ui/panel';
import { SidePanel, SidePanelHeader } from '@/shared/ui/side-panel';
import { IconButton } from '@/shared/ui/icon-button';
import { ListRow } from '@/shared/ui/list-row';
import { SectionLabel } from '@/shared/ui/section-label';
import { cardRowProps } from './card-row';
import { CardSection } from './card-section';
import { LifecycleSection } from './lifecycle-section';

export { WorkflowSection } from './workflow-section';
export { UsageSection } from './usage-section';
export { SubsessionsSection } from './subsessions-section';
export { ContextSection } from './context-section';
export { PullRequestSection } from './pull-request-section';

type Props = {
  id: string;
  computer: Computer | undefined;
  connection: 'connecting' | 'ready' | 'unavailable';
  session: Session | null;
  run: WorkflowRun | undefined;
  gitBranch: GitBranch | null;
  pullRequest?: ReactNode;
  workflow: ReactNode;
  workers: ReactNode;
  usage: ReactNode;
  servers?: ReactNode;
  context: ReactNode;
  coordination?: ReactNode;
  changes?: ReactNode;
  onComputers: () => void;
  onFiles: () => void;
  onPermissions?: () => void;
  onRunWorkflow: () => void;
  onClose: () => void;
};

const connectionStatus = (
  connection: Props['connection'],
  computer: Computer | undefined,
): Computer['status'] => {
  if (connection === 'ready') return 'connected';
  if (connection === 'connecting') return 'connecting';
  return computer?.status === 'incompatible' || computer?.status === 'error'
    ? computer.status
    : 'disconnected';
};

const ROW_KEYS = ['ArrowDown', 'ArrowUp', 'Home', 'End'];

const moveBetweenRows = (event: KeyboardEvent<HTMLElement>) => {
  if (
    !ROW_KEYS.includes(event.key) ||
    event.defaultPrevented ||
    !(event.target instanceof Node) ||
    !event.currentTarget.contains(event.target)
  )
    return;
  const rows = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('[data-card-row]'),
  ];
  if (rows.length === 0) return;
  const index = rows.findIndex(row => row === document.activeElement);
  if (index < 0 && event.target !== event.currentTarget) return;
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? rows.length - 1
        : index < 0
          ? 0
          : Math.min(
              Math.max(index + (event.key === 'ArrowDown' ? 1 : -1), 0),
              rows.length - 1,
            );
  event.preventDefault();
  rows[next]?.focus();
};

const isInsideLayer = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest('[role="dialog"], [role="menu"], [role="alertdialog"]');

const branchOf = (
  session: Session | null,
  run: WorkflowRun | undefined,
  gitBranch: GitBranch | null,
) => {
  const worktree = session?.worktree;
  if (worktree)
    return { name: worktree.branch, note: 'Worktree', worktree: true };
  const isolated = run?.isolation?.branch;
  if (isolated) return { name: isolated, note: 'Worktree', worktree: true };
  if (gitBranch?.kind === 'branch')
    return { name: gitBranch.name, note: '', worktree: false };
  if (gitBranch?.kind === 'detached')
    return { name: gitBranch.sha, note: 'Detached', worktree: false };
  return null;
};

export function SessionCard({
  id,
  computer,
  connection,
  session,
  run,
  gitBranch,
  pullRequest,
  workflow,
  workers,
  usage,
  servers,
  context,
  coordination,
  changes,
  onComputers,
  onFiles,
  onPermissions,
  onRunWorkflow,
  onClose,
}: Props) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const escape = (event: globalThis.KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        isInsideLayer(event.target)
      )
        return;
      event.preventDefault();
      close();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, []);
  const name = computer?.name ?? 'Local';
  const HostIcon = computer?.kind === 'ssh' ? Server : Monitor;
  const branch = branchOf(session, run, gitBranch);
  const status = connectionStatus(connection, computer);
  return (
    <SidePanel
      kind="details"
      resizeLabel="Resize session details"
      focusOnOpen
      id={id}
      tabIndex={-1}
      role="complementary"
      aria-label="Session details"
      onKeyDown={moveBetweenRows}
    >
      <SidePanelHeader
        title="Session details"
        closeLabel="Close session details"
        onClose={onClose}
      />
      <PanelBody>
        <ListGroup as="div">
          <CardSection>
            <div className="flex min-w-0 items-center gap-1">
              <ListRow
                className="flex-1"
                leading={<HostIcon />}
                title={<Text tone="muted">{name}</Text>}
                trailing={<ComputerStatus status={status} hideConnected />}
                mainProps={{
                  ...cardRowProps,
                  'aria-label': `Computer: ${name}, ${computerStatusLabels[status]}`,
                }}
                onClick={onComputers}
              />
              {session && (
                <IconButton
                  size={24}
                  label={`Browse files in ${session.directory}`}
                  className="mr-1"
                  onClick={onFiles}
                >
                  <FolderOpen />
                </IconButton>
              )}
            </div>
          </CardSection>
          {branch && (
            <CardSection
              aria-label={`${branch.note ? `${branch.note} branch` : 'Git branch'}: ${branch.name}`}
              role="group"
              data-session-branch={branch.name}
            >
              <ListRow
                leading={branch.worktree ? <GitFork /> : <GitBranchIcon />}
                title={
                  <Text mono={branch.note === 'Detached'}>{branch.name}</Text>
                }
                trailing={branch.note}
              />
            </CardSection>
          )}
          {coordination}
          {session && <LifecycleSection session={session} />}
          {pullRequest}
          {changes && (
            <CardSection data-session-changes-section>{changes}</CardSection>
          )}
          {session && (
            <CardSection data-session-workflow-section>
              <SectionLabel
                inset
                as="h2"
                action={
                  <Text
                    size="2xs"
                    tone="muted"
                    className="min-w-0 truncate"
                    data-assigned-workflow={session.workflow?.name ?? ''}
                  >
                    {session.workflow
                      ? `${session.workflow.name} · ${session.workflow.root === 'project' ? 'Project' : 'Global'}`
                      : 'None'}
                  </Text>
                }
              >
                Workflow
              </SectionLabel>
              <ListRow
                leading={<Play />}
                title="Run workflow"
                disabled={
                  !session.workflow ||
                  session.status === 'running' ||
                  session.status === 'stopping'
                }
                mainProps={cardRowProps}
                onClick={onRunWorkflow}
              />
            </CardSection>
          )}
          {workflow}
          {workers}
          {usage}
          {servers && <div className="px-2 py-1">{servers}</div>}
          {context}
          {onPermissions && (
            <CardSection>
              <ListRow
                leading={<ShieldCheck />}
                title="Allow rules"
                mainProps={cardRowProps}
                onClick={onPermissions}
              />
            </CardSection>
          )}
        </ListGroup>
      </PanelBody>
    </SidePanel>
  );
}
