import { ProviderUsage } from '@/widgets/provider-rail';
import type { UsageLayout } from '@/widgets/provider-rail/usage-indicator';
import type { ScenarioContext } from '../scenario';
import { usageStates, type UsageKind } from '../fixtures/usage';

const noop = () => undefined;

export const UsageGrid = ({ context }: { context: ScenarioContext }) => {
  const rows: [UsageKind, UsageKind][] = [
    ['current-high', 'current-medium'],
    ['current-low', 'stale'],
    ['unavailable', 'unauthenticated'],
    ['error', 'checking'],
  ];
  const layouts: UsageLayout[] = ['row', 'column', 'account'];
  return (
    <div className="grid min-h-0 grid-cols-3 gap-6 overflow-y-auto p-4">
      {layouts.map(layout => (
        <div key={layout} className="flex flex-col gap-4">
          {rows.map(([claude, codex]) => (
            <ProviderUsage
              key={`${claude}-${codex}`}
              hostId="local"
              computerName="Studio Mac"
              connected
              states={usageStates(context.clock, claude, codex)}
              onRefresh={noop}
              layout={layout}
            />
          ))}
          <ProviderUsage
            hostId="local"
            computerName="Studio Mac"
            connected={false}
            states={usageStates(context.clock, 'current-high', 'stale')}
            onRefresh={noop}
            layout={layout}
          />
        </div>
      ))}
    </div>
  );
};
