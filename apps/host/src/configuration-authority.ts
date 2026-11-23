import type { ConfigurationTarget, Session } from '@nesvo/contracts';
import type { DatabaseSync } from 'node:sqlite';
import { isAbsolute, relative, sep } from 'node:path';
import { workLaptopRestriction } from '@nesvo/contracts';
import { reportedClaudeModes } from './providers/claude';
import { SessionError, type SessionService } from './sessions/service';
import {
  configurationText,
  ConfigurationRefusal,
  type ConfigurationSlot,
  type ConfigurationWriter,
} from './workflows/configuration-changes';
import type { ConfigurationSnapshot } from './workflows/assistant-change-store';

export function supportsModeProposal(
  session: Pick<
    Session,
    | 'directory'
    | 'role'
    | 'archivedAt'
    | 'workflowRunId'
    | 'workflowStepId'
    | 'scheduledJobId'
    | 'plan'
  >,
  dataDirectory: string,
) {
  const workspace = relative(dataDirectory, session.directory);
  return (
    (isAbsolute(workspace) ||
      workspace === '..' ||
      workspace.startsWith('..' + sep)) &&
    session.role !== 'worker' &&
    !session.archivedAt &&
    !session.workflowRunId &&
    !session.workflowStepId &&
    !session.scheduledJobId &&
    !session.plan
  );
}

export function authorityConfiguration(
  database: DatabaseSync,
  sessions: SessionService,
  dataDirectory: string,
  workLaptopMode: boolean,
  computerId: string,
  desktopProfile: boolean,
  fullAccessEnabled: () => boolean,
  fullAccessSwitch?: FullAccessSwitch,
): ConfigurationWriter {
  const revisions = database.prepare(
    'SELECT revision FROM session_mode_revisions WHERE id = ?',
  );
  return {
    kind: 'database',
    open(target) {
      if (target.area !== 'authority' || workLaptopMode)
        throw new ConfigurationRefusal('unsupported', workLaptopRestriction);
      if (target.subject === 'full-access-switch') {
        if (!fullAccessSwitch || target.id !== computerId)
          throw new ConfigurationRefusal(
            'unavailable',
            'This setting belongs to a different computer.',
          );
        return fullAccessSwitchSlot(fullAccessSwitch, computerId);
      }
      if (target.subject !== 'session-mode') {
        const operation = authorityOperation(
          target,
          sessions,
          dataDirectory,
          computerId,
          desktopProfile,
        );
        const snapshot: ConfigurationSnapshot = {
          identity: target.id,
          label: operation.label,
          dependencies: operation.dependencies,
          version: { type: 'revision', revision: 1 },
          value: null,
        };
        return {
          read: () => snapshot,
          prepare({ draft }, before) {
            if (
              draft?.kind !== 'authority' ||
              typeof draft.value === 'string' ||
              draft.value.kind !== target.subject
            )
              throw new ConfigurationRefusal(
                'invalid-request',
                'Choose an action for this setting.',
              );
            const { value } = draft;
            if ('name' in value && configurationText(value.name) !== value.name)
              throw new ConfigurationRefusal(
                'invalid-request',
                'Choose a name without credential-like text.',
              );
            if (value.kind === 'full-access')
              throw new ConfigurationRefusal(
                'invalid-request',
                'Choose an action for this setting.',
              );
            if (
              value.kind === 'claude-allow-rule' &&
              (value.scope === 'automation') !== !!operation.automation
            )
              throw new ConfigurationRefusal(
                'invalid-request',
                operation.automation
                  ? 'Use the automation scope for a call made by an automation run.'
                  : 'Use the session or project scope for this call.',
              );
            const ownerEffect =
              value.kind === 'claude-allow-rule'
                ? {
                    kind: value.kind,
                    ...operation.approval!,
                    scope: value.scope,
                  }
                : value.kind === 'phone-access'
                  ? { kind: value.kind, action: value.action }
                  : value.kind === 'devices'
                    ? { kind: value.kind }
                    : { kind: 'computers' as const };
            return {
              classification: 'authority',
              after: {
                ...before,
                value: draft,
                ownerEffect,
                version: { type: 'revision', revision: 2 },
              },
            };
          },
          write() {
            throw new ConfigurationRefusal(
              'review-required',
              'Complete the action in its desktop confirmation.',
            );
          },
        };
      }
      const session = sessions.snapshot(target.id);
      const row = revisions.get(target.id);
      if (!session || !row || !supportsModeProposal(session, dataDirectory))
        throw new ConfigurationRefusal(
          'unavailable',
          'Choose an existing operator session that supports a permission change.',
        );
      const revision = Number(row.revision);
      const snapshot: ConfigurationSnapshot = {
        identity: target.id,
        label: configurationText(session.title).slice(0, 160),
        provider: session.provider,
        dependencies: session.provider,
        version: { type: 'revision', revision },
        value: { kind: 'authority', value: session.mode },
      };
      return {
        read: () => snapshot,
        prepare({ draft }, before) {
          if (draft?.kind !== 'authority' || typeof draft.value !== 'string')
            throw new ConfigurationRefusal(
              'invalid-request',
              'Choose a permission mode.',
            );
          if (session.queue.length || session.externalAttachment)
            throw new ConfigurationRefusal(
              'busy',
              'Finish queued work and return the session to Nesvo before changing its mode.',
            );
          if (draft.value === 'full-access') {
            if (
              !fullAccessEnabled() ||
              session.runId ||
              session.status === 'running'
            )
              throw new ConfigurationRefusal(
                'unsupported',
                'Enable Full access in Settings and finish the current turn first.',
              );
            return {
              classification: 'authority',
              after: {
                ...before,
                value: draft,
                version: { type: 'revision', revision: revision + 1 },
                ownerEffect: { kind: 'full-access', sessionId: target.id },
              },
            };
          }
          if (
            session.provider === 'Claude Code' &&
            draft.value !== 'read-only' &&
            !reportedClaudeModes()?.includes(draft.value)
          )
            throw new ConfigurationRefusal(
              'unsupported',
              'Refresh Claude Code capabilities before proposing this permission mode.',
            );
          try {
            if (
              sessions.validateSelection(target.id, { mode: draft.value })
                .selection.mode !== draft.value
            )
              throw new ConfigurationRefusal(
                'invalid-request',
                'The session cannot use this mode.',
              );
          } catch (error) {
            if (!(error instanceof SessionError)) throw error;
            throw new ConfigurationRefusal(
              error.code === 'busy' ? 'busy' : 'invalid-request',
              error.message,
            );
          }
          return {
            classification: 'authority',
            after: {
              ...before,
              value: draft,
              version: { type: 'revision', revision: revision + 1 },
            },
          };
        },
        write({ to, record }) {
          if (
            to.value?.kind !== 'authority' ||
            typeof to.value.value !== 'string'
          )
            throw new ConfigurationRefusal(
              'invalid-request',
              'Choose a permission mode.',
            );
          sessions.changeSelection(
            target.id,
            { mode: to.value.value },
            {
              kind: 'owner',
              via:
                record.change.source.kind === 'device'
                  ? 'configuration-device'
                  : 'desktop',
              sessionId: null,
            },
          );
        },
      };
    },
  };
}

