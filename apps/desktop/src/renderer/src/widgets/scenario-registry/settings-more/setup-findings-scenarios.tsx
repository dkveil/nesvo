import type {
  Computer,
  DesktopApi,
  SetupDiagnosticsBatch,
  SetupScan,
} from '@nesvo/contracts';
import {
  NewSessionSetupFinding,
  SetupFindings,
} from '@/widgets/settings/setup-findings';
import type { Scenario, ScenarioContext } from '../scenario';
import { ALL_CAPABILITIES, localComputer } from '../fixtures/computers';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { buildProviderStates } from '../fixtures/provider-states';
import { SettingsHarness } from './settings-harness';
import {
  clickButton,
  configurationError,
  settingsApi,
  waitForText,
} from './settings-play';
import {
  buildDiagnostics,
  buildSetupScan,
  diagnosticTools,
  setupFindings,
} from './setup-fixtures';

type DetectionApi = DesktopApi['setupDetection'];

const pending = () => new Promise<never>(() => undefined);

const answer =
  (
    scan: SetupScan,
    diagnostics?: SetupDiagnosticsBatch | 'pending',
  ): DetectionApi =>
  input =>
    input.action === 'diagnostic-preview' && diagnostics === 'pending'
      ? pending()
      : Promise.resolve({
          ok: true,
          scan,
          diagnostics:
            input.action === 'diagnostic-preview' && diagnostics !== 'pending'
              ? diagnostics
              : undefined,
        });

type FindingsOptions = {
  context: ScenarioContext;
  setupDetection?: DetectionApi;
  computer?: Computer;
  onboarding?: boolean;
};

const findings = ({
  context,
  setupDetection = pending,
  computer = localComputer(),
  onboarding,
}: FindingsOptions) => (
  <SettingsHarness label="Your setup" api={settingsApi({ setupDetection })}>
    <SetupFindings
      computer={computer}
      onboarding={onboarding}
      statuses={buildProviderStates(context.clock)}
      openImport={() => undefined}
    />
  </SettingsHarness>
);

const scanned = (
  context: ScenarioContext,
  overrides: Partial<SetupScan> = {},
  diagnostics?: SetupDiagnosticsBatch | 'pending',
) =>
  findings({
    context,
    setupDetection: answer(
      buildSetupScan(context.clock, overrides),
      diagnostics,
    ),
  });

const afterScan = async (...buttons: string[]) => {
  await waitForText('Last scan');
  for (const button of buttons) await clickButton(button);
};

const withoutCapability = (capability: string) =>
  localComputer({
    capabilities: ALL_CAPABILITIES.filter(item => item !== capability),
  });

const repositorySetup = (
  context: ScenarioContext,
  overrides: Partial<SetupScan>,
) => (
  <SettingsHarness
    label="New session"
    api={settingsApi({
      setupDetection: answer(
        buildSetupScan(context.clock, {
          directory: PROJECT_DIRECTORY,
          ...overrides,
        }),
      ),
    })}
  >
    <NewSessionSetupFinding
      computer={localComputer()}
      directory={PROJECT_DIRECTORY}
      onReview={() => undefined}
    />
  </SettingsHarness>
);

const templateFindings = (context: ScenarioContext) => {
  const [provider, ...rest] = setupFindings(context.clock);
  const template = (id: string, label: string, description: string) => ({
    ...provider!,
    id: `profile/branches/${id}`,
    group: 'Worktrees and branches' as const,
    label,
    description,
  });
  return [
    provider!,
    ...rest.filter(item => item.readiness !== 'withheld'),
    template('feature', 'Feature branches', 'feature/<TICKET>-<slug>'),
    template('fix', 'Fix branches', 'fix/<slug>'),
  ];
};

