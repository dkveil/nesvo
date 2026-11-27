import { entityKey } from '@/shared/lib/host-key';
import type { ActionRow } from './decision-rows';

type RuleRow = Extract<ActionRow, { type: 'rule' }>;
type ApprovalRow = Extract<ActionRow, { type: 'approval' }>;

export type DecisionGroup =
  | {
      type: 'group';
      kind: 'launch' | 'external' | 'hold';
      id: string;
      at: string;
      rows: RuleRow[];
    }
  | {
      type: 'group';
      kind: 'approval';
      id: string;
      at: string;
      rows: ApprovalRow[];
    };

export type InboxEntry = ActionRow | DecisionGroup;

const MINIMUM_GROUP_SIZE = 2;

const groupKey = (row: ActionRow): string | null => {
  if (row.type === 'approval') return `approval/${entityKey(row.session)}`;
  if (row.type !== 'rule' || row.item.status !== 'pending') return null;
  const { item } = row;
  if (item.binding === 'external')
    return `external/${item.hostId}/${item.source}`;
  if (!item.sessionId) return null;
  if (item.binding === 'workflow-launch')
    return `launch/${item.hostId}/${item.sessionId}`;
  return item.action === 'hold'
    ? `hold/${item.hostId}/${item.sessionId}/${item.rule.name}`
    : null;
};

export const groupDecisionRows = (rows: ActionRow[]): InboxEntry[] => {
  const members = new Map<string, ActionRow[]>();
  for (const row of rows) {
    const key = groupKey(row);
    if (key) members.set(key, [...(members.get(key) ?? []), row]);
  }
  const placed = new Set<string>();
  const entries: InboxEntry[] = [];
  for (const row of rows) {
    const key = groupKey(row);
    const group = key ? members.get(key)! : [];
    if (!key || group.length < MINIMUM_GROUP_SIZE) {
      entries.push(row);
      continue;
    }
    if (placed.has(key)) continue;
    placed.add(key);
    const kind = key.slice(0, key.indexOf('/')) as DecisionGroup['kind'];
    entries.push({
      type: 'group',
      kind,
      id: `group/${key}`,
      at: row.at,
      rows: group,
    } as DecisionGroup);
  }
  return entries;
};
