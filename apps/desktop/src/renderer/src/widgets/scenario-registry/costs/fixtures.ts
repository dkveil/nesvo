import {
  costBudgetListSchema,
  costReportSchema,
  type CostBudget,
  type CostTotals,
  type ReadCostsInput,
} from '@nesvo/contracts';
import type { FixtureClock } from '../fixtures/fixture-clock';

export const costTotals = (
  overrides: Partial<CostTotals> = {},
): CostTotals => ({
  costUsd: 12.48,
  estimatedCostTurns: 8,
  inputTokens: 82100,
  cachedInputTokens: 53400,
  outputTokens: 7400,
  cacheSavingsUsd: 3.28,
  partialCacheSavings: true,
  turnCount: 14,
  unknownCostTurns: 2,
  ...overrides,
});

const noUsage = costTotals({
  costUsd: null,
  inputTokens: null,
  cachedInputTokens: null,
  outputTokens: null,
  cacheSavingsUsd: null,
  partialCacheSavings: false,
  turnCount: 0,
  estimatedCostTurns: 0,
  unknownCostTurns: 0,
});

export const unpriced = costTotals({
  ...noUsage,
  turnCount: 2,
  unknownCostTurns: 2,
});

const labels = {
  session: 'Audit checkout validation',
  provider: 'Codex',
  model: 'gpt-5.5',
  directory:
    'C:/Users/dev/projects/customer-platform/checkout/packages/checkout-experience/apps/storefront/src/features/checkout/fixtures/shipping-address/form-validation',
  group: 'Checkout',
} satisfies Record<ReadCostsInput['groupBy'], string>;

export const buildCostReport = (
  clock: FixtureClock,
  input: ReadCostsInput,
  id: string,
  variant:
    'normal' | 'empty' | 'unavailable' | 'unpriced' | 'long' | 'reported',
) => {
  const offset = input.range === 'month' ? 29 : input.range === 'week' ? 7 : 0;
  const totals =
    variant === 'empty'
      ? noUsage
      : variant === 'unavailable'
        ? costTotals({
            inputTokens: null,
            cachedInputTokens: null,
            outputTokens: null,
          })
        : variant === 'reported'
          ? costTotals({ estimatedCostTurns: 0 })
          : costTotals();
  return costReportSchema.parse({
    transcripts: { 'Claude Code': 'available', Codex: 'available' },
    totals,
    buckets: Array.from(
      { length: input.range === 'month' ? 25 : input.range === 'week' ? 5 : 1 },
      (_, index) => ({
        date: clock.daysAgo(offset - index).slice(0, 10),
        ...(index % 5 === 3
          ? unpriced
          : index % 5 === 4
            ? noUsage
            : costTotals({ costUsd: [1.32, 4.12, 2.26][index % 5] ?? 2.14 })),
      }),
    ),
    groups:
      variant === 'empty'
        ? []
        : [
            {
              ...totals,
              key: input.groupBy,
              label:
                variant === 'long'
                  ? 'internal-checkout-validation-model-build-2026-11-30-canary-west-europe-with-cached-context'.repeat(
                      3,
                    )
                  : labels[input.groupBy],
            },
          ],
    topSessions:
      variant === 'empty'
        ? []
        : [
            {
              ...(variant === 'unpriced' ? unpriced : totals),
              sessionId: id,
              title: 'Audit checkout validation',
            },
          ],
  });
};

export const buildBudgets = (
  budgets: Array<{ budget: CostBudget; totals: CostTotals }>,
) => costBudgetListSchema.parse({ timeZone: 'UTC', budgets });
