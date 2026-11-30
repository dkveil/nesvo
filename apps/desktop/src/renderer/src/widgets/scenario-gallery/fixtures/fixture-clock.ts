const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export type FixtureClock = {
  now: number;
  minutesAgo: (minutes: number) => string;
  hoursAgo: (hours: number) => string;
  daysAgo: (days: number) => string;
  minutesAhead: (minutes: number) => string;
};

export const createFixtureClock = (now: number): FixtureClock => {
  const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();
  return {
    now,
    minutesAgo: minutes => iso(-minutes * MINUTE_MS),
    hoursAgo: hours => iso(-hours * HOUR_MS),
    daysAgo: days => iso(-days * DAY_MS),
    minutesAhead: minutes => iso(minutes * MINUTE_MS),
  };
};
