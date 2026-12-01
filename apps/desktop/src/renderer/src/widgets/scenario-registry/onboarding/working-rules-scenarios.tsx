import {
  codexStatusSchema,
  workingRulesReviewSchema,
  type DesktopApi,
} from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import { WorkingRules } from '@/widgets/onboarding/working-rules';
import type { Scenario, ScenarioContext } from '../scenario';
import {
  claudeReport,
  codexReport,
  failWith,
  never,
  ONBOARDING_FOLDER,
} from '../fixtures/onboarding-api';
import { buildProviderStates } from '../fixtures/provider-states';
import { pressText } from './onboarding-play';

const noop = () => undefined;

const workingRulesReview = workingRulesReviewSchema.parse({
  summary:
    'Use conventional commits and keep each commit small. Run bun run check before committing. Write code and documentation in English; discuss changes in Polish. Never push without explicit approval.',
  sources: [
    'C:/Users/dev/.claude/CLAUDE.md',
    `${ONBOARDING_FOLDER}/nesvo/AGENTS.md`,
  ],
  limited: true,
});

const codexWithoutModels = (): ProviderStates => ({
  'Claude Code': {
    status: claudeReport('missing', null),
    loading: false,
    error: '',
  },
  Codex: {
    status: codexStatusSchema.parse({ ...codexReport('ready'), models: [] }),
    loading: false,
    error: '',
  },
});

const workingRules = (
  context: ScenarioContext,
  reviewWorkingRules: DesktopApi['reviewWorkingRules'] = never,
  statuses = buildProviderStates(context.clock),
) => (
  <div className="p-4">
    <WorkingRules
      api={{ reviewWorkingRules }}
      directory={`${ONBOARDING_FOLDER}/nesvo`}
      statuses={statuses}
      onSetupAgents={noop}
    />
  </div>
);

const summarize = (root: HTMLElement) =>
  pressText(root, 'button', 'Summarize my rules');

export const workingRulesScenarios: Scenario[] = [
  {
    id: 'OB-43',
    name: 'Bring your working rules: idle with an agent chosen',
    width: 'chat',
    render: context => workingRules(context),
  },
  {
    id: 'OB-44',
    name: 'Working rules: no model available',
    width: 'chat',
    render: context => workingRules(context, undefined, codexWithoutModels()),
  },
  {
    id: 'OB-45',
    name: 'Working rules: summary running',
    width: 'chat',
    render: context => workingRules(context, never),
    play: summarize,
  },
  {
    id: 'OB-46',
    name: 'Working rules: error',
    width: 'chat',
    render: context =>
      workingRules(
        context,
        failWith('Claude Code stopped before the summary finished.'),
      ),
    play: summarize,
  },
  {
    id: 'OB-47',
    name: 'Working rules: summary with sources, limited',
    width: 'chat',
    render: context => workingRules(context, async () => workingRulesReview),
    play: summarize,
  },
];
