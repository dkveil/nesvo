import type { GlobalOverride } from './scoped-globals';

export const clipboardWith = (
  writeText: () => Promise<void>,
): GlobalOverride => ({
  target: navigator,
  key: 'clipboard',
  value: { writeText },
});
