import type {
  DesktopApi,
  ExternalSessionSettingsInput,
  ReadonlyIntegrationInput,
  ReadonlyIntegrationReply,
} from '@nesvo/contracts';
import type { Scenario, ScenarioContext } from '../scenario';
import {
  externalSettings,
  hookReviewReply,
  integrationListing,
  observationReply,
} from './integration-fixtures';
import { ExternalPage, ReadonlyPage, type Answer } from './integration-pages';
import { pending, rejected, resolved } from './settings-api';
import {
  clickButton,
  clickButtonAt,
  fillField,
  openSelect,
  scrollToText,
} from './settings-play';

const answerFor =
  (
    action: ReadonlyIntegrationInput['action'],
    reply: () => Promise<ReadonlyIntegrationReply>,
  ): Answer =>
  input =>
    input.action === action ? reply() : undefined;

const startGrant = async () => {
  await clickButton('Add MCP grant');
  await fillField('#readonly-mcp-server', 'github');
};

const reviewTools = async () => {
  await startGrant();
  await clickButton('Review tools');
};

const HOOK_DEFINITION = JSON.stringify(
  {
    name: 'Load project context',
    matcher: 'startup',
    command: {
      executable: '/usr/local/bin/node',
      argv: ['/Users/dev/projects/atlas-api/scripts/context.mjs', '--plan'],
      files: ['/Users/dev/projects/atlas-api/scripts/context.mjs'],
      timeoutMs: 10000,
    },
  },
  null,
  2,
);

const reviewHook = async () => {
  await clickButton('Add SessionStart hook');
  await fillField('#plan-hook-definition', HOOK_DEFINITION);
  await clickButton('Review command');
};

const failingSave =
  (context: ScenarioContext): DesktopApi['externalSessionMessages'] =>
  (input: ExternalSessionSettingsInput) =>
    input.action === 'save-route'
      ? Promise.reject(
          new Error('Release runner already has a route for ci-deploys.'),
        )
      : Promise.resolve(externalSettings(context));

const addSource = async () => {
  await clickButton('Add source');
  await fillField('#ingress-source', 'ci-deploys');
};

