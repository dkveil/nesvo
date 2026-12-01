import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';
import { ListItem } from '@/shared/ui/list';
import { ListGroup } from '@/shared/ui/list-group';
import { providerLabels } from '@/entities/session/provider-labels';
import { RefreshCw } from 'lucide-react';
import {
  ProviderGlyph,
  providers,
  type ProviderStates,
} from '@/entities/session';
import {
  providerSteps,
  providerSummary,
} from '@/features/provider-setup/provider-steps';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { StatusMessage } from '@/shared/ui/status-message';

type Props = {
  statuses: ProviderStates;
  computerName: string;
  onCheckAgain: () => void;
};

export function ProvidersStep({ statuses, computerName, onCheckAgain }: Props) {
  const checking = providers.some(provider => statuses[provider].loading);
  const missing = providers.some(
    provider => providerSteps(provider, statuses[provider]).length > 0,
  );
  return (
    <div className="space-y-3">
      <ListGroup>
        {providers.map(provider => {
          const state = statuses[provider];
          const summary = providerSummary(provider, state);
          const steps = providerSteps(provider, state);
          return (
            <ListItem
              key={provider}
              aria-label={providerLabels[provider]}
              data-onboarding-provider={provider}
              className="space-y-2 py-2.5"
            >
              <div className="flex items-center gap-2">
                <Text tone="muted" className="flex shrink-0">
                  <ProviderGlyph provider={provider} className="size-4" />
                </Text>
                <Text
                  as="p"
                  size="ui"
                  weight="medium"
                  className="min-w-0 flex-1 truncate"
                >
                  {providerLabels[provider]}
                </Text>
                <StatusMessage tone={summary.tone}>
                  {summary.label}
                </StatusMessage>
              </div>
              {steps.length > 0 && (
                <CodeBlock
                  label={steps
                    .map((step, index) =>
                      index ? step.label.toLowerCase() : step.label,
                    )
                    .join(', then ')}
                  code={steps.map(step => step.code).join('\n')}
                />
              )}
            </ListItem>
          );
        })}
      </ListGroup>
      <div className="flex items-center justify-between gap-3">
        <HelperText id="onboarding-provider-check">
          {checking
            ? 'Wait for the current check to finish.'
            : missing
              ? `Run the commands in a terminal on ${computerName}, then check again. One provider is enough to start.`
              : `Nesvo uses the providers installed on ${computerName} with their existing sign-in.`}
        </HelperText>
        <Button
          variant="outline"
          size="sm"
          disabled={checking}
          aria-busy={checking || undefined}
          aria-describedby={checking ? 'onboarding-provider-check' : undefined}
          onClick={onCheckAgain}
        >
          <RefreshCw className="size-4" />
          {checking ? 'Checking…' : 'Check again'}
        </Button>
      </div>
    </div>
  );
}
