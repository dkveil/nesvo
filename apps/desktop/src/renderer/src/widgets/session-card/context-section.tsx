import type { SessionContext } from '@nesvo/contracts';
import type { Provider } from '@/entities/session';
import {
  contextPercent,
  formatTokens,
  suggestsCompaction,
} from '@/features/conversation-context/context-fill';
import { MeterRow, MeterRows } from '@/shared/ui/meter-row';
import { Progress } from '@/shared/ui/progress';
import { cardRowProps } from './card-row';

type Props = {
  context: SessionContext | null;
  provider: Provider;
};

export function ContextSection({ context, provider }: Props) {
  if (!context) return null;
  const percent = contextPercent(context);
  const used = formatTokens(context.usedTokens);
  const window = formatTokens(context.windowTokens);
  return (
    <MeterRows aria-label="Context window" className="px-1.5 py-2">
      <MeterRow
        tabIndex={0}
        {...cardRowProps}
        data-context-row=""
        aria-label={`Context window: ${used} of ${window} tokens used (${percent}%), reported by ${provider}`}
        label="Context"
        meter={
          <Progress
            role="meter"
            label="Context window"
            value={percent}
            tone={suggestsCompaction(context) ? 'warning' : 'neutral'}
          />
        }
        value={`${used} / ${window}`}
      />
    </MeterRows>
  );
}
