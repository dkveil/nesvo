import type {
  AutonomySubject,
  ConfigurationChange,
  GateRuleProposal,
  InboxItem,
  WorktreeRecipeRun,
} from '@nesvo/contracts';
import { decisionId } from './service';
import { approvalRisk, type PendingDecision } from './session-decisions';

export function configurationDecision(
  change: ConfigurationChange,
): PendingDecision[] {
  if (change.status !== 'pending') return [];
  const key = `configuration/${change.id}/${change.revision}`;
  const project =
    'scope' in change.target && change.target.scope.kind === 'project'
      ? change.target.scope.root
      : null;
  return [
    {
      category: 'configuration-change',
      key,
      summary: `${change.operation === 'delete' ? 'Remove' : 'Change'} ${change.label ?? change.target.area}`,
      subject: { project },
      undo: 'Settings › Change history',
      ...(change.classification === 'authority'
        ? { open: 'This change needs your confirmation in the desktop.' }
        : {}),
      request: {
        method: 'decide-config-proposal',
        input: {
          id: change.id,
          revision: change.revision,
          actionId: decisionId(key),
          decision: 'accept',
          confirmAuthority: false,
          reviewRevocation: false,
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
      summary: `Proposed ${proposal.mapping ? 'check command' : 'rule'} for ${proposal.workflow}`,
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

export function inboxItemDecision(
  item: InboxItem,
  subject: AutonomySubject,
): PendingDecision[] {
  if (item.status !== 'pending' || item.action === 'notify') return [];
  return [
    {
      category: 'external-item',
      key: `inbox-item/${item.id}`,
      summary: `${item.binding === 'external' ? 'External item' : 'Rule hold'}: ${item.subject.replace(/\s+/g, ' ').slice(0, 160) || item.sessionTitle}`,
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
      summary: `Worktree setup "${run.recipe.name}"${unreviewed ? ' with a repository script you have not approved' : ''}`,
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