type AuthorityTarget = Extract<ConfigurationTarget, { area: 'authority' }>;

export type FullAccessSwitch = {
  enabled: () => boolean;
  revision: () => number;
  set: (enabled: boolean) => void;
};

function fullAccessSwitchSlot(
  control: FullAccessSwitch,
  computerId: string,
): ConfigurationSlot<void> {
  const read = (): ConfigurationSnapshot => ({
    identity: `full-access-switch:${computerId}`,
    label: 'Allow Full access mode',
    dependencies: computerId,
    version: { type: 'revision', revision: control.revision() },
    value: {
      kind: 'authority',
      value: { kind: 'full-access-switch', enabled: control.enabled() },
    },
  });
  const requested = (value: ConfigurationSnapshot['value']) => {
    if (
      value?.kind !== 'authority' ||
      typeof value.value === 'string' ||
      value.value.kind !== 'full-access-switch'
    )
      throw new ConfigurationRefusal(
        'invalid-request',
        'Choose whether Full access mode is allowed on this computer.',
      );
    return value.value.enabled;
  };
  return {
    read,
    prepare({ draft }, before) {
      const enabled = requested(draft);
      return {
        classification: 'authority',
        after: {
          ...before,
          value: {
            kind: 'authority',
            value: { kind: 'full-access-switch', enabled },
          },
          version: {
            type: 'revision',
            revision:
              (before.version.type === 'revision'
                ? before.version.revision
                : 0) + 1,
          },
        },
      };
    },
    write({ to }) {
      control.set(requested(to.value));
    },
  };
}

function authorityOperation(
  target: AuthorityTarget,
  sessions: SessionService,
  directory: string,
  computerId: string,
  desktopProfile: boolean,
) {
  if (target.subject === 'claude-allow-rule') {
    const matches = sessions.list().flatMap(session => {
      const approval = session.pendingApprovals.find(
        item => item.id === target.id,
      );
      if (
        !session.runId ||
        !approval?.fingerprint ||
        (approval.automation
          ? !approval.automation.rule && !approval.automation.settings.length
          : session.provider !== 'Claude Code' ||
            !approval.allowPattern ||
            !supportsModeProposal(session, directory))
      )
        return [];
      return [
        {
          automation: !!approval.automation,
          approval: {
            sessionId: session.id,
            runId: session.runId,
            requestId: approval.id,
            fingerprint: approval.fingerprint,
          },
        },
      ];
    });
    if (matches.length !== 1)
      throw new ConfigurationRefusal(
        'unavailable',
        'Choose a pending Claude operation with a supported allow rule.',
      );
    const { approval, automation } = matches[0]!;
    return {
      label: automation ? 'Automation allow rule' : 'Claude allow rule',
      dependencies: approval.fingerprint,
      approval,
      automation,
    };
  }
  if (
    target.id !== computerId ||
    (!desktopProfile && target.subject !== 'devices')
  )
    throw new ConfigurationRefusal(
      'unavailable',
      'This action belongs to a different computer.',
    );
  return {
    label:
      target.subject === 'devices'
        ? 'Devices'
        : target.subject === 'phone-access'
          ? 'Phone access'
          : 'Computers',
    dependencies: computerId,
    approval: undefined,
    automation: false,
  };
}
