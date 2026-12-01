const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export function formatRelativeTime(isoDate: string, now: number) {
  const elapsed = now - Date.parse(isoDate);
  if (!Number.isFinite(elapsed)) return '';
  if (elapsed < MINUTE_MS) return 'now';
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)}m`;
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)}h`;
  return `${Math.floor(elapsed / DAY_MS)}d`;
}

export function formatCountdown(isoDate: string, now: number) {
  const minutes = Math.ceil((Date.parse(isoDate) - now) / MINUTE_MS);
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  if (minutes < 2) return 'in under a minute';
  const days = Math.floor(minutes / (DAY_MS / MINUTE_MS));
  const hours = Math.floor(minutes / (HOUR_MS / MINUTE_MS)) % 24;
  const rest = minutes % 60;
  if (days) return `in ${days}d${hours ? ` ${hours}h` : ''}`;
  if (hours) return `in ${hours}h${rest ? ` ${rest}m` : ''}`;
  return `in ${rest}m`;
}
