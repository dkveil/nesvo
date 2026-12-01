import type { CostPeriod, CostReport } from '@nesvo/contracts';
import { formatCost } from '@/shared/lib/format-cost';
import { BarChart } from '@/shared/ui/bar-chart';
import { formatSpend } from './format-spend';
import { costCoverage } from './labels';

type Bucket = CostReport['buckets'][number];
type Slot = { date: string; bucket?: Bucket };

const DAY_MS = 86_400_000;
const WEEK_DAYS = 7;
const MONTH_TICK_DAYS = 7;

const dayLabel = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const weekdayLabel = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  timeZone: 'UTC',
});

function periodDays(range: CostPeriod, first: Date): number {
  if (range === 'week') return WEEK_DAYS;
  if (range === 'month')
    return new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
  return 1;
}

function periodSlots(range: CostPeriod, buckets: Bucket[]): Slot[] {
  const first = new Date(buckets[0]!.date);
  const length = Math.max(buckets.length, periodDays(range, first));
  return Array.from({ length }, (_, index) => ({
    date: new Date(first.getTime() + index * DAY_MS).toISOString().slice(0, 10),
    bucket: buckets[index],
  }));
}

function axisLabel(range: CostPeriod, date: Date, index: number) {
  if (range === 'week') return weekdayLabel.format(date);
  if (range === 'month' && index % MONTH_TICK_DAYS !== 0) return '';
  return dayLabel.format(date);
}

function describe(date: string, bucket: Bucket) {
  const day = dayLabel.format(new Date(date));
  return bucket.turnCount
    ? `${day} · ${formatCost(bucket.costUsd)} · ${costCoverage(bucket)}`
    : `${day} · No usage`;
}

function barValue(bucket?: Bucket) {
  if (!bucket) return undefined;
  if (bucket.costUsd === null) return bucket.turnCount ? null : 0;
  return bucket.costUsd;
}

export function CostChart({
  range,
  buckets,
}: {
  range: CostPeriod;
  buckets: CostReport['buckets'];
}) {
  const slots = periodSlots(range, buckets);
  const first = dayLabel.format(new Date(slots[0]!.date));
  const last = dayLabel.format(new Date(slots.at(-1)!.date));
  return (
    <BarChart
      aria-label="Transcript cost by date"
      caption={first === last ? first : `${first} to ${last}`}
      captionHidden
      title="Daily cost"
      formatValue={formatSpend}
      bars={slots.map(({ date, bucket }, index) => ({
        key: date,
        value: barValue(bucket),
        label: bucket ? describe(date, bucket) : undefined,
        tick: axisLabel(range, new Date(date), index),
      }))}
    />
  );
}
