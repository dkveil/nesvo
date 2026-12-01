import { ListItem } from '@/shared/ui/list';
import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';
import { ListGroup } from '@/shared/ui/list-group';
import { providerLabels } from '@/entities/session/provider-labels';
import { RefreshCw, TerminalSquare } from 'lucide-react';
import {
  ProviderGlyph,
  providers,
  type ProviderStates,
} from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { EmptyState } from '@/shared/ui/empty-state';
import { StatusMessage } from '@/shared/ui/status-message';
import { providerSteps, providerSummary } from './provider-steps';

type ProviderSetupProps = {
  statuses: ProviderStates;
  computerName: string;
  onCheckAgain: () => void;
};

export function ProviderSetup({
  statuses,
  computerName,
  onCheckAgain,
}: ProviderSetupProps) {
  const checking = providers.some(provider => statuses[provider].loading);
  return (
    <section
      aria-label="Coding agent setup"
      data-provider-setup
      className="space-y-4"
    >
      <EmptyState
        size="sm"
        icon={TerminalSquare}
        title="Set up a coding agent"
        description={`Nesvo runs the Claude Code or Codex already installed on ${computerName} with its existing sign-in. Run these commands in a terminal on ${computerName}, then check again.`}
        className="py-0"
        action={
          <Button
            variant="outline"
            size="md"
            disabled={checking}
            aria-busy={checking || undefined}
            onClick={onCheckAgain}
          >
            <RefreshCw />
            {checking ? 'Checking…' : 'Check again'}
          </Button>
        }
      />
      <ListGroup>
        {providers.map(provider => {
          const state = statuses[provider];
          const summary = providerSummary(provider, state);
          const steps = providerSteps(provider, state);
          return (
            <ListItem
              key={provider}
              aria-label={providerLabels[provider]}
              data-provider-setup-item={provider}
              className="space-y-2.5 py-3"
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
              </div>
              <StatusMessage tone={summary.tone}>{summary.label}</StatusMessage>
              {state.error && <HelperText>{state.error}</HelperText>}
              {!state.error &&
                state.status?.detail &&
                state.status.status !== 'missing' && (
                  <HelperText className="line-clamp-3 whitespace-pre-wrap">
                    {state.status.detail}
                  </HelperText>
                )}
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
    </section>
  );
}
