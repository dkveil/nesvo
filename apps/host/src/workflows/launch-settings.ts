import {
  withWorkflowLaunchEntry,
  workflowLaunchFolderKey,
  type ConfigurationTarget,
  type ConfigurationValue,
  type CoordinatorPolicy,
  type SaveWorkflowLaunchPolicyInput,
  type WorkflowLaunchPolicy,
  type WorkflowLaunchPolicyState,
  type WorkflowLaunchRequest,
} from '@nesvo/contracts';
import type { SessionControlStore } from '../session-control/store';
import { SessionError } from '../sessions/session-error';
import {
  ConfigurationRefusal,
  revisionedSlot,
  type ConfigurationChanges,
  type ConfigurationPrincipal,
  type ConfigurationWriter,
} from './configuration-changes';
import type { LaunchDecisionResolver } from './launch-decisions';
import { deterministicId } from './runner';

const CASE_SENSITIVE_FOLDERS = process.platform === 'linux';
const WORKFLOWS_TARGET = {
  area: 'launch-policy',
  key: 'workflows',
} as const satisfies ConfigurationTarget;

export const launchPolicyTargets: ConfigurationTarget[] = [
  WORKFLOWS_TARGET,
  { area: 'launch-policy', key: 'limits' },
];

const grants = (policy: WorkflowLaunchPolicy) =>
  new Set(
    policy.entries.flatMap(entry =>
      entry.modes.map(mode =>
        JSON.stringify([
          entry.workflow,
          workflowLaunchFolderKey(entry.folder, CASE_SENSITIVE_FOLDERS),
          mode,
        ]),
      ),
    ),
  );

const widensPolicy = (
  before: WorkflowLaunchPolicy,
  after: WorkflowLaunchPolicy,
) => {
  const known = grants(before);
  return [...grants(after)].some(grant => !known.has(grant));
};

type LaunchStore = Pick<
  SessionControlStore,
  'launchPolicy' | 'saveLaunchPolicy' | 'policyRevision'
>;

export function launchPolicyConfiguration(ports: {
  store: LaunchStore;
  policy: () => CoordinatorPolicy;
  savePolicy: (policy: CoordinatorPolicy) => CoordinatorPolicy;
  decide: LaunchDecisionResolver;
}): ConfigurationWriter {
  const mismatch = () =>
    new ConfigurationRefusal(
      'invalid-request',
      'The value does not match the launch policy target.',
    );
  return {
    kind: 'database',
    open: target => {
      if (target.area !== 'launch-policy') throw mismatch();
      if (target.key === 'workflows')
        return revisionedSlot(
          'launch-policy:workflows',
          () => {
            const { policy, revision } = ports.store.launchPolicy();
            return { value: { kind: 'launch-policy', value: policy }, revision };
          },
          value => {
            if (value.kind !== 'launch-policy') throw mismatch();
            ports.store.saveLaunchPolicy(value.value);
          },
          (before, after) =>
            after.kind === 'launch-policy' &&
            widensPolicy(
              before?.kind === 'launch-policy' ? before.value : { entries: [] },
              after.value,
            )
              ? ports.decide({
                  category: 'launch-policy-change',
                  scope: { key: 'workflows' },
                  risk: 'authority',
                }) === 'allow'
                ? 'direct'
                : 'authority'
              : 'review',
        );
      const limits = (): ConfigurationValue => {
        const { groupSize, nested } = ports.policy();
        return { kind: 'launch-limits', value: { groupSize, nested } };
      };
      return revisionedSlot(
        'launch-policy:limits',
        () => ({ value: limits(), revision: ports.store.policyRevision() }),
        value => {
          if (value.kind !== 'launch-limits') throw mismatch();
          try {
            ports.savePolicy({ ...ports.policy(), ...value.value });
          } catch (error) {
            throw new ConfigurationRefusal(
              'invalid-request',
              error instanceof SessionError
                ? error.message
                : 'The coordinator limits could not be saved.',
            );
          }
        },
        (before, after) =>
          before?.kind === 'launch-limits' &&
          after.kind === 'launch-limits' &&
          (after.value.groupSize > before.value.groupSize ||
            (after.value.nested && !before.value.nested))
            ? ports.decide({
                category: 'launch-limit-change',
                scope: { key: 'limits' },
                risk: 'authority',
              }) === 'allow'
              ? 'direct'
              : 'authority'
            : 'review',
      );
    },
  };
}

export class WorkflowLaunchSettings {
  constructor(
    private readonly store: LaunchStore,
    private readonly configuration: Pick<
      ConfigurationChanges,
      'submit' | 'decide'
    >,
    private readonly owner: ConfigurationPrincipal,
  ) {}

  read(): WorkflowLaunchPolicyState {
    return this.store.launchPolicy();
  }

  async save(input: SaveWorkflowLaunchPolicyInput) {
    const { receipt } = await this.configuration.submit(this.owner, 'propose', {
      actionId: input.actionId,
      target: WORKFLOWS_TARGET,
      operation: 'update',
      baseVersion: { type: 'revision', revision: input.expectedRevision },
      draft: { kind: 'launch-policy', value: input.policy },
    });
    if (receipt.status === 'pending')
      await this.configuration.decide({
        id: receipt.id,
        revision: receipt.revision,
        actionId: deterministicId('workflow-launch-accept:' + input.actionId),
        decision: 'accept',
        confirmAuthority: true,
        reviewRevocation: false,
      });
    return this.read();
  }

  async remember(request: WorkflowLaunchRequest, key: string): Promise<void> {
    if (/[*?]/.test(request.folder))
      throw new ConfigurationRefusal(
        'invalid-request',
        'The folder name contains a wildcard character. Add this launch by hand in Settings › Session control › Workflow launches.',
      );
    const { policy, revision } = this.read();
    const next = withWorkflowLaunchEntry(
      policy,
      request,
      CASE_SENSITIVE_FOLDERS,
    );
    if (next === policy) return;
    await this.save({
      actionId: deterministicId('workflow-launch-remember:' + key),
      expectedRevision: revision,
      policy: next,
    });
  }
}
