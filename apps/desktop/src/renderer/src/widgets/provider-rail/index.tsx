import { useId, useRef, useState } from 'react';
import { ChevronLeft, HardDrive, UserRound } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { providers, type Provider } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { IconButton } from '@/shared/ui/icon-button';
import { Popover, PopoverAnchor, PopoverContent } from '@/shared/ui/popover';
import { Text } from '@/shared/ui/text';
import { Hint } from '@/shared/ui/tooltip';
import { ProviderAccounts } from './provider-accounts';
import { useUsageClock } from './use-usage-clock';
import { UsageIndicator, type UsageLayout } from './usage-indicator';
import type { UsageState } from './usage-state';

export type { UsageLayout } from './usage-indicator';
export { ProviderAccounts } from './provider-accounts';

type Props = {
  hostId: string;
  computerName: string;
  connected: boolean;
  states: Record<Provider, UsageState>;
  onRefresh: () => void;
  layout: UsageLayout;
  popoverSide?: 'bottom' | 'top';
};

export function ProviderUsage({
  hostId,
  computerName,
  connected,
  states,
  onRefresh,
  layout,
  popoverSide = 'bottom',
}: Props) {
  const [selected, setSelected] = useState<Provider | 'all'>('all');
  const [open, setOpen] = useState(false);
  const now = useUsageClock();
  const contentId = useId();
  const triggers = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const disk = providers
    .map(provider => states[provider])
    .filter(state => !state.error)
    .map(state => state.data)
    .filter(data => data?.hostDiskFreeMiB !== undefined)
    .sort((a, b) => (b?.checkedAt ?? '').localeCompare(a?.checkedAt ?? ''))[0];
  const freeGiB =
    disk?.hostDiskFreeMiB == null
      ? null
      : (disk.hostDiskFreeMiB / 1024).toLocaleString('en', {
          maximumFractionDigits: 1,
        });
  const toggleFrom = (trigger: HTMLButtonElement, view: Provider | 'all') => {
    returnFocus.current = trigger;
    setOpen(!open || selected !== view);
    setSelected(view);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div
          ref={triggers}
          role={layout === 'account' ? undefined : 'group'}
          aria-label={layout === 'account' ? undefined : 'Provider limits'}
          data-host-id={hostId}
          className={cn(
            'flex',
            layout === 'row' && 'items-center gap-0.5',
            layout === 'column' && 'flex-col items-center gap-1',
          )}
        >
          {layout !== 'account' &&
            providers.map(provider => (
              <UsageIndicator
                key={provider}
                provider={provider}
                state={states[provider]}
                connected={connected}
                now={now}
                expanded={open && selected === provider}
                controls={contentId}
                layout={layout}
                onToggle={trigger => toggleFrom(trigger, provider)}
              />
            ))}
          {layout !== 'account' && disk && (
            <Hint
              label={`${computerName} · Host data volume · ${connected && freeGiB !== null ? freeGiB + ' GiB free' : 'Unavailable'}`}
            >
              <Text
                size="xs"
                tone="muted"
                className="inline-flex items-center gap-1 px-1"
              >
                <HardDrive className="size-3" aria-hidden="true" />
                <span className={layout === 'row' ? undefined : 'sr-only'}>
                  {connected && freeGiB !== null ? freeGiB + ' GiB' : '—'}
                </span>
                <span className="sr-only"> free on host data volume</span>
              </Text>
            </Hint>
          )}
          {layout !== 'row' && (
            <IconButton
              label="Account and limits"
              tone="sidebar"
              aria-haspopup="dialog"
              aria-expanded={open && selected === 'all'}
              aria-controls={contentId}
              onClick={event => toggleFrom(event.currentTarget, 'all')}
            >
              <UserRound />
            </IconButton>
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent
        id={contentId}
        side={popoverSide}
        align={popoverSide === 'top' ? 'start' : 'end'}
        sideOffset={10}
        surface="solid"
        size="md"
        scroll
        aria-label="Account and limits"
        onInteractOutside={event => {
          if (
            event.target instanceof Element &&
            triggers.current?.contains(event.target.closest('button'))
          )
            event.preventDefault();
        }}
        onCloseAutoFocus={event => {
          if (returnFocus.current?.isConnected) {
            event.preventDefault();
            returnFocus.current.focus();
          }
        }}
        data-host-id={hostId}
      >
        <ProviderAccounts
          hostId={hostId}
          computerName={computerName}
          connected={connected}
          states={states}
          onRefresh={onRefresh}
          shown={selected}
        >
          {selected !== 'all' && (
            <Button
              type="button"
              variant="quiet"
              size="xs"
              className="mb-2 -ml-1.5"
              onClick={() => setSelected('all')}
            >
              <ChevronLeft />
              All accounts
            </Button>
          )}
        </ProviderAccounts>
      </PopoverContent>
    </Popover>
  );
}
