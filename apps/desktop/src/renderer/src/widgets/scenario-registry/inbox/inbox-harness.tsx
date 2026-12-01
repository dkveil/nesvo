import {
  assistantUndoResultSchema,
  claudeStatusSchema,
  codexStatusSchema,
  configurationInboxLookupResultSchema,
  configurationProfileSchema,
  configurationResultSchema,
  gateRuleOverviewSchema,
  type ConfigurationChange,
  type DecisionRoute,
  type DesktopApi,
  type GateRuleProposal,
} from '@nesvo/contracts';
import { useMemo, useState, type ComponentProps } from 'react';
import { ReviewInbox } from '@/widgets/review-inbox';
import { LessonInbox } from '@/widgets/lesson-inbox';
import { AutonomyInboxView } from '@/features/computer-autonomy/autonomy-inbox';
import { inboxItemKey } from '@/features/inbox-rules';
import {
  scenarioReviewDecisions,
  scenarioStageActions,
} from '../chat/decision-actions';
import { localComputer } from '../fixtures/computers';
import { FixtureEnvironment } from '../fixtures/fixture-environment';
import { FIXTURE_HASH } from '../fixtures/fixture-id';
import { buildProviderStates } from '../fixtures/provider-states';
import { PROJECT_DIRECTORY, type SessionFactory } from '../fixtures/sessions';
import {
  stubApi,
  stubConfigurationApi,
  stubWorkflowsApi,
} from '../fixtures/stub-api';
import { automaticRows, lessonOverview } from './secondary-fixtures';

type InboxProps = ComponentProps<typeof ReviewInbox>;
export type InboxData = Partial<
  Pick<
    InboxProps,
    | 'reviews'
    | 'workflowRuns'
    | 'workflowSteps'
    | 'sessions'
    | 'loading'
    | 'error'
    | 'operationErrors'
    | 'approvalPending'
    | 'automations'
    | 'originLabel'
    | 'ruleItems'
    | 'blockedReason'
    | 'decisionErrors'
  >
> & {
  offline?: boolean;
  hiddenFeatures?: boolean;
  gateProposals?: GateRuleProposal[];
  gateErrors?: string[];
  groupResponse?: 'pending' | 'partial';
  assistant?: 'pending' | DecisionRoute;
  configurationChanges?: ConfigurationChange[];
  automatic?: boolean;
  lessons?: 'ready' | 'error';
};

const noop = () => undefined;
const resolve = async () => undefined;
const pending = () => new Promise<never>(() => undefined);