export const setupFindingsScenarios: Scenario[] = [
  {
    id: 'ST-239',
    name: 'Detected setup: offline',
    width: 'chat',
    render: context =>
      findings({
        context,
        computer: localComputer({ status: 'disconnected' }),
      }),
  },
  {
    id: 'ST-240',
    name: 'Detected setup: host does not support detection',
    width: 'chat',
    render: context =>
      findings({
        context,
        computer: withoutCapability('setup-detection-v1'),
      }),
  },
  {
    id: 'ST-241',
    name: 'Detected setup: scan error',
    width: 'chat',
    render: context =>
      findings({
        context,
        setupDetection: async () =>
          configurationError(
            'Setup detection failed: the scan timed out after 30 s.',
            'unavailable',
          ),
      }),
  },
  {
    id: 'ST-242',
    name: 'Detected setup: scanning',
    width: 'chat',
    render: context => findings({ context }),
  },
  {
    id: 'ST-243',
    name: 'Detected setup: last scan with grouped findings',
    width: 'chat',
    render: context => scanned(context, { reviewedRevision: null }),
    play: () =>
      afterScan('Repositories and trust', 'GitHub', 'Sessions to import'),
  },
  {
    id: 'ST-244a',
    name: 'Detected setup: setup changed, one finding',
    width: 'chat',
    render: context => scanned(context, { changes: ['agents/hooks'] }),
  },
  {
    id: 'ST-244b',
    name: 'Detected setup: setup changed, several findings',
    width: 'chat',
    render: context =>
      scanned(context, {
        changes: ['agents/hooks', 'trust/acme', 'github/cli'],
      }),
  },
  {
    id: 'ST-245a',
    name: 'Detected setup: unreviewed setup shown',
    width: 'chat',
    render: context => scanned(context, { changes: ['github/cli'] }),
  },
  {
    id: 'ST-245b',
    name: 'Detected setup: current setup shown',
    width: 'chat',
    render: context => scanned(context, { changes: ['github/cli'] }),
    play: () => afterScan('Show current setup'),
  },
  {
    id: 'ST-246',
    name: 'Detected setup: setup choices during onboarding',
    width: 'chat',
    render: context =>
      findings({
        context,
        onboarding: true,
        setupDetection: answer(
          buildSetupScan(context.clock, {
            reviewedRevision: null,
            choices: [
              { id: 'trust/acme', revision: 'd'.repeat(64), choice: 'use' },
            ],
          }),
        ),
      }),
  },
  {
    id: 'ST-247',
    name: 'Detected setup: review this scan',
    width: 'chat',
    render: context =>
      scanned(context, {
        reviewedRevision: null,
        findings: setupFindings(context.clock).slice(0, 3),
      }),
  },
  {
    id: 'ST-248',
    name: 'Detected setup: changed findings panel',
    width: 'wide',
    render: context =>
      scanned(context, { changes: ['agents/hooks', 'trust/acme'] }),
    play: () => afterScan('Review changes'),
  },
  {
    id: 'ST-249',
    name: 'Detected setup: setup choices panel',
    width: 'wide',
    render: context =>
      findings({
        context,
        onboarding: true,
        setupDetection: answer(
          buildSetupScan(context.clock, {
            reviewedRevision: null,
            choices: [
              { id: 'trust/acme', revision: 'd'.repeat(64), choice: 'use' },
            ],
          }),
        ),
      }),
    play: () => afterScan('Review choices'),
  },
  {
    id: 'ST-250',
    name: 'Detected setup: checking installed tools',
    width: 'wide',
    render: context => scanned(context, {}, 'pending'),
    play: () => afterScan('Verify tools'),
  },
  {
    id: 'ST-251',
    name: 'Detected setup: no eligible tools',
    width: 'wide',
    render: context =>
      scanned(context, {}, buildDiagnostics(context.clock, [])),
    play: () => afterScan('Verify tools'),
  },
  {
    id: 'ST-252',
    name: 'Detected setup: tools to verify',
    width: 'wide',
    render: context =>
      scanned(context, {}, buildDiagnostics(context.clock, diagnosticTools)),
    play: () => afterScan('Verify tools'),
  },
  {
    id: 'ST-253a',
    name: 'Repository setup: checkout metadata and branch templates',
    width: 'chat',
    render: context =>
      repositorySetup(context, { findings: templateFindings(context) }),
  },
  {
    id: 'ST-253b',
    name: 'Repository setup: items need review',
    width: 'chat',
    render: context => repositorySetup(context, {}),
  },
];
