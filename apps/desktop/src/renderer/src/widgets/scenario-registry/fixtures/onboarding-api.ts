import {
  claudeStatusSchema,
  codexStatusSchema,
  defaultComputerAutonomy,
  inboxRuleCatalogSchema,
  managerImportCatalogSchema,
  type ClaudeStatus,
  type CodexStatus,
  type Computer,
  type DesktopApi,
  type ExperimentalFeatures,
  type InboxRuleCatalog,
  type ManagerImportCatalog,
} from '@nesvo/contracts';
import { ALL_CAPABILITIES, localComputer } from './computers';
import { stubApi, stubSection } from './stub-api';

type ProviderReport = ClaudeStatus['status'];

export const ONBOARDING_FOLDER = 'C:/Users/dev/projects';

export const never = <T>() => new Promise<T>(() => undefined);

export const failWith =
  <T>(message: string) =>
  () =>
    Promise.reject<T>(new Error(message));

export const claudeReport = (
  status: ProviderReport,
  version: string | null = '2.4.1',
): ClaudeStatus =>
  claudeStatusSchema.parse({
    status,
    version,
    detail: null,
    defaultModel: 'sonnet',
    models: status === 'ready' ? [{ id: 'sonnet', label: 'Sonnet' }] : [],
  });

export const codexReport = (
  status: ProviderReport,
  version: string | null = '0.98.0',
): CodexStatus =>
  codexStatusSchema.parse({
    status,
    version,
    detail: null,
    defaultModel: 'gpt-5.5',
    models: status === 'ready' ? [{ id: 'gpt-5.5', label: 'GPT-5.5' }] : [],
  });

export const localWithout = (
  ...missing: (typeof ALL_CAPABILITIES)[number][]
): Computer =>
  localComputer({
    capabilities: ALL_CAPABILITIES.filter(item => !missing.includes(item)),
  });

export const emptyImportCatalog: ManagerImportCatalog =
  managerImportCatalogSchema.parse({
    status: 'not-found',
    message: null,
    roots: [],
    groupCount: 0,
    sessionCount: 0,
    profileCount: 0,
    rows: [],
    nextOffset: null,
    scanId: null,
  });

export const emptyInboxRules: InboxRuleCatalog = inboxRuleCatalogSchema.parse({
  roots: { global: 'C:/Users/dev/.nesvo/inbox-rules', project: null },
  projectTrust: 'none',
  rules: [],
  issues: [],
  defaultRoute: 'inbox',
});

type OnboardingApiOptions = Partial<
  Omit<DesktopApi, 'configuration' | 'scheduledJobs' | 'workflows'>
> & {
  computers?: Computer[];
  features?: ExperimentalFeatures;
  folder?: string | null;
  configuration?: Partial<DesktopApi['configuration']>;
  scheduledJobs?: Partial<DesktopApi['scheduledJobs']>;
  workflows?: Partial<DesktopApi['workflows']>;
};

export const buildOnboardingApi = ({
  computers = [localComputer()],
  features = { mode: 'all' },
  folder = ONBOARDING_FOLDER,
  configuration = {},
  scheduledJobs = {},
  workflows = {},
  ...overrides
}: OnboardingApiOptions = {}): DesktopApi =>
  stubApi({
    subscribe: () => () => undefined,
    listComputers: async () => computers,
    claudeStatus: async () => claudeReport('ready'),
    codexStatus: async () => codexReport('ready'),
    readDefaultSessionFolder: async () => folder,
    setDefaultSessionFolder: async directory => directory,
    restrictions: async () => ({
      values: { 'remote-computers-allowed': true },
      pins: {},
    }),
    listManagerImport: async () => emptyImportCatalog,
    computerAutonomy: async () => ({ autonomy: defaultComputerAutonomy }),
    listInboxRules: async () => emptyInboxRules,
    readCodeReviewSettings: async () => ({ profiles: [], conventions: [] }),
    listTrackedRepositories: async () => [],
    chooseDirectory: async () => null,
    ...overrides,
    configuration: stubSection<DesktopApi['configuration']>({
      profile: async input => ({
        experimentalFeatures:
          input.action === 'save'
            ? input.values?.experimentalFeatures
            : features,
      }),
      ...configuration,
    }),
    scheduledJobs: stubSection<DesktopApi['scheduledJobs']>({
      list: async () => [],
      ...scheduledJobs,
    }),
    workflows: stubSection<DesktopApi['workflows']>(workflows),
  });
