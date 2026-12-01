import type { Computer, CostBudget } from '@nesvo/contracts';
import { CostsView } from '@/widgets/costs';
import { localComputer, sshComputer } from '../fixtures/computers';
import { buildGroup } from '../fixtures/housekeeping';
import { createSessionFactory } from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import {
  byLabel,
  byText,
  focusVisible,
  openMenu,
  press,
  query,
  typeInto,
  waitFor,
} from '../scenario-play';
import type { Scenario, ScenarioPlay, ScenarioSet } from '../scenario';
import {
  buildBudgets,
  buildCostReport,
  costTotals,
  unpriced,
} from './fixtures';

type CostOptions = {
  status?: Computer['status'];
  capable?: boolean;
  computers?: boolean;
  load?: 'loading' | 'error' | 'breakdown';
  variant?: Parameters<typeof buildCostReport>[3];
  budgets?:
    'under' | 'over' | 'unknown' | 'scopes' | 'unavailable' | 'directory';
  scrollToBudgets?: boolean;
};

const noop = () => undefined;
const pending = () => new Promise<never>(() => undefined);

const data = (
  options: CostOptions,
  clock: Parameters<typeof createSessionFactory>[0],
) => {
  const factory = createSessionFactory(clock, 1700);
  const group = buildGroup({ clock, id: factory.id(), name: 'Checkout' });
  const session = factory.session({
    title: 'Audit checkout validation',
    groupId: group.id,
  });
  const base = { limitUsd: 25, period: 'month', action: 'warn' } as const;
  const computerBudget: CostBudget = {
    ...base,
    id: factory.id(),
    scope: 'computer',
  };
  const missingBudget: CostBudget = {
    ...base,
    id: factory.id(),
    scope: 'session',
    target: factory.id(),
  };
  const budgets: CostBudget[] =
    options.budgets === 'scopes'
      ? [
          computerBudget,
          {
            ...base,
            id: factory.id(),
            scope: 'directory',
            target: session.directory,
          },
          {
            ...base,
            id: factory.id(),
            action: 'refuse-new-turns',
            scope: 'group',
            target: group.id,
          },
          { ...base, id: factory.id(), scope: 'session', target: session.id },
          { ...base, id: factory.id(), scope: 'group', target: factory.id() },
          missingBudget,
        ]
      : options.budgets === 'over'
        ? [
            computerBudget,
            { ...computerBudget, id: factory.id(), action: 'refuse-new-turns' },
          ]
        : options.budgets === 'directory'
          ? [
              {
                ...base,
                id: factory.id(),
                scope: 'directory',
                target: session.directory,
              },
            ]
          : options.budgets === 'unavailable'
            ? [missingBudget]
            : options.budgets
              ? [computerBudget]
              : [];
  const api = stubApi({
    subscribe: () => noop,
    readCosts: async input => {
      if (
        options.load === 'loading' ||
        (options.load === 'breakdown' && input.groupBy !== 'model')
      )
        return pending();
      if (options.load === 'error')
        throw new Error('The transcript scan could not read the usage index.');
      return buildCostReport(
        clock,
        input,
        session.id,
        options.variant ?? 'normal',
      );
    },
    listCostBudgets: async () =>
      buildBudgets(
        budgets.map(budget => ({
          budget,
          totals:
            options.budgets === 'unknown'
              ? unpriced
              : costTotals(options.budgets === 'over' ? { costUsd: 28.5 } : {}),
        })),
      ),
    createCostBudget: async () => {
      throw new Error('Budget could not be saved. Reconnect and try again.');
    },
    deleteCostBudget: async () => {
      throw new Error('Budget could not be deleted. Reconnect and try again.');
    },
  });
  return { api, group, session };
};

const section = (root: HTMLElement, label: string) =>
  query(root, `section[aria-label="${label}"]`);
const choose =
  (group: string, value: string): ScenarioPlay =>
  async root =>
    press(
      await waitFor(() =>
        query(root, `[aria-label="${group}"] [data-value="${value}"]`),
      ),
    );
const choosePeriod = (value: string) => choose('Cost period', value);
const chooseGrouping = (value: string) => choose('Group costs by', value);

const action =
  (label: string, area?: string): ScenarioPlay =>
  async root =>
    press(
      await waitFor(() =>
        byText(area ? (section(root, area) ?? root) : root, 'button', label),
      ),
    );

const newBudget = action('New budget', 'Budgets');
const editBudget = action('Edit', 'Budgets');
const budgetSubmit =
  (value: string): ScenarioPlay =>
  async root => {
    await newBudget(root);
    typeInto(await waitFor(() => query(document, '#budget-limit')), value);
    const button = byText(document, 'button', 'Save budget');
    press(button);
  };

