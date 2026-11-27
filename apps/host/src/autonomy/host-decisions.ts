import type {
  AutonomySubject,
  ConfigurationChange,
  ConfigurationValue,
  CoordinatorWakeState,
  GateRuleProposal,
  InboxItem,
  Lesson,
  ScheduledJob,
  WorktreeRecipeRun,
} from '@nesvo/contracts';
import { permissionProject } from '../sessions/claude-autonomy';
import { surroundingsRequests } from '../surroundings-auto-decisions';
import { decisionId } from './service';
import { approvalRisk, type PendingDecision } from './session-decisions';
import { checkForSeam } from './seam';

const actor = (source: ConfigurationChange['source']) =>
  source.kind === 'device'
    ? `the device ${source.name}`
    : source.kind === 'assistant'
      ? 'the assistant'
      : source.kind === 'system'
        ? 'the setup profile'
        : 'you';

export function automationDefinitionDecision(
  job: ScheduledJob,
  runId: string,
  hash: string,
): PendingDecision {
  const full = job.mode === 'full-access';
  const { anyGitCommand, forcePush, pushDefaultBranch } = job.permissions;
  const destructive = job.rules.some(
    rule =>
      rule.tool === 'Bash' &&
      approvalRisk({ kind: 'command', detail: rule.pattern }, job.directory) ===
        'destructive',
  );
  return {
    category: full ? 'automation-full-access' : 'automation-definition',
    key: `automation-definition/${job.id}/${runId}/${hash}`,
    summary: `Approved the definition for ${job.name}`,
    more: `Definition hash: ${hash}`,
    subject: {
      automationId: job.id,
      project: job.directory ? permissionProject(job.directory) : null,
      workflow: job.workflow?.name ?? null,
    },
    risk:
      full || anyGitCommand || forcePush || pushDefaultBranch || destructive
        ? 'escalated'
        : 'normal',
  };
}

export function configurationDecision(
  change: ConfigurationChange,
  profileLayer: (key: string) => 'machine' | 'shared' | 'entry' | null,
  draft: ConfigurationValue | null,
): PendingDecision[] {
  if (change.status !== 'pending') return [];
  const key = `configuration/${change.id}/${change.revision}`;
  const project =
    'scope' in change.target && change.target.scope.kind === 'project'
      ? change.target.scope.root
      : null;
  const name = change.label ?? change.target.area;
  const review =
    change.target.area === 'setup-review'
      ? profileLayer(change.target.id)
      : undefined;
  const authority = change.classification === 'authority';
  const surroundings = surroundingsRequests(change, draft);
  const primary = surroundings.at(-1);
  const category =
    primary?.category ??
    (authority && change.target.area === 'launch-policy'
      ? change.target.key === 'workflows'
        ? 'launch-policy-change'
        : 'launch-limit-change'
      : review === undefined
        ? 'configuration-change'
        : 'profile-authority');
  const needsRelatedApproval = surroundings.slice(0, -1).some(
    request =>
      checkForSeam({
        category: request.category,
        key,
        summary: name,
        scope: { project },
        risk: request.risk === 'authority' ? 'escalated' : 'normal',
      }) !== 'allow',
  );
  return [
    {
      category,
      key,
      summary:
        review === undefined
          ? `${change.operation === 'delete' ? 'Removed' : 'Applied a change to'} ${name}`
          : `Approved the profile entry ${name}`,
      more: `Proposed by ${actor(change.source)}${authority ? '. This changes authority.' : ''}\n${change.diff.text}`,
      subject: { project },
      risk: primary
        ? primary.risk === 'authority'
          ? 'escalated'
          : 'normal'
        : review === undefined
          ? authority
            ? 'escalated'
            : 'normal'
          : review === 'machine'
            ? 'normal'
            : 'escalated',
      undo: 'Settings › Change history',
      ...(change.ownerEffect
        ? { open: 'This change needs details only you can supply.' }
        : needsRelatedApproval
          ? {
              open: 'Another decision category requires confirmation for this change.',
            }
          : {}),
      request: {
        method: 'decide-config-proposal',
        input: {
          id: change.id,
          revision: change.revision,
          actionId: decisionId(key),
          decision: 'accept',
          confirmAuthority: authority,
          reviewRevocation: false,
          ...(change.sessionMode
            ? {
                confirmSessionMode: {
                  sessionId: change.sessionMode.sessionId,
                  modeRevision: change.sessionMode.modeRevision,
                  from: change.sessionMode.from,
                  to: change.sessionMode.to,
                },
              }
            : {}),
        },
      },
    },
  ];
}