export const integrationScenarios: Scenario[] = [
  {
    id: 'ST-148',
    name: 'Read-only integrations, unavailable',
    render: context => <ReadonlyPage context={context} ready={false} />,
  },
  {
    id: 'ST-149',
    name: 'Read-only integrations, loading',
    render: context => <ReadonlyPage context={context} listing="pending" />,
  },
  {
    id: 'ST-150',
    name: 'Read-only integrations, load error',
    render: context => (
      <ReadonlyPage
        context={context}
        answer={answerFor('read', rejected('Grants could not be read.'))}
      />
    ),
  },
  {
    id: 'ST-151',
    name: 'Claude Plan hooks list',
    render: context => <ReadonlyPage context={context} />,
  },
  {
    id: 'ST-152',
    name: 'Codex Read-only hooks',
    render: context => <ReadonlyPage context={context} />,
    play: () => scrollToText('Codex Read-only hooks'),
  },
  {
    id: 'ST-153',
    name: 'MCP grants, none',
    render: context => (
      <ReadonlyPage
        context={context}
        sessions={[]}
        listing={Promise.resolve(
          integrationListing(context, { grants: false, hooks: false }),
        )}
      />
    ),
  },
  {
    id: 'ST-154',
    name: 'MCP grants, candidates list',
    render: context => <ReadonlyPage context={context} />,
    play: () => scrollToText('Claude Code Plan MCP grants'),
  },
  {
    id: 'ST-155',
    name: 'Add grant, session and server step',
    render: context => <ReadonlyPage context={context} />,
    play: startGrant,
  },
  {
    id: 'ST-156',
    name: 'Add grant, tools observed and scope select',
    render: context => (
      <ReadonlyPage
        context={context}
        answer={answerFor('inspect-mcp', resolved(observationReply()))}
      />
    ),
    play: async () => {
      await reviewTools();
      await openSelect('#readonly-mcp-tool');
    },
  },
  {
    id: 'ST-157',
    name: 'Add grant, warning when no read-only hint is observed',
    render: context => (
      <ReadonlyPage
        context={context}
        answer={answerFor(
          'inspect-mcp',
          resolved(observationReply([null, null, null])),
        )}
      />
    ),
    play: reviewTools,
  },
  {
    id: 'ST-158',
    name: 'Add grant error',
    render: context => (
      <ReadonlyPage
        context={context}
        answer={answerFor(
          'inspect-mcp',
          rejected(
            'No MCP server named github is configured for this session.',
          ),
        )}
      />
    ),
    play: reviewTools,
  },
  {
    id: 'ST-159',
    name: 'Read-only history, empty',
    render: context => (
      <ReadonlyPage
        context={context}
        listing={Promise.resolve(
          integrationListing(context, { history: false }),
        )}
      />
    ),
    play: () => clickButton('History'),
  },
  {
    id: 'ST-160',
    name: 'Read-only history, entries',
    render: context => <ReadonlyPage context={context} />,
    play: () => clickButton('History'),
  },
  {
    id: 'ST-161',
    name: 'Revoke MCP grant confirm',
    render: context => <ReadonlyPage context={context} />,
    play: () => clickButtonAt('Revoke', 1),
  },
  {
    id: 'ST-162',
    name: 'Revoke SessionStart hook confirm',
    render: context => <ReadonlyPage context={context} />,
    play: () => clickButtonAt('Revoke', 0),
  },
  {
    id: 'ST-163',
    name: 'Plan hook dialog, enter definition',
    render: context => <ReadonlyPage context={context} />,
    play: () => clickButton('Add SessionStart hook'),
  },
  {
    id: 'ST-164',
    name: 'Plan hook dialog, review',
    render: context => (
      <ReadonlyPage
        context={context}
        answer={answerFor('inspect-hook', resolved(hookReviewReply()))}
      />
    ),
    play: reviewHook,
  },
  {
    id: 'ST-165',
    name: 'Plan hook dialog error',
    render: context => (
      <ReadonlyPage
        context={context}
        answer={answerFor(
          'inspect-hook',
          rejected('context.mjs changed since it was read. Review it again.'),
        )}
      />
    ),
    play: reviewHook,
  },
  {
    id: 'ST-166',
    name: 'External messages, unavailable',
    render: context => <ExternalPage context={context} ready={false} />,
  },
  {
    id: 'ST-167',
    name: 'External messages, loading',
    render: context => (
      <ExternalPage
        context={context}
        overrides={{ externalSessionMessages: pending }}
      />
    ),
  },
  {
    id: 'ST-168',
    name: 'External messages, load error',
    render: context => (
      <ExternalPage
        context={context}
        overrides={{
          externalSessionMessages: rejected(
            'External message settings could not be read.',
          ),
        }}
      />
    ),
  },
  {
    id: 'ST-169',
    name: 'External messages, no devices hint',
    render: context => (
      <ExternalPage
        context={context}
        overrides={{
          listExternalInboxDevices: resolved([]),
          externalSessionMessages: resolved(
            externalSettings(context, { routes: false }),
          ),
        }}
      />
    ),
  },
  {
    id: 'ST-170',
    name: 'External messages, no sources',
    render: context => (
      <ExternalPage
        context={context}
        overrides={{
          externalSessionMessages: resolved(
            externalSettings(context, { routes: false }),
          ),
        }}
      />
    ),
  },
  {
    id: 'ST-171',
    name: 'External messages, sources list',
    render: context => <ExternalPage context={context} />,
  },
  {
    id: 'ST-172',
    name: 'Add source dialog',
    render: context => <ExternalPage context={context} />,
    play: addSource,
  },
  {
    id: 'ST-173',
    name: 'Add source error',
    render: context => (
      <ExternalPage
        context={context}
        overrides={{ externalSessionMessages: failingSave(context) }}
      />
    ),
    play: async () => {
      await addSource();
      await clickButton('Save source');
    },
  },
  {
    id: 'ST-174',
    name: 'External message history, entries',
    render: context => <ExternalPage context={context} />,
    play: () => clickButton('History'),
  },
  {
    id: 'ST-175',
    name: 'External message history, empty',
    render: context => (
      <ExternalPage
        context={context}
        overrides={{
          externalSessionMessages: resolved(
            externalSettings(context, { history: false }),
          ),
        }}
      />
    ),
    play: () => clickButton('History'),
  },
  {
    id: 'ST-176',
    name: 'Revoke source confirm',
    render: context => <ExternalPage context={context} />,
    play: () => clickButton('Revoke'),
  },
];