const cost = (
  id: string,
  name: string,
  options: CostOptions = {},
  play?: ScenarioPlay,
  overlay?: boolean,
): Scenario => ({
  id: `CO-${id}`,
  name,
  play,
  overlay,
  width: 'wide',
  render: ({ clock }) => {
    const { api, group, session } = data(options, clock);
    const computer = localComputer({
      status: options.status ?? 'connected',
      ...(options.capable === false ? { capabilities: [] } : {}),
    });
    return (
      <CostsView
        api={api}
        computers={options.computers ? [computer, sshComputer()] : [computer]}
        sessions={[session]}
        initialHostId={computer.id}
        showBudgets={options.scrollToBudgets ?? false}
        groupsByHost={{ local: { revision: 1, groups: [group] } }}
        onSession={noop}
      />
    );
  },
});

const budgets = (variant: CostOptions['budgets'] = 'under'): CostOptions => ({
  budgets: variant,
  scrollToBudgets: true,
});

export const costsScenarioSet: ScenarioSet = {
  id: 'costs',
  label: 'Costs',
  areas: [
    {
      id: 'costs',
      title: 'Costs',
      scenarios: [
        cost('01', 'Day totals and breakdown', {}, choosePeriod('day')),
        cost('02', 'Week totals and daily cost'),
        cost('03', 'Month totals and daily cost', {}, choosePeriod('month')),
        cost(
          '04',
          'Computer selection',
          { computers: true },
          async root =>
            openMenu(await waitFor(() => byLabel(root, 'Computer'))),
          true,
        ),
        cost('05a', 'Computer connecting', { status: 'connecting' }),
        cost('05b', 'Computer syncing', { status: 'syncing' }),
        cost('06', 'Computer offline', { status: 'disconnected' }),
        cost('07', 'Costs capability unavailable', { capable: false }),
        cost('08', 'Loading transcript costs', { load: 'loading' }),
        cost('09', 'Transcript scan failed', { load: 'error' }),
        cost('11', 'No usage in this period', { variant: 'empty' }),
        cost('12', 'Cache savings in usage totals'),
        cost('13', 'Token counts unavailable', { variant: 'unavailable' }),
        cost('14a', 'Estimated usage with unpriced turns'),
        cost('14b', 'Provider-reported usage with unpriced turns', {
          variant: 'reported',
        }),
        ...(['week', 'month'] as const).map((range, index) =>
          cost(
            `15${index === 0 ? 'a' : 'b'}`,
            `Partial ${range} and chart tooltip`,
            {},
            async root => {
              await choosePeriod(range)(root);
              focusVisible(
                await waitFor(() =>
                  query(
                    root,
                    `[aria-label="Transcript cost by date"] [tabindex="0"][aria-label]`,
                  ),
                ),
              );
            },
          ),
        ),
        cost('16', 'Clickable top sessions'),
        cost('17', 'Unpriced top session', { variant: 'unpriced' }),
        cost('18', 'Breakdown by provider', {}, chooseGrouping('provider')),
        cost('19', 'Breakdown by model'),
        cost(
          '20',
          'Breakdown by project folder',
          {},
          chooseGrouping('directory'),
        ),
        cost('21', 'Breakdown by session group', {}, chooseGrouping('group')),
        cost(
          '22',
          'Loading a new breakdown',
          { load: 'breakdown' },
          chooseGrouping('provider'),
        ),
        cost('23', 'Breakdown with a long label', { variant: 'long' }),
        cost('24', 'No budgets', { scrollToBudgets: true }),
        cost('25', 'Budget below its limit', budgets()),
        cost('26', 'Budgets over the limit', budgets('over')),
        cost('27', 'Warning and refusing new turns', budgets('over')),
        cost('28', 'Unknown budget spend', budgets('unknown')),
        cost('29', 'Budget scopes and unavailable targets', budgets('scopes')),
        cost('30', 'Budget with mixed transcript cost coverage', budgets()),
        cost('31', 'New budget dialog', budgets(), newBudget, true),
        cost(
          '32',
          'Edit project folder budget',
          budgets('directory'),
          editBudget,
          true,
        ),
        cost(
          '33',
          'Computer budget has no target field',
          budgets(),
          editBudget,
          true,
        ),
        cost(
          '34',
          'Budget amount validation',
          budgets(),
          budgetSubmit('0'),
          true,
        ),
        cost(
          '35',
          'Budget target unavailable',
          budgets('unavailable'),
          editBudget,
          true,
        ),
        cost('36', 'Budget save error', budgets(), budgetSubmit('40'), true),
        cost(
          '37a',
          'Delete budget confirmation',
          budgets(),
          action('Delete', 'Budgets'),
          true,
        ),
        cost(
          '37b',
          'Delete budget error',
          budgets(),
          async root => {
            await action('Delete', 'Budgets')(root);
            press(
              await waitFor(() =>
                byText(
                  document,
                  '[role="alertdialog"] button',
                  'Delete budget',
                ),
              ),
            );
          },
          true,
        ),
      ],
    },
  ],
};
