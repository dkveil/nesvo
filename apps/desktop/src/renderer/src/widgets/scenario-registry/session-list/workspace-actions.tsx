import type { Computer } from '@nesvo/contracts';
import type { Session } from '@/entities/session';
import { createSessionActions } from '@/pages/workspace/shell/session-actions';

const noop = () => undefined;
const always = () => true;
const never = () => false;

export const workspaceActions = (
  computers: Computer[],
  selected: Session | undefined,
) =>
  createSessionActions({
    managedSession: never,
    supportsCompaction: always,
    supportsSessionFork: always,
    supportsResume: always,
    threadActionBusy: never,
    openResume: noop,
    compactSession: async () => false,
    setCompactError: noop,
    setCompactTarget: noop,
    setRestartError: noop,
    setRestartTarget: noop,
    chooseFork: async () => undefined,
    offersFinishAfterMerge: session => !!session.worktree,
    setMergeTarget: noop,
    terminalPending: '',
    store: { computers, hostReady: always, merge: noop },
    setErrors: noop,
    setTerminalCommandError: noop,
    setTerminalCommand: noop,
    setTerminalPending: noop,
    setTerminalNames: noop,
    terminalCommand: null,
    setDeleteTarget: noop,
    browsing: false,
    creating: false,
    selected,
    selectedHostId: selected?.hostId ?? 'local',
    selectedKey: selected?.id ?? '',
    setFinishingWorktree: noop,
  });