export function gateRuleDecision(
  proposal: GateRuleProposal,
  subject: AutonomySubject,
): PendingDecision[] {
  if (proposal.status !== 'pending') return [];
  const key = `gate-rule/${proposal.id}/${proposal.revision}`;
  return [
    {
      category: 'gate-proposal',
      key,
      summary: `Accepted a proposed ${proposal.mapping ? 'check command' : 'rule'}`,
      more: `${proposal.workflow}${proposal.mapping ? `\n${proposal.mapping.command}` : ''}`,
      subject: { ...subject, workflow: proposal.workflow },
      risk: proposal.mapping
        ? approvalRisk(
            { kind: 'command', detail: proposal.mapping.command },
            subject.project ?? '.',
          )
        : 'normal',
      undo: 'Settings › Change history',
      request: {
        method: 'gate-rules',
        input: {
          action: 'decide',
          decision: {
            proposalId: proposal.id,
            revision: proposal.revision,
            decisionId: decisionId(key),
            action: 'accept',
          },
        },
      },
    },
  ];
}

export function lessonDecision(lesson: Lesson): PendingDecision[] {
  if (lesson.state !== 'proposed') return [];
  return [
    {
      category: 'gate-proposal',
      key: `lesson/${lesson.key}/${lesson.version}`,
      summary: 'Approved a proposed lesson',
      more: lesson.description,
      subject: { project: lesson.project },
      undo: 'Settings › Lessons',
      request: {
        method: 'decide-lesson',
        input: {
          key: lesson.key,
          expectedVersion: lesson.version,
          decision: 'approve',
        },
      },
    },
  ];
}

export function inboxItemDecision(
  item: InboxItem,
  subject: AutonomySubject,
): PendingDecision[] {
  if (item.status !== 'pending' || item.action === 'notify') return [];
  return [
    {
      category: 'external-item',
      key: `inbox-item/${item.id}`,
      summary:
        item.binding === 'external'
          ? 'Answered an external item'
          : 'Released a rule hold',
      more: item.subject || item.sessionTitle,
      subject,
      ...(item.binding === 'external'
        ? { open: 'Items posted from outside Nesvo always wait for you.' }
        : item.options.length
          ? { open: 'This item needs a choice only you can make.' }
          : {}),
      request: {
        method: 'decide-inbox-item',
        input: { itemId: item.id, decision: 'approve', via: 'desktop' },
      },
    },
  ];
}

export function recipeDecision(
  run: WorktreeRecipeRun,
  subject: AutonomySubject,
): PendingDecision[] {
  if (run.status !== 'needs-approval' || !run.sessionId || run.released)
    return [];
  const script = run.repositoryScript;
  const unreviewed = !!script && !script.approved;
  return [
    {
      category: 'definition-approval',
      key: `recipe/${run.sessionId}/${run.recipe.sha256}/${script?.sha256 ?? 'none'}`,
      summary: `Approved worktree setup "${run.recipe.name}"`,
      more: unreviewed
        ? 'Includes a repository script nobody had approved.'
        : null,
      subject,
      risk: unreviewed ? 'escalated' : 'normal',
      answer: 'Approve this exact recipe',
      request: {
        method: 'decide-session-worktree-recipe',
        input: {
          sessionId: run.sessionId,
          decision: 'approve',
          sha256: run.recipe.sha256,
        },
      },
    },
  ];
}

export function wakeDeliveryDecision(
  state: CoordinatorWakeState,
  subject: AutonomySubject,
): PendingDecision[] {
  const { sessionId, batchId } = state;
  if (!sessionId || !batchId || !state.continueRequired || !state.pending)
    return [];
  const key = `recovery/wake/${sessionId}/${batchId}`;
  return [
    {
      category: 'recovery-continue',
      key,
      summary: 'Delivered updates the restart had held back',
      more: `${state.pending} ${state.pending === 1 ? 'update' : 'updates'} from child sessions`,
      subject,
      fresh: true,
      request: {
        method: 'continue-coordinator-delivery',
        input: { sessionId, batchId, messageId: decisionId(key) },
      },
    },
  ];
}
