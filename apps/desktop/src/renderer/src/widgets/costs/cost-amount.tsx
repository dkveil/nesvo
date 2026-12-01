import { formatCost } from '@/shared/lib/format-cost';
import { Hint } from '@/shared/ui/tooltip';
import { Text } from '@/shared/ui/text';
import { formatSpend } from './format-spend';

export function CostAmount({ cost }: { cost: number | null }) {
  const shown = formatSpend(cost);
  const exact = formatCost(cost);
  const amount = <Text tabular>{shown}</Text>;
  return exact === shown || cost === null ? (
    amount
  ) : (
    <Hint label={`Exactly ${exact}`}>{amount}</Hint>
  );
}
