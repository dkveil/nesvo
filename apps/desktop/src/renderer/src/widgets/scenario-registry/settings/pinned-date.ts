import type { GlobalOverride } from './scoped-globals';

const createPinnedDate = (now: number): DateConstructor => {
  const SystemDate = globalThis.Date;
  class PinnedDate extends SystemDate {
    constructor(...values: unknown[]) {
      super(...((values.length ? values : [now]) as [number]));
    }

    static override now() {
      return now;
    }
  }
  return PinnedDate as DateConstructor;
};

export const pinnedDate = (now: number): GlobalOverride => ({
  target: globalThis,
  key: 'Date',
  value: createPinnedDate(now),
});
