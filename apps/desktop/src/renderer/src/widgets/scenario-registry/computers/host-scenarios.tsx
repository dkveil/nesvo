import type { ReactNode } from 'react';
import type { ProviderState } from '@/entities/session';
import { HostStatus } from '@/features/host-status';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import { ShellBanners } from '@/pages/workspace/shell/shell-banners';
import type { Scenario, ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { claudeReport } from '../fixtures/onboarding-api';
import { createSessionFactory } from '../fixtures/sessions';

const noop = () => undefined;
const visible = () => true;

type BannerOptions = {
  error?: string;
  providerIssue?: ProviderState | null;
  setupChangedHere?: boolean;
  driftCount?: number;
};

const banners = (
  context: ScenarioContext,
  {
    error = '',
    providerIssue = null,
    setupChangedHere = false,
    driftCount = 0,
  }: BannerOptions,
) => (
  <div className="flex flex-col">
    <ShellBanners
      isFeatureVisible={visible}
      store={
        { error } satisfies Pick<WorkspaceStore, 'error'> as WorkspaceStore
      }
      providerIssue={providerIssue}
      selected={createSessionFactory(context.clock, 9401).session({
        title: 'Fix the login redirect',
      })}
      setSettingsPage={noop}
      setupChangedHere={setupChangedHere}
      setupComputer={localComputer()}
      setupDrift={{ count: driftCount, markViewed: noop }}
      setChangedSetupHosts={noop}
      breadcrumbHostId="local"
      setAccountSettingsHostId={noop}
    />
  </div>
);

const hostStatus = (children: ReactNode) => (
  <div className="p-4">{children}</div>
);

export const hostStatusScenarios: Scenario[] = [
  {
    id: 'CP-01',
    name: 'Host status: connected to the local host',
    width: 'panel',
    height: 80,
    render: () => hostStatus(<HostStatus connection="ready" />),
  },
  {
    id: 'CP-02',
    name: 'Host status: connected to a named host',
    width: 'panel',
    height: 80,
    render: () =>
      hostStatus(
        <HostStatus connection="ready" name="build-vps" local={false} />,
      ),
  },
  {
    id: 'CP-03a',
    name: 'Host status: connecting',
    width: 'panel',
    height: 80,
    render: () => hostStatus(<HostStatus connection="connecting" />),
  },
  {
    id: 'CP-03b',
    name: 'Host status: host offline',
    width: 'panel',
    height: 80,
    render: () =>
      hostStatus(
        <HostStatus connection="unavailable" name="build-vps" local={false} />,
      ),
  },
];

export const bannerScenarios: Scenario[] = [
  {
    id: 'CP-04',
    name: 'Shell banner: store error',
    width: 'wide',
    height: 120,
    render: context =>
      banners(context, {
        error:
          'The local host stopped responding. Reload the window to reconnect.',
      }),
  },
  {
    id: 'CP-05',
    name: 'Shell banner: provider issue, error tone',
    width: 'wide',
    height: 120,
    render: context =>
      banners(context, {
        providerIssue: {
          status: null,
          loading: false,
          error: 'Claude Code could not be started: spawn claude ENOENT.',
        },
      }),
  },
  {
    id: 'CP-06',
    name: 'Shell banner: provider issue, warning tone',
    width: 'wide',
    height: 120,
    render: context =>
      banners(context, {
        providerIssue: {
          status: claudeReport('unauthenticated'),
          loading: false,
          error: '',
        },
      }),
  },
  {
    id: 'CP-07',
    name: 'Shell banner: setup changed here',
    width: 'wide',
    height: 120,
    render: context =>
      banners(context, { setupChangedHere: true, driftCount: 3 }),
  },
];
