import { Button } from '@/shared/ui/button';
import type { ComposerAttachment } from '@/features/attach-files/use-composer-attachments';
import type { Scenario } from '../scenario';
import { commandApproval, queuedMessage } from '../fixtures/decisions';
import { buildProviderStates } from '../fixtures/provider-states';
import { FIXTURE_HASH } from '../fixtures/fixture-id';
import { query, waitFor } from '../scenario-play';
import { completedConversation, runningConversation } from './chat-sessions';
import { conversationScenario } from './conversation-scenario';
import { SessionSkillsHarness } from './session-skills-harness';

const IMAGE_PREVIEW =
  'data:image/svg+xml;base64,' +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#334155"/><circle cx="48" cy="48" r="24" fill="#0f9488"/></svg>',
  );

const composerItem = (
  name: string,
  status: ComposerAttachment['status'],
  kind: ComposerAttachment['kind'],
  overrides: Partial<ComposerAttachment> = {},
): ComposerAttachment => ({
  localId: `local-${name}`,
  name,
  size: 128_400,
  kind,
  previewUrl: kind === 'image' ? IMAGE_PREVIEW : null,
  status,
  error: status === 'failed' ? 'The file is larger than 5 MB.' : '',
  attachment: null,
  offset: null,
  ...overrides,
});

const trayItems = [
  composerItem('login-error.png', 'ready', 'image'),
  composerItem('signup.png', 'uploading', 'image'),
  composerItem('huge-screenshot.png', 'failed', 'image'),
  composerItem('preview-missing.png', 'ready', 'image', { previewUrl: null }),
  composerItem('server.log', 'ready', 'file'),
  composerItem('spec.pdf', 'ready', 'pdf'),
];

const focusEditor = async (root: HTMLElement) => {
  (await waitFor(() => query(root, '[role="textbox"]')))?.focus();
};

const typeInEditor = (text: string) => async (root: HTMLElement) => {
  await focusEditor(root);
  document.execCommand('insertText', false, text);
};

const selectedSkill = {
  id: 'project:review-checklist',
  name: 'review-checklist',
  path: '.agents/skills/review-checklist/SKILL.md',
  source: 'project' as const,
  delivery: 'native' as const,
  contentHash: FIXTURE_HASH,
  description: 'Checks a change against the team review checklist.',
};

export const composerScenarios: Scenario[] = [
  conversationScenario(
    'Q01',
    'Queued messages with Edit, Remove and Send now',
    701,
    factory => ({
      session: runningConversation(factory, {
        queue: [
          queuedMessage(factory, 'Also add a test for the password field.'),
          queuedMessage(factory, 'Then update the changelog.'),
        ],
      }),
    }),
  ),
  conversationScenario(
    'Q02',
    'Held after Stop with Send now disabled',
    702,
    factory => ({
      session: runningConversation(factory, {
        status: 'stopping',
        queue: [queuedMessage(factory, 'Retry with the new fixture.', true)],
      }),
    }),
  ),
  conversationScenario('Q03', 'Queue start error', 703, factory => ({
    session: completedConversation(factory, {
      error: 'The queued message could not start: the provider is busy.',
      queue: [queuedMessage(factory, 'Run the linter.', true)],
    }),
  })),
  conversationScenario('Q04a', 'Steer the running turn', 704, factory => ({
    session: runningConversation(factory),
    canSteer: true,
    draft: 'Also keep the typed password.',
  })),
  conversationScenario('Q04b', 'Queue instead of steering', 705, factory => ({
    session: runningConversation(factory),
    canSteer: false,
    draft: 'Then update the changelog.',
  })),
  conversationScenario(
    'Q05',
    'Waiting for another run in this folder',
    706,
    factory => ({
      session: completedConversation(factory),
      otherRun: true,
      otherRunLabel: (
        <>
          Waiting for atlas-web ·{' '}
          <Button type="button" variant="link" size="inline">
            Refactor auth hooks
          </Button>
        </>
      ),
    }),
  ),
  conversationScenario(
    'Q06',
    'Queue on an older host and with a pending approval',
    707,
    factory => ({
      session: runningConversation(factory, {
        pendingApprovals: [commandApproval()],
        queue: [queuedMessage(factory, 'Then update the changelog.')],
      }),
      activeQueueSend: false,
    }),
  ),
  conversationScenario(
    'AT1',
    'Composer tray: ready, uploading, failed, no preview, files',
    711,
    factory => ({
      session: completedConversation(factory),
      attachmentItems: trayItems,
    }),
  ),
  conversationScenario(
    'AT2',
    'Large paste attached as a text file',
    712,
    factory => ({
      session: completedConversation(factory),
      attachmentItems: [composerItem('pasted-text.txt', 'ready', 'file')],
      attachmentNotice:
        'The pasted text was long, so it was attached as a file.',
    }),
  ),
  conversationScenario(
    'AT3',
    'Dragging files over the composer',
    713,
    factory => ({ session: completedConversation(factory) }),
    {
      play: async root => {
        const form = await waitFor(() => query(root, 'form'));
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(new File(['log'], 'server.log'));
        form?.dispatchEvent(
          new DragEvent('dragenter', {
            bubbles: true,
            cancelable: true,
            dataTransfer,
          }),
        );
        form?.dispatchEvent(
          new DragEvent('dragover', {
            bubbles: true,
            cancelable: true,
            dataTransfer,
          }),
        );
      },
    },
  ),
  conversationScenario(
    'AT4',
    'Attachments refused for this model',
    714,
    (factory, context) => {
      const statuses = buildProviderStates(context.clock);
      return {
        session: completedConversation(factory, { model: 'gpt-5.5-mini' }),
        statuses,
        attachmentNotice:
          'Files cannot be attached in this session. GPT-5.5 mini cannot read images.',
      };
    },
  ),
  conversationScenario(
    'AT5',
    'Message over the 32,000 character limit',
    715,
    factory => ({
      session: completedConversation(factory),
      draft: 'x'.repeat(32_050),
    }),
  ),
  conversationScenario(
    'MN1',
    'File mention picker while searching',
    721,
    factory => ({ session: completedConversation(factory) }),
    { play: typeInEditor('@log') },
  ),
  conversationScenario(
    'MN2',
    'Slash picker: skills and local commands',
    722,
    factory => ({ session: completedConversation(factory) }),
    { play: typeInEditor('/') },
  ),
  conversationScenario(
    'MN3',
    'Selected skill chip with remove',
    723,
    factory => ({
      session: completedConversation(factory),
      selectedSkill,
      draft: 'Review the login change.',
    }),
  ),
  {
    id: 'MN4a',
    name: 'Skills panel: loading',
    width: 'panel',
    render: context => (
      <SessionSkillsHarness context={context} state="loading" />
    ),
  },
  {
    id: 'MN4b',
    name: 'Skills panel: error',
    width: 'panel',
    render: context => <SessionSkillsHarness context={context} state="error" />,
  },
];
