import { ScrollArea } from '@/shared/ui/scroll-area';
import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';
import { Heading } from '@/shared/ui/heading';
import { Separator } from '@/shared/ui/separator';
import { BookOpenCheck } from 'lucide-react';
import { useState } from 'react';
import type { DesktopApi, WorkingRulesReview } from '@nesvo/contracts';
import {
  errorDetail,
  providers,
  providerUsable,
  type Provider,
  type ProviderStates,
} from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { SelectField } from '@/shared/ui/select-field';
import { StatusMessage } from '@/shared/ui/status-message';

type Props = {
  api: Pick<DesktopApi, 'reviewWorkingRules'>;
  directory: string;
  statuses: ProviderStates;
  onSetupAgents: () => void;
};

export function WorkingRules({
  api,
  directory,
  statuses,
  onSetupAgents,
}: Props) {
  const [selected, setSelected] = useState<Provider>();
  const [pending, setPending] = useState(false);
  const [review, setReview] = useState<WorkingRulesReview | null>(null);
  const [error, setError] = useState('');
  const ready = providers.filter(provider =>
    providerUsable(statuses[provider]),
  );
  const provider = selected && ready.includes(selected) ? selected : ready[0];
  const status = provider ? statuses[provider].status : null;
  const model = provider === 'Claude Code' ? 'default' : status?.models[0]?.id;

  const summarize = async () => {
    if (!provider || !model || pending) return;
    setPending(true);
    setError('');
    setReview(null);
    try {
      setReview(await api.reviewWorkingRules({ provider, directory, model }));
    } catch (failure) {
      setError(errorDetail(failure));
    } finally {
      setPending(false);
    }
  };

  return (
    <section aria-label="Bring your working rules" className="space-y-3">
      <Separator />
      <div className="flex items-center gap-2">
        <Text tone="muted" className="flex">
          <BookOpenCheck aria-hidden="true" className="size-4" />
        </Text>
        <Heading>Bring your working rules</Heading>
      </div>
      <HelperText>
        Get a read-only summary of your user and project instruction files from
        an agent. The selected agent receives their text for the summary.
      </HelperText>
      <div className="flex flex-wrap items-center gap-2">
        {provider && (
          <SelectField
            value={provider}
            onValueChange={value =>
              setSelected(providers.find(item => item === value))
            }
            disabled={pending}
            aria-label="Agent for working rules"
            aria-describedby={pending ? 'working-rules-wait' : undefined}
            size="sm"
            fullWidth={false}
            options={ready.map(item => ({ value: item, label: item }))}
          />
        )}
        {provider && model ? (
          <Button
            variant="outline"
            disabled={pending}
            aria-describedby={pending ? 'working-rules-wait' : undefined}
            onClick={() => void summarize()}
          >
            {pending ? 'Summarizing…' : 'Summarize my rules'}
          </Button>
        ) : (
          <Button variant="outline" onClick={onSetupAgents}>
            Set up agents
          </Button>
        )}
        {pending && (
          <StatusMessage id="working-rules-wait" tone="loading">
            Wait for the summary to finish to run another review.
          </StatusMessage>
        )}
      </div>
      {provider && !model && (
        <StatusMessage tone="info">
          Check for an available model in Coding agents.
        </StatusMessage>
      )}
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {review && (
        <ScrollArea
          role="log"
          aria-label="Working rules summary"
          focusable
          className="max-h-36"
        >
          <div className="space-y-2">
            <Separator />
            <Text
              as="p"
              size="ui"
              breakAnywhere
              className="whitespace-pre-wrap"
            >
              {review.summary}
            </Text>
            {review.sources.length > 0 && (
              <HelperText>{review.sources.join(' · ')}</HelperText>
            )}
            {review.limited && (
              <HelperText>
                The review covered a limited set of files or excerpts.
              </HelperText>
            )}
          </div>
        </ScrollArea>
      )}
      <HelperText>
        Nesvo proposes lessons from recorded incidents for review in the Inbox.
        Approved lessons guide matching work.
      </HelperText>
    </section>
  );
}
