import { ALLOW_WORKFLOW_LAUNCH_ALWAYS } from '@nesvo/contracts';
import type { HostedInboxItem, InboxItemDecision } from './use-inbox-items';

export type InboxRuleAction = {
  label: string;
  decision: Pick<InboxItemDecision, 'decision' | 'option'>;
  takesNote: boolean;
};

export const VISIBLE_INBOX_RULE_ACTIONS = 2;

export const inboxRuleActions = (item: HostedInboxItem): InboxRuleAction[] => {
  if (item.status !== 'pending') return [];
  const external = item.binding === 'external';
  if (item.action === 'hold') {
    const launch =
      item.binding === 'workflow-launch' &&
      item.options.includes(ALLOW_WORKFLOW_LAUNCH_ALWAYS);
    return [
      {
        label: launch ? 'Allow once' : 'Approve',
        decision: { decision: 'approve' },
        takesNote: true,
      },
      ...(launch
        ? [
            {
              label: 'Always allow',
              decision: {
                decision: 'approve' as const,
                option: ALLOW_WORKFLOW_LAUNCH_ALWAYS,
              },
              takesNote: true,
            },
          ]
        : []),
      { label: 'Decline', decision: { decision: 'decline' }, takesNote: true },
    ];
  }
  const answers =
    item.action === 'ask'
      ? item.options.map(option => ({
          label:
            external && /^(approve|reject)$/u.test(option)
              ? option[0]!.toUpperCase() + option.slice(1)
              : option,
          decision: { decision: 'answer' as const, option },
          takesNote: external,
        }))
      : [];
  return external
    ? answers
    : [
        ...answers,
        {
          label: 'Dismiss',
          decision: { decision: 'dismiss' },
          takesNote: false,
        },
      ];
};

export const inboxRuleNoteName = (item: HostedInboxItem) =>
  item.binding === 'external' ? 'comment' : 'note';

export const inboxRuleDecision = (
  action: InboxRuleAction,
  note: string | null | undefined,
  via: InboxItemDecision['via'] = 'desktop',
): InboxItemDecision => ({
  ...action.decision,
  via,
  ...(action.takesNote && note?.trim() ? { note: note.trim() } : {}),
});
