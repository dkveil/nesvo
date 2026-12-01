import type { SessionContext } from '@nesvo/contracts';
import type { Provider } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { Progress } from '@/shared/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import type { ConversationAction } from './conversation-actions';
import {
  contextPercent,
  formatTokens,
  suggestsCompaction,
} from './context-fill';
import { Text } from '@/shared/ui/text';

type Props = {
  context: SessionContext | null;
  provider: Provider;
  compact?: Pick<ConversationAction, 'disabled' | 'run'>;
};

const reportedTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

export function ContextMeter({ context, provider, compact }: Props) {
  if (!context || !suggestsCompaction(context)) return null;
  const percent = contextPercent(context);
  return (
    <div className="flex shrink-0 items-center gap-1" data-context-meter="">
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            className="focus-ring flex h-6 items-center gap-1.5 rounded-control px-1.5 text-2xs text-muted-foreground tabular-nums"
          >
            <Progress
              role="meter"
              value={percent}
              label="Context window"
              tone="warning"
              className="w-10"
            />
            {percent}%
          </span>
        </TooltipTrigger>
        <TooltipContent panel side="top">
          <Text weight="medium" tone="default" className="block">
            Context window
          </Text>
          <Text tabular className="block">
            {formatTokens(context.usedTokens)} of{' '}
            {formatTokens(context.windowTokens)} tokens used ({percent}%)
          </Text>
          <Text tone="muted" className="block">
            Reported by {provider} at {reportedTime(context.reportedAt)}
          </Text>
        </TooltipContent>
      </Tooltip>
      {compact && !compact.disabled && (
        <Button type="button" size="xs" variant="ghost" onClick={compact.run}>
          Compact
        </Button>
      )}
    </div>
  );
}
