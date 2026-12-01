import {
  sharedWorkflowLinkSchema,
  workflowShareSettingsSchema,
  type SharedWorkflowLink,
  type WorkflowShareSettings,
  type WorkflowSharingApi,
} from '@nesvo/contracts';
import type { ScenarioContext } from '../scenario';

const DEFAULT_ORIGIN = 'https://nesvo.dev';
const MINUTES_PER_DAY = 24 * 60;
const ACTIVE_LINK_DAYS = 6;

export const shareSettings = (
  overrides: Partial<WorkflowShareSettings> = {},
): WorkflowShareSettings =>
  workflowShareSettingsSchema.parse({
    origin: DEFAULT_ORIGIN,
    defaultOrigin: DEFAULT_ORIGIN,
    overriddenByEnvironment: false,
    ...overrides,
  });

const shareId = (character: string) => character.repeat(32);

export const activeLink = (context: ScenarioContext): SharedWorkflowLink =>
  sharedWorkflowLinkSchema.parse({
    id: shareId('a'),
    name: 'release-train',
    url: `${DEFAULT_ORIGIN}/w/${shareId('a')}`,
    origin: DEFAULT_ORIGIN,
    createdAt: context.clock.daysAgo(1),
    expiresAt: context.clock.minutesAhead(ACTIVE_LINK_DAYS * MINUTES_PER_DAY),
  });

export const expiredLink = (context: ScenarioContext): SharedWorkflowLink =>
  sharedWorkflowLinkSchema.parse({
    id: shareId('b'),
    name: 'triage-inbox',
    url: `${DEFAULT_ORIGIN}/w/${shareId('b')}`,
    origin: DEFAULT_ORIGIN,
    createdAt: context.clock.daysAgo(12),
    expiresAt: context.clock.daysAgo(5),
  });

export const sharingApi = (
  context: ScenarioContext,
  {
    site = shareSettings(),
    stored = [activeLink(context)],
    ...overrides
  }: Partial<WorkflowSharingApi> & {
    site?: WorkflowShareSettings;
    stored?: SharedWorkflowLink[];
  } = {},
): Partial<WorkflowSharingApi> => ({
  settings: async () => site,
  links: async () => stored,
  ...overrides,
});
