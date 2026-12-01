import { HistorySearchDialog } from '@/features/search-history';
import type { RenderedScenario, ScenarioContext } from '../scenario';
import { localComputer, sshComputer } from '../fixtures/computers';
import { fixtureId } from '../fixtures/fixture-id';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import { DialogHarness } from './dialog-harness';

const QUERY = 'login';

const snippet = (text: string) => {
  const start = text.toLowerCase().indexOf(QUERY);
  return {
    text,
    ranges: start < 0 ? [] : [{ start, end: start + QUERY.length }],
  };
};

const historyApi = (context: ScenarioContext) =>
  stubApi({
    searchHistory: async (_input, hostId) => ({
      truncated: false,
      nextCursor: null,
      results:
        hostId === 'local'
          ? [
              {
                sessionId: fixtureId(7301, 1),
                messageId: null,
                title: 'Fix login form validation',
                directory: PROJECT_DIRECTORY,
                provider: 'Codex',
                role: 'title',
                snippet: snippet('Fix login form validation'),
                createdAt: context.clock.hoursAgo(3),
              },
              {
                sessionId: fixtureId(7301, 1),
                messageId: fixtureId(7301, 2),
                title: 'Fix login form validation',
                directory: PROJECT_DIRECTORY,
                provider: 'Codex',
                role: 'agent',
                snippet: snippet(
                  'The login form now rejects empty passwords before it submits.',
                ),
                createdAt: context.clock.hoursAgo(2),
              },
              {
                sessionId: fixtureId(7301, 3),
                messageId: fixtureId(7301, 4),
                title: 'Audit session cookies',
                directory: PROJECT_DIRECTORY,
                provider: 'Claude Code',
                role: 'operator',
                snippet: snippet('Check that login cookies are HttpOnly.'),
                createdAt: context.clock.hoursAgo(26),
              },
            ]
          : [],
    }),
    searchTranscripts: async () => ({
      indexedTranscripts: 42,
      skippedFiles: 1,
      truncated: false,
      results: [
        {
          provider: 'Claude Code',
          providerSessionId: fixtureId(7302, 1),
          directory: PROJECT_DIRECTORY,
          title: 'Spike: passwordless login',
          lastActivityAt: context.clock.hoursAgo(50),
          snippet: snippet('Try a passwordless login link for the demo.'),
        },
      ],
    }),
  });

export const historySearchScenario: RenderedScenario = {
  id: 'GA-13',
  name: 'History search results and transcript scope',
  overlay: true,
  render: context => (
    <DialogHarness
      render={close => (
        <HistorySearchDialog
          api={historyApi(context)}
          computers={[
            localComputer(),
            sshComputer({ status: 'disconnected' }),
            sshComputer({
              id: fixtureId(9001, 7),
              name: 'staging',
              instanceId: fixtureId(9002, 7),
            }),
          ]}
          initialQuery={QUERY}
          onClose={close}
          onOpenResult={() => undefined}
          onOpenTranscript={() => undefined}
          returnFocus={null}
        />
      )}
    />
  ),
};
