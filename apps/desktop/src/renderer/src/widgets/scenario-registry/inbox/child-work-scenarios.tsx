import { childWorkPageSchema, type ChildWorkPage } from '@nesvo/contracts';
import { WorkerDiff } from '@/widgets/delegations/worker-diff';
import { buildReview } from '../fixtures/reviews';
import { createSessionFactory } from '../fixtures/sessions';
import { byText, press, query, waitFor } from '../scenario-play';
import type { Scenario } from '../scenario';
import { ChildWorkHarness } from './child-work-harness';

type WorkOptions = {
  activity?: boolean;
  partial?: boolean;
  omitted?: boolean;
  truncated?: boolean;
  offline?: boolean;
  empty?: boolean;
  savedResult?: boolean;
  openResult?: boolean;
};

const noop = () => undefined;

const drawer = (
  id: string,
  name: string,
  options: WorkOptions = {},
): Scenario => ({
  id: `IN-67${id}`,
  name,
  width: options.openResult ? 'wide' : 'panel',
  play: options.openResult
    ? async root =>
        press(await waitFor(() => byText(root, 'button', 'Saved result v1')))
    : options.activity
      ? async root => {
          press(await waitFor(() => query(root, '[data-value="activity"]')));
        }
      : undefined,
  render: ({ clock }) => {
    const factory = createSessionFactory(clock, 1690);
    const coordinator = factory.session({
      title: 'Coordinate checkout validation',
      role: 'orchestrator',
    });
    const runId = factory.runId();
    const child = factory.session({
      title: 'Check the checkout smoke test',
      role: 'worker',
      parentId: coordinator.id,
      runId,
    });
    const itemId = factory.id();
    const page = (view: ChildWorkPage['view']) =>
      childWorkPageSchema.parse({
        sessionId: child.id,
        view,
        runId,
        snapshot: 'checkout-run-fixture',
        items: options.empty
          ? []
          : [
              {
                id: itemId,
                at: clock.minutesAgo(2),
                runId,
                ...(view === 'transcript'
                  ? {
                      view,
                      author: 'agent',
                      actor: 'agent',
                      state: options.partial ? 'running' : 'completed',
                      revision: 1,
                      partial: options.partial ?? false,
                      body: 'The smoke test checks keyboard submission and verifies the postal code error appears.',
                    }
                  : {
                      view,
                      kind: 'command',
                      status: 'completed',
                      label: 'Run checkout smoke tests',
                    }),
              },
            ],
        nextCursor: options.omitted ? 'checkout-older-page' : null,
        omitted: options.omitted ?? false,
        truncated: options.truncated ?? false,
        untrusted: true,
      });
    return (
      <ChildWorkHarness
        coordinator={coordinator}
        child={child}
        runId={runId}
        connected={!options.offline}
        api={{ readChildWork: async ({ view }) => page(view) }}
        review={options.savedResult ? buildReview(factory, child) : undefined}
        onClose={noop}
        onOpen={noop}
      />
    );
  },
});

const diff = (id: string, name: string, patch: string): Scenario => ({
  id: `IN-68${id}`,
  name,
  width: 'panel',
  render: () => <WorkerDiff patch={patch} truncated={false} />,
});

export const childWorkScenarios: Scenario[] = [
  drawer('a', 'Child work transcript'),
  drawer('b', 'Child work activity', { activity: true }),
  drawer('c', 'Partial child transcript', { partial: true }),
  drawer('d', 'Omitted child work and older page available', { omitted: true }),
  drawer('e', 'Truncated child work preview', { truncated: true }),
  drawer('f', 'Child computer offline', { offline: true }),
  drawer('g', 'No visible child messages', { empty: true }),
  drawer('h', 'Child work with saved result diff link', { savedResult: true }),
  drawer('i', 'Open the saved result diff from child work', {
    savedResult: true,
    openResult: true,
  }),
  diff(
    'a',
    'No text lines changed',
    'diff --git a/src/address.ts b/src/postal-code.ts\nsimilarity index 100%\nrename from src/address.ts\nrename to src/postal-code.ts\n',
  ),
  diff(
    'b',
    'Worker diff could not be displayed',
    'The saved patch does not contain a unified diff.',
  ),
  diff('c', 'No committed worker changes', ''),
];
