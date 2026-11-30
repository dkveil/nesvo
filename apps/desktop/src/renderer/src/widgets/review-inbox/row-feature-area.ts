import type { FeatureAreaId } from '@nesvo/contracts';
import type { ActionRow } from './decision-rows';

const rowAreas: Partial<Record<ActionRow['type'], FeatureAreaId>> = {
  'gate-rule-proposal': 'lessons-gate-rules',
  'workflow-gate': 'workflows',
  question: 'workflows',
  automation: 'automations',
  delegation: 'subsessions',
  parent: 'subsessions',
  'coordinator-wait': 'subsessions',
  steering: 'subsessions',
  rule: 'external-messages',
};

export const rowFeatureArea = (row: ActionRow) =>
  row.type === 'rule' && row.item.binding === 'workflow-launch'
    ? 'workflows'
    : rowAreas[row.type];
