import {
  defaultComputerAutonomy,
  type DesktopApi,
  type DesktopUpdatesApi,
  type ExperimentalFeatures,
  type WorkflowSharingApi,
} from '@nesvo/contracts';
import { stubApi, stubObject } from '../fixtures/stub-api';
import { restrictionStatus } from './restriction-fixtures';

export type SettingsApiOverrides = Partial<
  Omit<DesktopApi, 'configuration' | 'updates' | 'sharing'>
> & {
  configuration?: Partial<DesktopApi['configuration']>;
  updates?: Partial<DesktopUpdatesApi>;
  sharing?: Partial<WorkflowSharingApi>;
  experimentalFeatures?: ExperimentalFeatures;
};

const noop = () => undefined;
const unsubscribe = () => noop;

export const resolved =
  <T>(value: T) =>
  () =>
    Promise.resolve(value);

export const rejected = (message: string) => () =>
  Promise.reject(new Error(message));

export const pending = () => new Promise<never>(() => undefined);

export const settingsApi = ({
  configuration,
  updates,
  sharing,
  experimentalFeatures = { mode: 'all' },
  ...overrides
}: SettingsApiOverrides = {}): DesktopApi =>
  stubApi({
    subscribe: unsubscribe,
    onInterfaceZoomChanged: unsubscribe,
    onAppliedColorScheme: unsubscribe,
    onFullScreenChanged: unsubscribe,
    onOpenSession: unsubscribe,
    restrictions: resolved(restrictionStatus()),
    computerAutonomy: resolved({
      autonomy: defaultComputerAutonomy,
      verdict: 'ask' as const,
    }),
    ...overrides,
    configuration: stubObject<DesktopApi['configuration']>(
      {
        profile: resolved({ experimentalFeatures }),
        ...configuration,
      },
      'pending',
    ),
    updates: stubObject<DesktopUpdatesApi>(
      { subscribe: unsubscribe, ...updates },
      'pending',
    ),
    sharing: stubObject<WorkflowSharingApi>(
      { onImportAvailable: unsubscribe, ...sharing },
      'pending',
    ),
  });
