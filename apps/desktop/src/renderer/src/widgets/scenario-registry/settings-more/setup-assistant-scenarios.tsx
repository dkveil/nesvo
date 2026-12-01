import type { Computer, DesktopApi, DesktopSession } from '@nesvo/contracts';
import { SetupAssistant } from '@/widgets/settings/setup-assistant';
import type { Scenario, ScenarioContext } from '../scenario';
import { ALL_CAPABILITIES, localComputer } from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { buildProviderStates } from '../fixtures/provider-states';
import { createSessionFactory } from '../fixtures/sessions';
import { typeInto, waitFor } from '../scenario-play';
import { SettingsHarness } from './settings-harness';
import {
  configurationError,
  chooseOption,
  openSelect,
  settingsApi,
} from './settings-play';

const ASSISTANT_SESSION_ID = fixtureId(3301, 900);

const reply = (text: string) => JSON.stringify({ reply: text, recipe: null });

const assistantSession = (
  context: ScenarioContext,
  overrides: Partial<DesktopSession> = {},
) => {
  const factory = createSessionFactory(context.clock, 3301);
  return factory.session({
    id: ASSISTANT_SESSION_ID,
    provider: 'Claude Code',
    model: 'sonnet',
    title: 'Setup assistant',
    messages: [
      ...factory.exchange(
        'Why is the Codex worktree recipe withheld?',
        reply(
          'The recipe runs `bun install` in each new checkout. Nesvo withholds execution until you approve the exact command on this computer.\n\nOpen **Review** next to *Claude Code hooks* to approve it.',
        ),
        { minutesAgo: 6 },
      ),
      factory.operator('Can you draft a recipe for the billing service?', {
        createdAt: context.clock.minutesAgo(2),
      }),
    ],
    ...overrides,
  });
};

type AssistantOptions = {
  computer?: Computer;
  overrides?: Partial<DesktopApi>;
};

const assistant = (
  context: ScenarioContext,
  { computer = localComputer(), overrides = {} }: AssistantOptions = {},
) => (
  <SettingsHarness label="Your setup" api={settingsApi(overrides)}>
    <SetupAssistant
      computer={computer}
      statuses={buildProviderStates(context.clock)}
      close={() => undefined}
    />
  </SettingsHarness>
);

const withSession = (
  context: ScenarioContext,
  session: DesktopSession,
  overrides: Partial<DesktopApi> = {},
) =>
  assistant(context, {
    overrides: {
      setupAssistant: async input =>
        input.action === 'send'
          ? configurationError(
              'The setup assistant is busy. Try again shortly.',
              'busy',
            )
          : { ok: true, sessionId: session.id },
      getSession: async () => session,
      ...overrides,
    },
  });

const pickModel = async () => {
  await chooseOption(
    () => document.querySelector('[id$="-provider"]'),
    'Claude Code',
  );
  await chooseOption(() => document.querySelector('[id$="-model"]'), /^Sonnet/);
};

const sendMessage = async () => {
  await pickModel();
  const input = await waitFor(() =>
    document.querySelector('[aria-label="Message to setup assistant"]'),
  );
  typeInto(input, 'Which tools are missing on this computer?');
  const form = input?.closest('form');
  form?.requestSubmit();
};

export const setupAssistantScenarios: Scenario[] = [
  {
    id: 'ST-254',
    name: 'Setup assistant: host too old',
    width: 'wide',
    render: context =>
      assistant(context, {
        computer: localComputer({
          capabilities: ALL_CAPABILITIES.filter(
            item => item !== 'setup-assistant-v1',
          ),
        }),
      }),
  },
  {
    id: 'ST-255',
    name: 'Setup assistant: offline snapshot',
    width: 'wide',
    render: context =>
      assistant(context, {
        computer: localComputer({ status: 'disconnected' }),
      }),
  },
  {
    id: 'ST-256',
    name: 'Setup assistant: conversation',
    width: 'wide',
    render: context => withSession(context, assistantSession(context)),
    play: pickModel,
  },
  {
    id: 'ST-257',
    name: 'Setup assistant: preparing a reply',
    width: 'wide',
    render: context =>
      withSession(context, assistantSession(context, { status: 'running' })),
    play: pickModel,
  },
  {
    id: 'ST-258a',
    name: 'Setup assistant: reply failed',
    width: 'wide',
    render: context =>
      withSession(
        context,
        assistantSession(context, {
          status: 'failed',
          error: 'Claude Code stopped: the usage limit resets at 18:00.',
        }),
      ),
    play: pickModel,
  },
  {
    id: 'ST-258b',
    name: 'Setup assistant: message could not be sent',
    width: 'wide',
    render: context => withSession(context, assistantSession(context)),
    play: sendMessage,
  },
  {
    id: 'ST-259',
    name: 'Setup assistant: provider and model pick',
    width: 'wide',
    render: context => assistant(context),
    play: async () => {
      await chooseOption(
        () => document.querySelector('[id$="-provider"]'),
        'Claude Code',
      );
      await openSelect(() => document.querySelector('[id$="-model"]'));
    },
  },
];