export const InboxHarness = ({
  data,
  factory,
}: {
  data: InboxData;
  factory: SessionFactory;
}) => {
  const { clock } = factory;
  const [proposals, setProposals] = useState(data.gateProposals ?? []);
  const [ruleErrors, setRuleErrors] = useState<Record<string, string>>({});
  const sessions = useMemo(() => data.sessions ?? [], [data.sessions]);
  const computers = useMemo(
    () => [
      localComputer({ status: data.offline ? 'disconnected' : 'connected' }),
    ],
    [data.offline],
  );
  const available = !data.offline;
  const api = useMemo(() => {
    const providers = buildProviderStates(clock);
    const gateRules: DesktopApi['gateRules'] = async input => {
      if (input.action !== 'decide')
        return gateRuleOverviewSchema.parse({
          enabled: true,
          generation: null,
          proposals,
        });
      const { decision } = input;
      const proposal = proposals.find(row => row.id === decision.proposalId);
      if (!proposal) throw new Error('The saved proposal is unavailable.');
      const status = decision.action === 'dismiss' ? 'dismissed' : 'accepted';
      const changed = {
        ...proposal,
        status,
        revision: proposal.revision + 1,
        changeId: status === 'accepted' ? factory.id() : null,
      };
      const overview = gateRuleOverviewSchema.parse({
        enabled: true,
        generation: null,
        proposals: [changed],
      });
      setProposals(previous => previous.filter(row => row.id !== proposal.id));
      return overview;
    };
    return stubApi({
      subscribe: () => noop,
      configuration: stubConfigurationApi({
        profile: async () =>
          configurationProfileSchema.parse({
            experimentalFeatures: data.hiddenFeatures
              ? { mode: 'selected', areas: [] }
              : { mode: 'all' },
          }),
        history: async () =>
          configurationResultSchema.parse({
            ok: true,
            kind: 'history',
            page: { changes: data.configurationChanges ?? [], next: null },
          }),
        lookup: async ({ subject }) =>
          configurationInboxLookupResultSchema.parse({
            sessionId: null,
            context: {
              sessionId:
                subject && 'sessionId' in subject ? subject.sessionId : null,
              explanation:
                'This operation needs an explicit decision before the session can continue.',
              route:
                data.assistant === 'pending'
                  ? null
                  : (data.assistant ?? 'inbox'),
              rule: null,
              routing: null,
            },
          }),
      }),
      codexStatus: async () =>
        data.assistant === 'pending'
          ? pending()
          : codexStatusSchema.parse(providers.Codex.status),
      claudeStatus: async () =>
        data.assistant === 'pending'
          ? pending()
          : claudeStatusSchema.parse(providers['Claude Code'].status),
      gateRules,
      workflows: stubWorkflowsApi({
        assistantUndo: async (_hostId, { conversationId, changeId }) =>
          assistantUndoResultSchema.parse({
            status: 'undone',
            change: {
              conversationId,
              changeId,
              messageId: factory.id(),
              kind: 'gate-rule',
              sequence: 1,
              op: 'create',
              directory: PROJECT_DIRECTORY,
              target: {
                type: 'definition',
                root: 'project',
                path: 'gate-rules/rule-0101.md',
                name: 'rule-0101',
              },
              before: null,
              after: { type: 'hash', hash: FIXTURE_HASH },
              summary: 'Save the checkout validation rule',
              createdBy: 'gate-rule-proposal',
              at: clock.minutesAgo(2),
              status: 'undone',
              undoneAt: clock.minutesAgo(1),
            },
          }),
      }),
      claudeAutonomy: async () => ({
        fullAccessEnabled: false,
        rules: [],
        validation: { error: null },
      }),
      readLessons: async () => {
        if (data.lessons === 'error')
          throw new Error('Could not read the lessons on this computer.');
        return lessonOverview(factory, sessions[0]?.id ?? factory.id());
      },
    });
  }, [clock, data, factory, proposals, sessions]);
  const resolutions = useMemo(
    () =>
      data.automatic
        ? automaticRows(factory, sessions[0]?.id ?? factory.id())
        : [],
    [data.automatic, factory, sessions],
  );
  return (
    <FixtureEnvironment clock={clock} api={api}>
      <ReviewInbox
        {...scenarioReviewDecisions({
          blockedReason: data.blockedReason ?? '',
          decisionErrors: data.decisionErrors ?? {},
        })}
        sessions={sessions}
        reviews={data.reviews ?? []}
        workflowRuns={data.workflowRuns ?? []}
        workflowSteps={data.workflowSteps ?? []}
        loading={data.loading ?? false}
        error={data.error ?? ''}
        computers={computers}
        operationEnabled={available}
        isOperationEnabled={() => available}
        operationErrors={data.operationErrors ?? {}}
        approvalPending={data.approvalPending ?? {}}
        delegationPending={{}}
        parentPending={{}}
        onParent={noop}
        onApproval={data.groupResponse === 'pending' ? pending : noop}
        onDelegation={noop}
        onContinueCoordinator={resolve}
        onSession={noop}
        onDiff={noop}
        onReply={resolve}
        onRefresh={noop}
        automations={data.automations ?? []}
        automationPending={{}}
        automationErrors={{}}
        onAutomation={noop}
        onAutomationDecision={noop}
        onAutomationResolve={noop}
        originLabel={data.originLabel}
        automatic={
          data.automatic
            ? (history, showHistory) => (
                <AutonomyInboxView
                  computers={computers}
                  sessions={sessions}
                  rows={resolutions}
                  today={3}
                  undelivered={1}
                  history={history}
                  onHistory={showHistory}
                  onSession={noop}
                />
              )
            : undefined
        }
        lessons={
          data.lessons ? (
            <LessonInbox
              computers={computers}
              sessions={sessions}
              api={api}
              onSession={noop}
            />
          ) : undefined
        }
        gateRules={{
          rows: proposals.map(proposal => ({ hostId: 'local', proposal })),
          errors: data.gateErrors ?? [],
        }}
        stages={scenarioStageActions({ isEnabled: () => available })}
        ruleItems={data.ruleItems ?? []}
        rulePending={{}}
        ruleErrors={ruleErrors}
        onRuleDecision={item => {
          if (
            data.groupResponse === 'partial' &&
            item.subject === 'Windows smoke checks'
          )
            setRuleErrors(previous => ({
              ...previous,
              [inboxItemKey(item)]:
                'The Windows runner stopped before the decision could be sent.',
            }));
        }}
        onRuleOpenChanges={noop}
        onRuleOpenPullRequest={noop}
        routeOf={() => 'inbox'}
      />
    </FixtureEnvironment>
  );
};
