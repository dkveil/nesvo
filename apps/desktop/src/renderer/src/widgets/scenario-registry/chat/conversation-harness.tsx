import { useState, type ComponentProps, type ReactNode } from 'react';
import type { Review } from '@/entities/review';
import { providerModes, type Session } from '@/entities/session';
import { attachmentSupport } from '@/features/attach-files/attachment-support';
import type { ComposerAttachment } from '@/features/attach-files/use-composer-attachments';
import type { FileReference } from '@/features/file-mentions/references';
import type { SelectedSkill } from '@/features/select-skill';
import { Conversation, type ModelSelection } from '@/widgets/conversation';
import { Delegations } from '@/widgets/delegations';
import { StageRecord } from '@/widgets/session-stages';
import type { StageActions } from '@/widgets/session-stages/use-stage-decisions';
import { scenarioStageActions } from './decision-actions';
import type { ScenarioContext } from '../scenario';
import { buildProviderStates } from '../fixtures/provider-states';
import { PREVIEW_PNG_BASE64 } from '../fixtures/preview-image';
import { stubApi } from '../fixtures/stub-api';
import { messageLinkScope } from './message-link-scope';

type ConversationProps = ComponentProps<typeof Conversation>;

type ConversationHarnessProps = Partial<
  Omit<ConversationProps, 'attachments' | 'references'>
> & {
  context: ScenarioContext;
  session: Session;
  attachmentItems?: ComposerAttachment[];
  attachmentNotice?: string;
  referenceItems?: FileReference[];
  stageActions?: Partial<StageActions>;
  delegationPending?: Record<string, boolean>;
  restartError?: string;
  delegationsSlot?: ReactNode;
  reviews?: Review[];
};

const noop = () => undefined;
const pending = () => new Promise<never>(() => undefined);
const validateNothing = async () => null;

export const ConversationHarness = ({
  context,
  session,
  attachmentItems = [],
  attachmentNotice = '',
  referenceItems = [],
  stageActions,
  delegationPending = {},
  restartError = '',
  delegationsSlot,
  reviews = [],
  workers = [],
  draft: initialDraft = '',
  selectedSkill: initialSkill = null,
  pendingSelection: initialSelection = null,
  pendingMode: initialMode = null,
  validateApprovalRule = validateNothing,
  computerName = 'Studio PC',
  ...props
}: ConversationHarnessProps) => {
  const [draft, setDraft] = useState(initialDraft);
  const [skill, setSkill] = useState<SelectedSkill | null>(initialSkill);
  const [references, setReferences] = useState(referenceItems);
  const [selection, setSelection] = useState<ModelSelection | null>(
    initialSelection,
  );
  const [mode, setMode] = useState(initialMode);
  const statuses = props.statuses ?? buildProviderStates(context.clock);
  const actions = scenarioStageActions(stageActions);
  return (
    <Conversation
      session={session}
      focusTarget=""
      messageTarget={null}
      workers={workers}
      messageLinks={messageLinkScope(session)}
      turnReviews={reviews}
      onOpenTurnDiff={noop}
      onOpenChild={noop}
      renderStageRecord={record => (
        <StageRecord session={session} record={record} actions={actions} />
      )}
      delegations={
        delegationsSlot ?? (
          <Delegations
            session={session}
            children={workers}
            enabled
            worktreeActions
            pending={delegationPending}
            restartEnabled
            restartPending={false}
            restartError={restartError}
            onContinueWorkers={noop}
            onDecision={noop}
            onPlanDecision={noop}
            onSelect={noop}
            onWorkerWorktree={pending}
          />
        )
      }
      draft={draft}
      onDraft={setDraft}
      selectedSkill={skill}
      onSkillChange={setSkill}
      connected
      skillApi={stubApi()}
      sending={false}
      canSend
      otherRun={false}
      approvalsEnabled
      approvalPending={{}}
      validateApprovalRule={validateApprovalRule}
      computerName={computerName}
      onOpenProviderSettings={noop}
      onApproval={noop}
      error=""
      onManageBudget={noop}
      onSend={noop}
      onStop={noop}
      onLocalCommand={noop}
      references={{ items: references, onChange: setReferences }}
      fileMentionEnabled
      searchFiles={() => new Promise(() => undefined)}
      onResend={noop}
      canQueue
      activeQueueSend
      onQueuedCancel={noop}
      onQueuedStart={noop}
      onQueuedEdit={noop}
      statuses={statuses}
      onRefreshProvider={noop}
      pendingSelection={selection}
      onSelectModel={setSelection}
      modes={providerModes(session.provider, statuses[session.provider].status)}
      pendingMode={mode}
      onSelectMode={setMode}
      canChangeMode
      canPlan
      onLoadEarlier={async () => true}
      attachments={{
        items: attachmentItems,
        notice: attachmentNotice,
        api: stubApi({
          readAttachment: async ({ id }) => ({
            id,
            mediaType: 'image/png',
            data: PREVIEW_PNG_BASE64,
          }),
        }),
        onAdd: noop,
        onPlace: noop,
        onRemove: noop,
        onNotice: noop,
        support: attachmentSupport({
          provider: session.provider,
          model: session.model,
          modelLabel: session.model,
          state: statuses[session.provider],
          capabilities: [
            'message-attachments',
            'file-attachments',
            'inline-attachments',
          ],
        }),
      }}
      {...props}
    />
  );
};
