const uiLocale = 'en';
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const RELATIVE_LIMIT_MS = 30 * DAY_MS;

const timeFormat = new Intl.DateTimeFormat(uiLocale, { timeStyle: 'short' });
const dateTimeFormat = new Intl.DateTimeFormat(uiLocale, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function resetPending(resetsAt: string | undefined, now: number) {
  return !!resetsAt && Date.parse(resetsAt) > now;
}

export function formatResetTime(resetsAt: string, now: number) {
  const reset = new Date(resetsAt);
  const sameDay = reset.toDateString() === new Date(now).toDateString();
  return (sameDay ? timeFormat : dateTimeFormat).format(reset);
}

export function formatTimeUntil(resetsAt: string, now: number) {
  const remaining = Date.parse(resetsAt) - now;
  if (remaining > RELATIVE_LIMIT_MS) return '';
  if (remaining < MINUTE_MS) return 'in under a minute';
  if (remaining < HOUR_MS) return `in ${Math.round(remaining / MINUTE_MS)}m`;
  if (remaining < DAY_MS) return `in ${Math.round(remaining / HOUR_MS)}h`;
  return `in ${Math.round(remaining / DAY_MS)}d`;
}
