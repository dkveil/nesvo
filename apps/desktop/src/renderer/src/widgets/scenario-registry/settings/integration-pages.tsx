import type {
  DesktopApi,
  ReadonlyIntegrationInput,
  ReadonlyIntegrationReply,
} from '@nesvo/contracts';
import { ExternalSessionSettings } from '@/widgets/settings/external-session-settings';
import { ReadonlyIntegrationsSettings } from '@/widgets/settings/readonly-integrations-settings';
import type { ScenarioContext } from '../scenario';
import {
  externalSettings,
  inboxDevices,
  integrationListing,
  integrationSessions,
} from './integration-fixtures';
import { pending, resolved, settingsApi } from './settings-api';
import { SettingsFrame } from './settings-frame';

export type Answer = (
  input: ReadonlyIntegrationInput,
) => Promise<ReadonlyIntegrationReply> | undefined;

type ReadonlyPageProps = {
  context: ScenarioContext;
  ready?: boolean;
  listing?: Promise<ReadonlyIntegrationReply> | 'pending';
  answer?: Answer;
  sessions?: typeof integrationSessions;
};

export const ReadonlyPage = ({
  context,
  ready = true,
  listing,
  answer,
  sessions = integrationSessions,
}: ReadonlyPageProps) => {
  const grants: DesktopApi['readonlyIntegrationGrants'] = input => {
    const answered = answer?.(input);
    if (answered) return answered;
    if (input.action !== 'read') return pending();
    if (listing === 'pending') return pending();
    return listing ?? Promise.resolve(integrationListing(context));
  };
  return (
    <SettingsFrame
      page="permissions"
      api={settingsApi({ readonlyIntegrationGrants: grants })}
    >
      {() => (
        <ReadonlyIntegrationsSettings
          hostId="local"
          ready={ready}
          sessions={sessions}
        />
      )}
    </SettingsFrame>
  );
};

type ExternalPageProps = {
  context: ScenarioContext;
  ready?: boolean;
  overrides?: Partial<
    Pick<DesktopApi, 'externalSessionMessages' | 'listExternalInboxDevices'>
  >;
};

export const ExternalPage = ({
  context,
  ready = true,
  overrides,
}: ExternalPageProps) => (
  <SettingsFrame
    page="session-control"
    api={settingsApi({
      externalSessionMessages: resolved(externalSettings(context)),
      listExternalInboxDevices: resolved(inboxDevices(context)),
      ...overrides,
    })}
  >
    {() => (
      <ExternalSessionSettings
        hostId="local"
        ready={ready}
        sessions={integrationSessions}
      />
    )}
  </SettingsFrame>
);
