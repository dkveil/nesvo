const FIXTURE_NOW_MS = Date.parse('2026-12-16T10:00:00.000Z');
const MINUTE_MS = 60_000;

export const FIXTURE_NOW = new Date(FIXTURE_NOW_MS).toISOString();

export const minutesAgo = (minutes: number) =>
  new Date(FIXTURE_NOW_MS - minutes * MINUTE_MS).toISOString();
