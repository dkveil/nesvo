import { useState } from 'react';
import { activityLabel, type SubsessionOverview } from '@nesvo/contracts';
import type { Session } from '@/entities/session';
import { SubsessionRow } from '@/entities/session/subsession-row';
import { entityKey } from '@/shared/lib/host-key';
import { useNow } from '@/shared/lib/use-now';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverAnchor, PopoverContent } from '@/shared/ui/popover';
import { SectionLabel } from '@/shared/ui/section-label';
import { StatusDot } from '@/shared/ui/status-dot';
import { StatusMessage } from '@/shared/ui/status-message';
import { Text } from '@/shared/ui/text';
import { List, ListItem } from '@/shared/ui/list';

type SubsessionBarProps = {
  overview: SubsessionOverview<Session>;
  parentDirectory: string;
  connected: boolean;
  onStopChild: (session: Session) => void;
  onOpen: (key: string) => void;
};

const ELAPSED_TICK_MS = 1000;

export function SubsessionBar({
  overview,
  parentDirectory,
  connected,
  onStopChild,
  onOpen,
}: SubsessionBarProps) {
  const [open, setOpen] = useState(false);
  const now = useNow(ELAPSED_TICK_MS);
  if (!overview.visible) return null;
  const { entries, running, commands } = overview;
  const label = activityLabel(running, commands);
  const hasChildren = entries.length > 0;
  const content = (
    <>
      <StatusDot tone="info" variant="spinner" />
      <Text tabular className="truncate" aria-live="polite">
        {label}
      </Text>
    </>
  );
  return (
    <Popover open={open && hasChildren} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div data-subsession-bar="" className="flex min-w-0 px-1">
          {hasChildren ? (
            <Button
              type="button"
              variant="quiet"
              size="xs"
              className="min-w-0 justify-start"
              aria-label={`${label}, show agents`}
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => setOpen(value => !value)}
            >
              {content}
            </Button>
          ) : (
            <StatusMessage tone="loading" layout="compact">
              <Text size="xs" tabular>
                {label}
              </Text>
            </StatusMessage>
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent
        side="top"
        align="start"
        size="trigger"
        surface="solid"
        padding="sm"
        scroll
        aria-label="Agents"
      >
        <SectionLabel inset as="h2" count={entries.length}>
          Agents
        </SectionLabel>
        <List className="space-y-px">
          {entries.map(entry => (
            <ListItem key={entityKey(entry.session)}>
              <SubsessionRow
                entry={entry}
                now={now}
                parentDirectory={parentDirectory}
                stopDisabled={!connected}
                onOpen={() => {
                  setOpen(false);
                  onOpen(entityKey(entry.session));
                }}
                onStop={() => onStopChild(entry.session)}
              />
            </ListItem>
          ))}
        </List>
      </PopoverContent>
    </Popover>
  );
}
