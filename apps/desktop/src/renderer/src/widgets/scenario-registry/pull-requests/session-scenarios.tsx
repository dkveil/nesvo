import type { PullRequest } from '@nesvo/contracts';
import { PullRequestCard } from '@/features/session-pull-request/pull-request-card';
import { Panel } from '@/shared/ui/panel';
import { fixtureId } from '../fixtures/fixture-id';
import { stubApi } from '../fixtures/stub-api';
import {
  focusVisible,
  query,
  settle,
  typeInto,
  waitFor,
} from '../scenario-play';
import { ChipHarness, type ChipMode } from './session-harness';
import { details, reference } from './fixtures';
import { click, clickLabel, nothing, sequence } from './play';
import { letter, scenario } from './scenarios';

const chip = (
  id: string,
  name: string,
  mode: ChipMode,
  play?: Parameters<typeof scenario>[3],
) =>
  scenario(
    id,
    name,
    context => <ChipHarness context={context} mode={mode} />,
    play,
    'chat',
  );

const link = (root: HTMLElement) => clickLabel(root, 'Link a pull request');
const find = sequence(link, () => click(document, 'Find pull request'));
const showTitle = async (root: HTMLElement) => {
  const trigger = await waitFor(() =>
    query(root, '[data-session-pull-request][aria-label*="Checks passing"]'),
  );
  if (!trigger) throw new Error('The session pull request chip did not load');
  focusVisible(trigger);
  await settle();
};

export const sessionScenarios = [
  chip('151', 'Linked pull request chip', 'linked', showTitle),
  chip('152', 'Merged chip with Finish after merge', 'merged'),
  chip('153a', 'Link chip absent on an offline computer', 'offline'),
  chip('153b', 'Link chip absent with the feature switched off', 'feature-off'),
  chip('154', 'Looking for a pull request on the branch', 'pending', find),
  chip('155', 'No pull request found for the branch', 'missing', find),
  chip('156', 'Find uses the session branch', 'find', link),
  chip('157', 'Found a pull request for the branch', 'found', find),
  chip('158', 'Find pull request failed', 'error', find),
  chip(
    '159',
    'Invalid pasted pull request link',
    'find',
    sequence(link, async () => {
      const field = await waitFor(() =>
        query(document, '#session-pull-request-link'),
      );
      typeInto(field, 'github.com/atlas/atlas-web');
      await click(document, 'Link', '[role="dialog"] button[type="submit"]');
    }),
  ),
  ...(['approved', 'changes-requested', 'review-required'] as const).map(
    (reviewDecision, index) =>
      scenario(
        `160${letter(index)}`,
        `Pull request card: ${reviewDecision}`,
        ({ clock }) => (
          <Panel className="mt-4">
            <PullRequestCard
              hostId={fixtureId(8821, index + 1)}
              reference={reference}
              api={stubApi({
                readPullRequest: async (): Promise<PullRequest> =>
                  details(clock, { reviewDecision }),
              })}
              unavailableReason=""
              onReview={nothing}
              onOpen={nothing}
            />
          </Panel>
        ),
        undefined,
        'chat',
      ),
  ),
];
