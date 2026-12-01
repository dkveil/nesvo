import { SectionLabel } from '@/shared/ui/section-label';
import { ExternalLink, RadioTower } from 'lucide-react';
import type { RunningApp } from '@nesvo/contracts';
import { Chip } from '@/shared/ui/chip';
import { Disclosure } from '@/shared/ui/disclosure';
import { Button } from '@/shared/ui/button';
import { ListRow } from '@/shared/ui/list-row';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { Hint } from '@/shared/ui/tooltip';
import { runningAppsSummary } from './running-apps-summary';
import { List, ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';

export type RunningAppsProps = {
  apps: readonly RunningApp[];
  local: boolean;
  owner: (sessionId: string) => string;
  onOpen: (url: string) => void;
};

function PortRows({ apps, local, owner, onOpen }: RunningAppsProps) {
  if (!apps.length) return null;
  const showOwner = new Set(apps.map(app => app.sessionId)).size > 1;
  return (
    <List>
      {apps.map(app => {
        const host =
          app.address === '::' || app.address === '::1'
            ? '[::1]'
            : app.address === '0.0.0.0'
              ? '127.0.0.1'
              : app.address;
        const label = /^127\.(?!0\.0\.1$)/.test(host) ? host : 'localhost';
        const description = [
          showOwner ? owner(app.sessionId) : '',
          app.match === 'folder' ? 'Matched by folder' : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <ListItem key={app.pid + ':' + app.port}>
            <ListRow
              density={description ? 'two-line' : 'compact'}
              title={
                <Text data-server-address size="ui" tabular>
                  {label}:{app.port}
                </Text>
              }
              description={description || undefined}
              actionsPlacement="visible"
              actions={
                local &&
                app.web === true && (
                  <Button
                    variant="ghost"
                    aria-label={'Open ' + label + ':' + app.port}
                    size="xs"
                    onClick={() => onOpen('http://' + host + ':' + app.port)}
                  >
                    Open
                    <ExternalLink />
                  </Button>
                )
              }
            />
          </ListItem>
        );
      })}
    </List>
  );
}

function PortLists({ apps, ...props }: RunningAppsProps) {
  const servers = apps.filter(app => app.web === true);
  const other = apps.filter(app => app.web !== true);
  return (
    <>
      <PortRows apps={servers} {...props} />
      {other.length > 0 && (
        <Disclosure
          title="Other ports"
          meta={other.length}
          contentClassName="pl-2"
        >
          <PortRows apps={other} {...props} />
        </Disclosure>
      )}
    </>
  );
}

export function RunningAppsSection(props: RunningAppsProps) {
  if (!props.apps.length) return null;
  return (
    <section aria-label="Servers" className="space-y-2">
      <SectionLabel as="h2" emphasis>
        Servers
      </SectionLabel>
      <PortLists {...props} />
    </section>
  );
}

export function RunningAppsChip(props: RunningAppsProps) {
  if (!props.apps.length) return null;
  const servers = props.apps.filter(app => app.web === true);
  const label = servers.length
    ? 'Servers on ports ' + servers.map(app => app.port).join(', ')
    : 'Other ports';
  return (
    <Popover>
      <Hint label={label}>
        <PopoverTrigger asChild>
          <Chip
            size="sm"
            aria-label={label}
            data-running-apps=""
            icon={<RadioTower aria-hidden="true" />}
          >
            <Text mono tabular>
              {servers.length
                ? `Servers ${runningAppsSummary(servers)}`
                : 'Other ports'}
            </Text>
          </Chip>
        </PopoverTrigger>
      </Hint>
      <PopoverContent
        align="start"
        aria-label="Servers"
        surface="solid"
        size="md"
        padding="sm"
        scroll
      >
        <PortLists {...props} />
      </PopoverContent>
    </Popover>
  );
}
