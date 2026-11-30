import type { AssistantChange } from '@nesvo/contracts';

const samePlace = (left: string, right: string) =>
  left.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase() ===
  right.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

export const assistantAddedNames = (
  changes: AssistantChange[],
  kind: AssistantChange['kind'],
  directory: string,
) =>
  changes
    .filter(
      change =>
        change.status === 'applied' &&
        change.kind === kind &&
        change.op === 'create' &&
        change.target.type === 'definition' &&
        samePlace(change.directory, directory),
    )
    .map(change =>
      change.target.type === 'definition' ? change.target.name : '',
    );
