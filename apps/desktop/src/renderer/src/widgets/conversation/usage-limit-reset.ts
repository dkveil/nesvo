const uiLocale = 'en';
const DAY_MS = 86_400_000;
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

export function showsCountdown(resetsAt: string, now: number) {
  const remaining = Date.parse(resetsAt) - now;
  return remaining > 0 && remaining <= RELATIVE_LIMIT_MS;
}
