import { z } from 'zod';
import {
  branchLeaseSchema,
  branchLeaseInputSchema,
  type BranchLeaseInput,
  type BranchLease,
} from './branch-leases';
export * from './branch-leases';
import type { DesktopUpdatesApi } from './desktop-updates';
import {
  sessionMessageWatcherInputSchema,
  sessionMessageWatcherReplySchema,
  type SessionMessageWatcherInput,
  type SessionMessageWatcherReply,
} from './session-message-watchers';
import {
  externalSessionSettingsInputSchema,
  externalSessionSettingsSchema,
  type ExternalSessionSettingsInput,
  type ExternalSessionSettings,
} from './external-session-messages';
import {
  readonlyIntegrationInputSchema,
  readonlyIntegrationReplySchema,
  type ReadonlyIntegrationInput,
  type ReadonlyIntegrationReply,
} from './readonly-integrations';
import {
  providerUsageGateInputSchema,
  providerUsageGateSettingsSchema,
  providerUsageHoldSchema,
  type ProviderUsageGateInput,
  type ProviderUsageGateSettings,
} from './usage-gates';
import {
  worktreeProviderInputSchema,
  worktreeProviderReplySchema,
  type WorktreeProviderInput,
  type WorktreeProviderReply,
} from './worktree-providers';
import {
  repositoryTrustSettingsInputSchema,
  repositoryTrustSettingsSchema,
  type RepositoryTrustSettingsInput,
  type RepositoryTrustSettings,
} from './repository-trust';
import {
  chooseDirectoryResultSchema,
  onboardingOpenSchema,
  reviewWorkingRulesSchema,
  workingRulesReviewSchema,
  type ReviewWorkingRulesInput,
  type WorkingRulesReview,
} from './onboarding';
export * from './onboarding';
export * from './configuration';
export * from './feature-maturity';
export * from './configuration-settings';
export * from './configuration-decisions';
export * from './configuration-operations';
export * from './configuration-inbox';
import type {
  DesktopConfigurationOwnerInput,
  DesktopConfigurationOwnerResult,
} from './configuration-owner-flow';
export * from './configuration-owner-flow';
export * from './setup-profile';
export * from './setup-detection';
export * from './setup-assistant';
import { setupAssistantInputSchema } from './setup-assistant';
import {
  setupDetectionInputSchema,
  setupDiagnosticsBatchSchema,
  setupScanSchema,
} from './setup-detection';
import {
  setupProfileInputSchema,
  setupProfileFragmentSchema,
  setupProfileReviewSchema,
} from './setup-profile';
import {
  configurationInboxContextSchema,
  configurationInboxLookupSchema,
  configurationInboxLookupResultSchema,
  configurationInboxSendSchema,
  configurationInboxSendResultSchema,
  type ConfigurationInboxLookup,
} from './configuration-inbox';
import {
  configurationChangeSchema,
  configurationDecisionSchema,
  configurationDeviceSchema,
  configurationEnrollmentSchema,
  configurationEnrollSchema,
  configurationDeviceGrantsSchema,
  configurationHistoryInputSchema,
  configurationInspectDraftSchema,
  projectBrowserSettingInputSchema,
  diskSpaceSettingInputSchema,
  toolPathSettingInputSchema,
  restrictionSettingInputSchema,
  configurationMutationSchema,
  configurationOwnerFlowFinishSchema,
  configurationOwnerFlowStartSchema,
  configurationRequestSchema,
  configurationReceiptSchema,
  configurationErrorSchema,
  configurationResultSchema,
  configurationProfileInputSchema,
  configurationProfileSchema,
  configurationTargetSchema,
  configurationUndoSchema,
  type ConfigurationHistoryInput,
  type ConfigurationResult,
  type ConfigurationDevice,
  type ConfigurationEnrollment,
  type ConfigurationProfile,
} from './configuration';
import {
  claudeAutonomyInputSchema,
  claudeAutonomySchema,
  type ClaudeAutonomy,
  type ClaudeAutonomyInput,
} from './claude-autonomy';
import {
  autonomyResolutionSchema,
  computerAutonomyInputSchema,
  computerAutonomyResultSchema,
  computerAutonomySchema,
  type ComputerAutonomyInput,
  type ComputerAutonomyResult,
} from './computer-autonomy';
import {
  retentionDaysSchema,
  transcriptRetentionSchema,
  type TranscriptRetention,
  type RestrictionStatus,
} from './data-policy';
export * from './data-policy';
import {
  createProviderProfileSchema,
  providerProfileListSchema,
  providerProfileSelectionSchema,
  removeProviderProfileSchema,
  renameProviderProfileSchema,
  type CreateProviderProfileInput,
  type ProviderProfile,
  type ProviderProfileSelection,
  type RenameProviderProfileInput,
} from './provider-profiles';
import {
  adoptConversationSchema,
  conversationImportCatalogSchema,
  listConversationsSchema,
  type AdoptConversationInput,
  type ConversationImportCatalog,
  type ListConversationsInput,
} from './conversation-import';
import {
  adoptManagerImportSchema,
  listManagerImportSchema,
  managerImportCatalogSchema,
  managerImportResultSchema,
  type AdoptManagerImportInput,
  type ListManagerImportInput,
  type ManagerImportCatalog,
  type ManagerImportResult,
} from './manager-import';
import {
  setSessionTerminalSchema,
  type OpenSessionTerminalInput,
  type SetSessionTerminalInput,
} from './terminal-handoff';
import {
  transcriptSearchInputSchema,
  transcriptSearchPageSchema,
  type TranscriptSearchInput,
  type TranscriptSearchPage,
} from './transcript-search';
import {
  costBudgetListSchema,
  costBudgetSchema,
  costReportSchema,
  createCostBudgetSchema,
  deleteCostBudgetSchema,
  readCostsSchema,
  type CostBudget,
  type CostBudgetList,
  type CostReport,
  type CreateCostBudgetInput,
  type ReadCostsInput,
} from './costs';
import type { MobileGatewayStatus, MobilePairing } from './mobile';
import type {
  AppliedColorScheme,
  ColorScheme,
  InterfaceZoom,
} from './appearance';
import type { AttentionSession, DesktopAttention } from './attention';
import {
  databaseBackupSchema,
  type AboutInfo,
  type DatabaseBackup,
  type RendererErrorReport,
  type SaveTextFileInput,
  type SavedTextFile,
} from './diagnostics';
import {
  toolPathDiagnosticsSchema,
  type ToolPathDiagnostics,
} from './tool-path';
import {
  terminalEnvironmentDiagnosticsSchema,
  terminalEnvironmentInputSchema,
  terminalEnvironmentProbeInputSchema,
  terminalEnvironmentProbeSchema,
  type TerminalEnvironmentDiagnostics,
} from './terminal-environment';
import {
  getSessionSchema,
  readSessionMessagesSchema,
  sessionMessagePageSchema,
  sessionMessageUpsertSchema,
  sessionWindowSchema,
  type GetSessionInput,
  type ReadSessionMessagesInput,
  type SessionMessagePage,
} from './session-history';
import {
  historySearchInputSchema,
  historySearchPageSchema,
  type HistorySearchInput,
  type HistorySearchPage,
} from './history-search';
import {
  providerUsageInputSchema,
  providerUsageSchema,
  type ProviderUsageInput,
  type ProviderUsage,
} from './provider-usage';
import {
  hostCapabilitySchema,
  type Computer,
  type DesktopReview,
  type DesktopReviewDraft,
  type DesktopReviewPublishResult,
  type DesktopScheduledJob,
  type DesktopScheduledJobRun,
  type DesktopScheduledJobRunPage,
  type DesktopWorkflowRun,
  type DesktopWorkflowRunDetail,
  type DesktopWorkflowRunPage,
  type DesktopSession,
  type HostId,
  type OpenedSessionTerminal,
  type SshComputerInput,
  type WorkspaceEvent,
} from './computers';
import {
  claudeStatusSchema,
  codexStatusSchema,
  createSessionSchema,
  readSessionWorktreeSchema,
  sessionWorktreeStatusSchema,
  finishSessionWorktreeSchema,
  runSessionWorktreeSetupSchema,
  removeOrphanedSessionWorktreeSchema,
  sessionWorktreeSetupSchema,
  sessionWorktreeSetupResultSchema,
  orphanedSessionWorktreesSchema,
  orphanedSessionWorktreeRemovalSchema,
  type SessionWorktreeSetup,
  type SessionWorktreeSetupResult,
  type OrphanedSessionWorktrees,
  type OrphanedSessionWorktreeRemoval,
  type RunSessionWorktreeSetupInput,
  type RemoveOrphanedSessionWorktreeInput,
  sendMessageSchema,
  assignSessionWorkflowSchema,
  forkSessionSchema,
  restartSessionSchema,
  compactSessionSchema,
  queuedMessageRefSchema,
  startQueuedSchema,
  stopRunSchema,
  respondApprovalSchema,
  decideDelegationSchema,
  decideWorkerPlanSchema,
  type ClaudeStatus,
  type CodexStatus,
  type CreateSessionInput,
  type ReadSessionWorktreeInput,
  type SessionWorktreeStatus,
  type FinishSessionWorktreeInput,
  type SendMessageInput,
  type AssignSessionWorkflowInput,
  type ForkSessionInput,
  type RestartSessionInput,
  type CompactSessionInput,
  type QueuedMessageRefInput,
  type StartQueuedInput,
  type StopRunInput,
  type RespondApprovalInput,
  type DecideDelegationInput,
  type DecideWorkerPlanInput,
} from './sessions';
import {
  createSessionGroupSchema,
  deleteSessionGroupSchema,
  moveSessionGroupSchema,
  moveSessionSchema,
  renameSessionSchema,
  sessionGroupListSchema,
  setSessionArchivedSchema,
  setSessionPinnedSchema,
  updateSessionGroupSchema,
  type CreateSessionGroupInput,
  type DeleteSessionGroupInput,
  type MoveSessionGroupInput,
  type MoveSessionInput,
  type RenameSessionInput,
  type SessionGroupList,
  type SetSessionArchivedInput,
  type SetSessionPinnedInput,
  type UpdateSessionGroupInput,
} from './session-groups';
import {
  attachmentContentSchema,
  attachmentUploadSchema,
  readAttachmentSchema,
  stageAttachmentSchema,
  locateAttachmentSchema,
  attachmentLocationSchema,
  type AttachmentContent,
  type OpenAttachmentInput,
  type AttachmentUpload,
  type ReadAttachmentInput,
  type StageAttachmentInput,
} from './attachments';
import {
  SESSION_DELETE_BATCH_LIMIT,
  deleteSessionSchema,
  restoreSessionSchema,
  sessionDeletionSchema,
  type DeleteSessionInput,
  type DesktopSessionDeletion,
  type RestoreSessionInput,
} from './session-deletion';
import {
  reviewSchema,
  decideReviewSchema,
  type DecideReviewInput,
} from './reviews';
import {
  gitBranchSchema,
  readGitBranchSchema,
  listWorkspaceDirectorySchema,
  searchWorkspaceFilesSchema,
  readWorkspaceFileSchema,
  workspaceDirectorySchema,
  workspaceSearchSchema,
  workspaceFileSchema,
  type ListWorkspaceDirectoryInput,
  type SearchWorkspaceFilesInput,
  type ReadWorkspaceFileInput,
  type WorkspaceDirectory,
  type WorkspaceSearch,
  type WorkspaceFile,
  type ReadGitBranchInput,
  type GitBranch,
} from './workspace';
import {
  readSessionChangePatchSchema,
  readSessionChangesSchema,
  sessionChangePatchSchema,
  sessionChangesSchema,
  type ReadSessionChangePatchInput,
  type ReadSessionChangesInput,
  type SessionChangePatch,
  type SessionChanges,
} from './session-changes';
import {
  decideScheduledJobStartSchema,
  resolveScheduledJobSchema,
  deleteScheduledJobSchema,
  listScheduledJobRunsSchema,
  listScheduledJobsSchema,
  runScheduledJobNowSchema,
  saveScheduledJobSchema,
  scheduledJobListSchema,
  scheduledJobRunPageSchema,
  scheduledJobRunSchema,
  scheduledJobSchema,
  setScheduledJobActiveSchema,
  type SaveScheduledJobInput,
  type DecideScheduledJobStartInput,
  type ResolveScheduledJobInput,
} from './scheduled-jobs';
import {
  listMcpServersSchema,
  mcpConnectionRequestSchema,
  mcpConnectionListSchema,
  type McpConnectionRequest,
  type McpConnectionList,
  type McpProfileTarget,
  trustRepositoryMcpSchema,
  type TrustRepositoryMcpInput,
  mcpServerListSchema,
  type ListMcpServersInput,
  type McpServerList,
} from './mcp';
import { setSessionMcpSchema, type SetSessionMcpInput } from './mcp-selection';
import {
  discoverSkillsSchema,
  skillCatalogSchema,
  type DiscoverSkillsInput,
  type SkillCatalog,
} from './skills';
import {
  claudeCommandListSchema,
  listClaudeCommandsSchema,
  type ClaudeCommandList,
  type ListClaudeCommandsInput,
} from './claude-commands';
import {
  decideWorkflowGateSchema,
  definitionCatalogSchema,
  deleteWorkflowDefinitionSchema,
  getWorkflowRunSchema,
  listWorkflowDefinitionsSchema,
  listWorkflowRunsSchema,
  workflowDefinitionConflictSchema,
  workflowDefinitionRefusedSchema,
  workflowEvidenceSchema,
  workflowMetricsInputSchema,
  workflowMetricsSchema,
  workflowRunDetailSchema,
  workflowRunPageSchema,
  workflowRunSchema,
  workflowStepRecordSchema,
  readWorkflowEvidenceSchema,
  removeWorkflowWorktreeSchema,
  resolveWorkflowStepSchema,
  resumeWorkflowRunSchema,
  runWorkflowStepsSchema,
  saveWorkflowDefinitionSchema,
  skipWorkflowStepSchema,
  startWorkflowTaskSchema,
  stopWorkflowRunSchema,
  validateWorkflowDefinitionsSchema,
  workflowAssistantProposalEventSchema,
  workflowAssistantSendSchema,
  workflowAssistantTurnSchema,
  assistantChangeEventSchema,
  assistantChangeHistorySchema,
  assistantChangeRefusedEventSchema,
  assistantUndoResultSchema,
  assistantUndoSchema,
  listAssistantChangesSchema,
  prepareWorkflowShareSchema,
  importWorkflowBundleSchema,
  workflowShareDraftSchema,
  workflowImportResultSchema,
  type WorkflowSharingApi,
  type AssistantChangeHistory,
  type AssistantUndoInput,
  type AssistantUndoResult,
  type DecideWorkflowGateInput,
  type DefinitionCatalog,
  type DefinitionWriteResult,
  type DeleteWorkflowDefinitionInput,
  type ListWorkflowDefinitionsInput,
  type ListWorkflowRunsInput,
  type WorkflowEvidence,
  type WorkflowMetrics,
  type WorkflowMetricsInput,
  type ReadWorkflowEvidenceInput,
  type ResolveWorkflowStepInput,
  type RunWorkflowStepsInput,
  type SaveWorkflowDefinitionInput,
  type SkipWorkflowStepInput,
  type StartWorkflowTaskInput,
  type ValidateWorkflowDefinitionsInput,
  type WorkflowAssistantSendInput,
  type WorkflowAssistantTurn,
} from './workflows';
import {
  actOnPullRequestSchema,
  findSessionPullRequestSchema,
  linkSessionPullRequestSchema,
  listPullRequestsSchema,
  pullRequestActionResultSchema,
  pullRequestFilesSchema,
  pullRequestListSchema,
  pullRequestReferenceSchema,
  pullRequestSchema,
  pullRequestThreadsSchema,
  readPullRequestSchema,
  type ActOnPullRequestInput,
  type FindSessionPullRequestInput,
  type LinkSessionPullRequestInput,
  type ListPullRequestsInput,
  type PullRequest,
  type PullRequestActionResult,
  type PullRequestFiles,
  type PullRequestList,
  type PullRequestReference,
  type PullRequestThreads,
  type ReadPullRequestInput,
} from './pull-requests';
import {
  codeReviewSettingsSchema,
  deleteReviewConventionSchema,
  deleteReviewerProfileSchema,
  discardPullRequestReviewSchema,
  listPullRequestReviewsSchema,
  publishPullRequestReviewResultSchema,
  publishPullRequestReviewSchema,
  reviewDraftEventSchema,
  reviewDraftListSchema,
  reviewDraftSchema,
  saveReviewConventionSchema,
  saveReviewerProfileSchema,
  startPullRequestReviewSchema,
  updateReviewFindingSchema,
  type CodeReviewSettings,
  type DeleteReviewConventionInput,
  type DeleteReviewerProfileInput,
  type DiscardPullRequestReviewInput,
  type ListPullRequestReviewsInput,
  type PublishPullRequestReviewInput,
  type SaveReviewConventionInput,
  type SaveReviewerProfileInput,
  type StartPullRequestReviewInput,
  type UpdateReviewFindingInput,
} from './code-review';
import {
  addTrackedRepositorySchema,
  listTrackedPullRequestsSchema,
  removeTrackedRepositorySchema,
  reorderTrackedRepositoriesSchema,
  trackedPullRequestListsSchema,
  trackedRepositoryListSchema,
  trackedRepositorySuggestionListSchema,
  type AddTrackedRepositoryInput,
  type ListTrackedPullRequestsInput,
  type RemoveTrackedRepositoryInput,
  type ReorderTrackedRepositoriesInput,
  type TrackedPullRequestList,
  type TrackedRepository,
  type TrackedRepositorySuggestion,
} from './tracked-repositories';
import {
  runningAppListSchema,
  runningAppQuerySchema,
  type RunningAppList,
  type RunningAppQuery,
} from './running-apps';
import {
  externalInboxDeviceIdSchema,
  externalInboxDeviceNameSchema,
  externalInboxDevicesSchema,
  externalInboxEnrollmentSchema,
  externalInboxReplySchema,
  externalInboxRequestSchema,
  type ExternalInboxDevice,
  type InboxCliInstallation,
} from './external-inbox';
export * from './external-inbox';
import {
  decideInboxItemSchema,
  deleteInboxRuleSchema,
  inboxItemSchema,
  inboxRuleCatalogSchema,
  inboxRuleProposalSchema,
  inboxRuleValidationSchema,
  inboxSettingsSchema,
  listInboxRulesSchema,
  proposeInboxRuleSchema,
  saveInboxRuleSchema,
  setInboxRuleEnabledSchema,
  validateInboxRuleSchema,
  type DecideInboxItemInput,
  type DeleteInboxRuleInput,
  type InboxItem,
  type InboxRuleCatalog,
  type InboxRuleProposal,
  type InboxRuleValidation,
  type InboxSettings,
  type ListInboxRulesInput,
  type ProposeInboxRuleInput,
  type SaveInboxRuleInput,
  type SetInboxRuleEnabledInput,
  type ValidateInboxRuleInput,
} from './inbox-rules';
import {
  defaultSessionFolderSchema,
  setDefaultSessionFolderSchema,
  type DefaultSessionFolder,
} from './default-session-folder';
import {
  decideSessionWorktreeRecipeSchema,
  deleteWorktreeRecipeSchema,
  matchWorktreeRecipeSchema,
  readSessionWorktreeRecipeSchema,
  saveWorktreeRecipeSchema,
  startWorktreeRecipeTrialSchema,
  worktreeRecipeListSchema,
  worktreeRecipeMatchSchema,
  worktreeRecipeRunSchema,
  worktreeRecipeTrialRefSchema,
  type DecideSessionWorktreeRecipeInput,
  type DeleteWorktreeRecipeInput,
  type MatchWorktreeRecipeInput,
  type ReadSessionWorktreeRecipeInput,
  type SaveWorktreeRecipeInput,
  type StartWorktreeRecipeTrialInput,
  type WorktreeRecipe,
  type WorktreeRecipeMatch,
  type WorktreeRecipeRun,
  type WorktreeRecipeTrialRefInput,
} from './worktree-recipes';
import {
  answerSessionQuestionSchema,
  coordinatorPolicySchema,
  decideSessionParentSchema,
  workerWorktreeInputSchema,
  ownerChildWorkInputSchema,
  childWorkPageSchema,
  ownerSteerInputSchema,
  decideSteeringInputSchema,
  sessionSteerResultSchema,
  coordinatorWakeTargetSchema,
  coordinatorWakeStateSchema,
  type CoordinatorWakeState,
  type SetCoordinatorWakeInput,
  type CoordinatorDeliveryReceipt,
  type ContinueCoordinatorDeliveryInput,
  type SessionSteerResult,
  type OwnerSteerInput,
  type DecideSteeringInput,
  type ChildWorkPage,
  type OwnerChildWorkInput,
  setCoordinatorWakeSchema,
  continueCoordinatorDeliverySchema,
  coordinatorDeliveryReceiptSchema,
  continueCoordinatorSchema,
  continueWorkerSchema,
  type ContinueWorkerInput,
  type ContinueCoordinatorInput,
  workerWorktreeResultSchema,
  type WorkerWorktreeInput,
  type WorkerWorktreeResult,
  decideSessionPlanSchema,
  type AnswerSessionQuestionInput,
  type CoordinatorPolicy,
  type DecideSessionParentInput,
  type DecideSessionPlanInput,
} from './session-control';
import {
  saveWorkflowLaunchPolicySchema,
  workflowLaunchPolicyStateSchema,
  type SaveWorkflowLaunchPolicyInput,
  type WorkflowLaunchPolicyState,
} from './workflow-launch-policy';
import {
  decideLessonSchema,
  lessonOverviewSchema,
  lessonSettingsSchema,
  proposeLessonsSchema,
  type DecideLessonInput,
  type LessonOverview,
  type LessonSettings,
  type ProposeLessonsInput,
} from './lessons';
import {
  gateRuleGenerationSchema,
  gateRuleOverviewSchema,
  gateRuleProposalSchema,
  gateRulesInputSchema,
  type GateRuleOverview,
  type GateRulesInput,
} from './workflows/gate-rules';
import { resumeSessionSchema, type ResumeSessionInput } from './session-resume';
import {
  finishMergedWorktreeSchema,
  mergedWorktreeCleanupSchema,
  mergedWorktreeFinishSchema,
  readMergedWorktreeCleanupSchema,
  type FinishMergedWorktreeInput,
  type MergedWorktreeCleanup,
  type MergedWorktreeFinish,
  type ReadMergedWorktreeCleanupInput,
} from './merged-worktree-cleanup';

export * from './sessions';
export * from './session-history';
export * from './attachments';
export * from './session-groups';
export * from './session-deletion';
export * from './session-subsessions';
export * from './pull-requests';
export * from './code-review';
export * from './tracked-repositories';
export * from './running-apps';
export * from './inbox-rules';
export * from './decision-route';
export * from './default-session-folder';
export * from './worktree-recipes';
export * from './workflow-share';
export * from './session-control';
export * from './workflow-launch-policy';
export * from './stage-report';
export * from './reasoning-effort';
export * from './activities';
export * from './reviews';
export * from './workspace';
export * from './session-changes';
export * from './code-comments';
export * from './history-search';
export * from './conversation-import';
export * from './manager-import';
export * from './terminal-handoff';
export * from './transcript-search';
export * from './skills';
export * from './claude-commands';
export * from './claude-autonomy';
export * from './computer-autonomy';
export * from './mcp';
export * from './mcp-selection';
export * from './computers';
export * from './provider-usage';
export * from './repository-trust';
export * from './direct-command';
export * from './workflows/external-task';
export * from './worktree-providers';
export * from './usage-gates';
export * from './readonly-integrations';
export * from './external-session-messages';
export * from './session-message-watchers';
export * from './provider-profiles';
export * from './costs';
export * from './mobile';
export * from './scheduled-jobs';
export * from './appearance';
export * from './attention';
export * from './diagnostics';
export * from './tool-path';
export * from './terminal-environment';
export * from './desktop-updates';
export * from './workflows';
export * from './runtime-control';
export * from './session-resume';
export * from './merged-worktree-cleanup';
export * from './rule-entries';
export * from './workflows/gate-rules';
export * from './lessons';

export const desktopEventSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('coordinator-wake-changed') }),
  z.strictObject({
    type: z.literal('configuration-changed'),
    change: configurationChangeSchema,
  }),
  z.strictObject({
    type: z.literal('session-changed'),
    session: sessionWindowSchema,
  }),
  sessionMessageUpsertSchema.extend({
    type: z.literal('session-message-upserted'),
  }),
  z.strictObject({ type: z.literal('review-changed'), review: reviewSchema }),
  z.strictObject({ type: z.literal('host-disconnected') }),
  z.strictObject({
    type: z.literal('sessions-removed'),
    sessionIds: z.array(z.uuid()).min(1).max(SESSION_DELETE_BATCH_LIMIT),
  }),
  z.strictObject({
    type: z.literal('session-groups-changed'),
    list: sessionGroupListSchema,
  }),
  z.strictObject({
    type: z.literal('scheduled-job-changed'),
    scheduledJob: scheduledJobSchema,
  }),
  z.strictObject({
    type: z.literal('scheduled-job-removed'),
    scheduledJobId: z.uuid(),
    revision: z.number().int().positive(),
  }),
  z.strictObject({
    type: z.literal('scheduled-job-run-changed'),
    run: scheduledJobRunSchema,
  }),
  z.strictObject({
    type: z.literal('gate-rule-proposal-changed'),
    proposal: gateRuleProposalSchema,
  }),
  z.strictObject({
    type: z.literal('gate-rule-generation-changed'),
    generation: gateRuleGenerationSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-run-changed'),
    run: workflowRunSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-step-changed'),
    step: workflowStepRecordSchema,
  }),
  workflowAssistantProposalEventSchema.extend({
    type: z.literal('workflow-assistant-proposal'),
  }),
  assistantChangeEventSchema.extend({
    type: z.literal('workflow-assistant-change'),
  }),
  assistantChangeRefusedEventSchema.extend({
    type: z.literal('workflow-assistant-change-refused'),
  }),
  reviewDraftEventSchema.extend({
    type: z.literal('pull-request-review-changed'),
  }),
  z.strictObject({
    type: z.literal('inbox-item-changed'),
    item: inboxItemSchema,
  }),
  z.strictObject({
    type: z.literal('computer-autonomy-changed'),
    autonomy: computerAutonomySchema,
  }),
  z.strictObject({
    type: z.literal('autonomy-resolution-recorded'),
    resolution: autonomyResolutionSchema,
  }),
]);
export type DesktopEvent = z.infer<typeof desktopEventSchema>;

export const hostRequestSchema = z.discriminatedUnion('method', [
  z.strictObject({
    id: z.uuid(),
    method: z.literal('inspect-config-draft'),
    input: configurationInspectDraftSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('desktop-configuration-profile'),
    input: configurationProfileInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('lookup-inbox-assistant'),
    input: configurationInboxLookupSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('send-inbox-assistant'),
    input: configurationInboxSendSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('configuration'),
    input: configurationRequestSchema,
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('list-config-devices') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('setup-profile'),
    input: setupProfileInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('setup-detection'),
    input: setupDetectionInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('setup-assistant'),
    input: setupAssistantInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('start-config-owner-flow'),
    input: configurationOwnerFlowStartSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('finish-config-owner-flow'),
    input: configurationOwnerFlowFinishSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('enroll-config-device'),
    input: configurationEnrollSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('revoke-config-device'),
    input: z.strictObject({ deviceId: z.uuid() }),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('update-config-device-grants'),
    input: configurationDeviceGrantsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-config-target'),
    input: configurationTargetSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('propose-config-change'),
    input: configurationMutationSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-config-proposal'),
    input: configurationDecisionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-config-changes'),
    input: configurationHistoryInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('undo-config-change'),
    input: configurationUndoSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-costs'),
    input: readCostsSchema,
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('list-cost-budgets') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('create-cost-budget'),
    input: createCostBudgetSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('update-cost-budget'),
    input: costBudgetSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('delete-cost-budget'),
    input: deleteCostBudgetSchema,
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('health') }),
  z.strictObject({ id: z.uuid(), method: z.literal('shutdown') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('claude-status'),
    input: providerProfileSelectionSchema.optional(),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('codex-status'),
    input: providerProfileSelectionSchema.optional(),
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('list-provider-profiles') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('create-provider-profile'),
    input: createProviderProfileSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('rename-provider-profile'),
    input: renameProviderProfileSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('remove-provider-profile'),
    input: removeProviderProfileSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('provider-usage'),
    input: providerUsageInputSchema,
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('list-sessions') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('get-session'),
    input: getSessionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-session-messages'),
    input: readSessionMessagesSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('search-history'),
    input: historySearchInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-conversations'),
    input: listConversationsSchema.optional(),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('adopt-conversation'),
    input: adoptConversationSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-manager-import'),
    input: listManagerImportSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('adopt-manager-import'),
    input: adoptManagerImportSchema,
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('list-reviews') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('discover-skills'),
    input: discoverSkillsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('review-working-rules'),
    input: reviewWorkingRulesSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-claude-commands'),
    input: listClaudeCommandsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-mcp-servers'),
    input: listMcpServersSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('mcp-connections'),
    input: mcpConnectionRequestSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('trust-repository-mcp'),
    input: trustRepositoryMcpSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('set-session-mcp'),
    input: setSessionMcpSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-workspace-directory'),
    input: listWorkspaceDirectorySchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('search-workspace-files'),
    input: searchWorkspaceFilesSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-workspace-file'),
    input: readWorkspaceFileSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('stage-attachment'),
    input: stageAttachmentSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-attachment'),
    input: readAttachmentSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('locate-attachment'),
    input: locateAttachmentSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-git-branch'),
    input: readGitBranchSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-session-changes'),
    input: readSessionChangesSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-session-change-patch'),
    input: readSessionChangePatchSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-review'),
    input: decideReviewSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('create-session'),
    input: createSessionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-session-worktree'),
    input: readSessionWorktreeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('finish-session-worktree'),
    input: finishSessionWorktreeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-session-worktree-setup'),
    input: readSessionWorktreeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('run-session-worktree-setup'),
    input: runSessionWorktreeSetupSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-orphaned-session-worktrees'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('remove-orphaned-session-worktree'),
    input: removeOrphanedSessionWorktreeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('send-message'),
    input: sendMessageSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('queue-message'),
    input: sendMessageSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('assign-session-workflow'),
    input: assignSessionWorkflowSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('fork-session'),
    input: forkSessionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('restart-session'),
    input: restartSessionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('resume-session'),
    input: resumeSessionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-merged-worktree-cleanup'),
    input: readMergedWorktreeCleanupSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('finish-merged-worktree'),
    input: finishMergedWorktreeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('compact-session'),
    input: compactSessionSchema,
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('list-session-groups') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('get-transcript-retention'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-tool-path'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-terminal-environment'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('refresh-terminal-environment'),
    input: z.strictObject({
      trigger: z.enum(['owner', 'system-broadcast']),
    }),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('probe-terminal-environment'),
    input: terminalEnvironmentProbeInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('set-transcript-retention'),
    input: retentionDaysSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('purge-transcripts'),
    input: deleteSessionGroupSchema.optional(),
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('backup-database') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('create-session-group'),
    input: createSessionGroupSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('update-session-group'),
    input: updateSessionGroupSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('move-session-group'),
    input: moveSessionGroupSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('delete-session-group'),
    input: deleteSessionGroupSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('move-session'),
    input: moveSessionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('rename-session'),
    input: renameSessionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('set-session-pinned'),
    input: setSessionPinnedSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('set-session-archived'),
    input: setSessionArchivedSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('set-session-terminal'),
    input: setSessionTerminalSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('search-transcripts'),
    input: transcriptSearchInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('delete-session'),
    input: deleteSessionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('restore-session'),
    input: restoreSessionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-pull-requests'),
    input: listPullRequestsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-pull-request'),
    input: readPullRequestSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-pull-request-files'),
    input: readPullRequestSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-pull-request-threads'),
    input: readPullRequestSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('act-on-pull-request'),
    input: actOnPullRequestSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('link-session-pull-request'),
    input: linkSessionPullRequestSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('find-session-pull-request'),
    input: findSessionPullRequestSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-tracked-repositories'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-inbox-rules'),
    input: listInboxRulesSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('validate-inbox-rule'),
    input: validateInboxRuleSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-inbox-rule'),
    input: saveInboxRuleSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('delete-inbox-rule'),
    input: deleteInboxRuleSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('set-inbox-rule-enabled'),
    input: setInboxRuleEnabledSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('propose-inbox-rule'),
    input: proposeInboxRuleSchema,
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('list-inbox-items') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-external-inbox-devices'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('enroll-external-inbox-device'),
    input: externalInboxDeviceNameSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('revoke-external-inbox-device'),
    input: externalInboxDeviceIdSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('external-inbox'),
    input: externalInboxRequestSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-inbox-item'),
    input: decideInboxItemSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('branch-leases'),
    input: branchLeaseInputSchema,
  }),
  z.strictObject({ id: z.uuid(), method: z.literal('read-inbox-settings') }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-inbox-settings'),
    input: inboxSettingsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-running-apps'),
    input: runningAppQuerySchema.optional(),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('claude-autonomy'),
    input: claudeAutonomyInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('computer-autonomy'),
    input: computerAutonomyInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('repository-trust-settings'),
    input: repositoryTrustSettingsInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('custom-worktree-providers'),
    input: worktreeProviderInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('provider-usage-gates'),
    input: providerUsageGateInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('readonly-integration-grants'),
    input: readonlyIntegrationInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('external-session-messages'),
    input: externalSessionSettingsInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('session-message-watchers'),
    input: sessionMessageWatcherInputSchema,
  }),
  z.strictObject({
    id: z.string().min(1).max(200),
    method: z.literal('read-default-session-folder'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('set-default-session-folder'),
    input: setDefaultSessionFolderSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-worktree-recipes'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-worktree-recipe'),
    input: saveWorktreeRecipeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('delete-worktree-recipe'),
    input: deleteWorktreeRecipeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('match-worktree-recipe'),
    input: matchWorktreeRecipeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('start-worktree-recipe-trial'),
    input: startWorktreeRecipeTrialSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-worktree-recipe-trial'),
    input: worktreeRecipeTrialRefSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('stop-worktree-recipe-trial'),
    input: worktreeRecipeTrialRefSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-session-worktree-recipe'),
    input: readSessionWorktreeRecipeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-session-worktree-recipe'),
    input: decideSessionWorktreeRecipeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('add-tracked-repository'),
    input: addTrackedRepositorySchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('remove-tracked-repository'),
    input: removeTrackedRepositorySchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('reorder-tracked-repositories'),
    input: reorderTrackedRepositoriesSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('suggest-tracked-repositories'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-tracked-pull-requests'),
    input: listTrackedPullRequestsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-code-review-settings'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-reviewer-profile'),
    input: saveReviewerProfileSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('delete-reviewer-profile'),
    input: deleteReviewerProfileSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-review-convention'),
    input: saveReviewConventionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('delete-review-convention'),
    input: deleteReviewConventionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('start-pull-request-review'),
    input: startPullRequestReviewSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-pull-request-reviews'),
    input: listPullRequestReviewsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('update-review-finding'),
    input: updateReviewFindingSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('discard-pull-request-review'),
    input: discardPullRequestReviewSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('publish-pull-request-review'),
    input: publishPullRequestReviewSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('cancel-queued'),
    input: queuedMessageRefSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('start-queued'),
    input: startQueuedSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('stop-run'),
    input: stopRunSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('respond-approval'),
    input: respondApprovalSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-delegation'),
    input: decideDelegationSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-worker-plan'),
    input: decideWorkerPlanSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('continue-coordinator'),
    input: continueCoordinatorSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('continue-worker'),
    input: continueWorkerSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('worker-worktree'),
    input: workerWorktreeInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-child-work'),
    input: ownerChildWorkInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('steer-child-session'),
    input: ownerSteerInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-child-steering'),
    input: decideSteeringInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-coordinator-wake'),
    input: coordinatorWakeTargetSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('set-coordinator-wake'),
    input: setCoordinatorWakeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('continue-coordinator-delivery'),
    input: continueCoordinatorDeliverySchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-session-control-policy'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-session-control-policy'),
    input: coordinatorPolicySchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-launch-policy'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-launch-policy'),
    input: saveWorkflowLaunchPolicySchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-session-parent'),
    input: decideSessionParentSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-session-plan'),
    input: decideSessionPlanSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('gate-rules'),
    input: gateRulesInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-lessons'),
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-lesson-settings'),
    input: lessonSettingsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('propose-lessons'),
    input: proposeLessonsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-lesson'),
    input: decideLessonSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('answer-session-question'),
    input: answerSessionQuestionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-scheduled-jobs'),
    input: listScheduledJobsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-scheduled-job'),
    input: saveScheduledJobSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('set-scheduled-job-active'),
    input: setScheduledJobActiveSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('delete-scheduled-job'),
    input: deleteScheduledJobSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-scheduled-job-runs'),
    input: listScheduledJobRunsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('run-scheduled-job-now'),
    input: runScheduledJobNowSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-scheduled-job-start'),
    input: decideScheduledJobStartSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('resolve-scheduled-job'),
    input: resolveScheduledJobSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-workflow-definitions'),
    input: listWorkflowDefinitionsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('validate-workflow-definitions'),
    input: validateWorkflowDefinitionsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('start-workflow-task'),
    input: startWorkflowTaskSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('run-workflow-steps'),
    input: runWorkflowStepsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('list-workflow-runs'),
    input: listWorkflowRunsSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('get-workflow-run'),
    input: getWorkflowRunSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('decide-workflow-gate'),
    input: decideWorkflowGateSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('skip-workflow-step'),
    input: skipWorkflowStepSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('resume-workflow-run'),
    input: resumeWorkflowRunSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('resolve-workflow-step'),
    input: resolveWorkflowStepSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('stop-workflow-run'),
    input: stopWorkflowRunSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('save-workflow-definition'),
    input: saveWorkflowDefinitionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('delete-workflow-definition'),
    input: deleteWorkflowDefinitionSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('prepare-workflow-share'),
    input: prepareWorkflowShareSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('import-workflow-bundle'),
    input: importWorkflowBundleSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('remove-workflow-worktree'),
    input: removeWorkflowWorktreeSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('read-workflow-evidence'),
    input: readWorkflowEvidenceSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('workflow-metrics'),
    input: workflowMetricsInputSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('workflow-assistant-send'),
    input: workflowAssistantSendSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('workflow-assistant-undo'),
    input: assistantUndoSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    method: z.literal('workflow-assistant-changes'),
    input: listAssistantChangesSchema,
  }),
]);

export const hostHealthSchema = z.strictObject({
  quarantinedSessionCount: z.number().int().nonnegative().optional(),
  status: z.literal('ready'),
  instanceId: z.uuid(),
  protocolVersion: z.literal(1),
  contractRevision: z.number().int().min(1).max(1_000_000).optional(),
  capabilities: z
    .array(hostCapabilitySchema)
    .max(hostCapabilitySchema.options.length)
    .optional(),
});

export const hostConnectSchema = z.strictObject({
  type: z.literal('connect'),
  protocolVersion: z.literal(1),
  expectedInstanceId: z.uuid().optional(),
});

export const hostConnectionSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('connected'),
    health: hostHealthSchema,
  }),
  z.strictObject({
    type: z.literal('connection-error'),
    code: z.enum([
      'invalid-handshake',
      'incompatible-protocol',
      'identity-mismatch',
      'invalid-frame',
      'busy',
    ]),
  }),
]);

export type HostConnect = z.infer<typeof hostConnectSchema>;
export type HostConnection = z.infer<typeof hostConnectionSchema>;

export const setupProfileResultSchema = z.union([
  configurationErrorSchema,
  z.strictObject({
    ok: z.literal(true),
    review: setupProfileReviewSchema,
    fragment: setupProfileFragmentSchema.optional(),
    receipt: configurationReceiptSchema.optional(),
  }),
]);
export type SetupProfileResult = z.output<typeof setupProfileResultSchema>;

export const setupDetectionResultSchema = z.union([
  configurationErrorSchema,
  z.strictObject({
    ok: z.literal(true),
    scan: setupScanSchema,
    diagnostics: setupDiagnosticsBatchSchema.optional(),
  }),
]);
export type SetupDetectionResult = z.output<typeof setupDetectionResultSchema>;
export const setupAssistantResultSchema = z.union([
  configurationErrorSchema,
  z.strictObject({ ok: z.literal(true), sessionId: z.uuid().nullable() }),
]);
export type SetupAssistantResult = z.output<typeof setupAssistantResultSchema>;

export const hostResponseSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('setup-assistant'),
    id: z.uuid(),
    result: setupAssistantResultSchema,
  }),
  z.strictObject({
    type: z.literal('setup-detection'),
    id: z.uuid(),
    result: setupDetectionResultSchema,
  }),
  z.strictObject({
    type: z.literal('setup-profile'),
    id: z.uuid(),
    result: setupProfileResultSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    type: z.literal('desktop-configuration-profile'),
    profile: configurationProfileSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    type: z.literal('inbox-assistant-context'),
    context: configurationInboxContextSchema,
    sessionId: z.uuid().nullable(),
  }),
  z.strictObject({
    id: z.uuid(),
    type: z.literal('inbox-assistant-turn'),
    sessionId: z.uuid(),
  }),
  z.strictObject({
    id: z.uuid(),
    type: z.literal('config-devices'),
    devices: z.array(configurationDeviceSchema).max(20),
  }),
  z.strictObject({
    id: z.uuid(),
    type: z.literal('config-enrollment'),
    enrollment: configurationEnrollmentSchema,
  }),
  z.strictObject({
    id: z.uuid(),
    type: z.literal('configuration-result'),
    result: configurationResultSchema,
  }),
  z.strictObject({
    type: z.literal('costs'),
    id: z.uuid(),
    report: costReportSchema,
  }),
  z.strictObject({
    type: z.literal('cost-budgets'),
    id: z.uuid(),
    list: costBudgetListSchema,
  }),
  z.strictObject({
    type: z.literal('cost-budget'),
    id: z.uuid(),
    budget: costBudgetSchema,
  }),
  z.strictObject({
    type: z.literal('cost-budget-deleted'),
    id: z.uuid(),
    deleted: deleteCostBudgetSchema,
  }),
  z.strictObject({
    type: z.literal('provider-profiles'),
    id: z.uuid(),
    profiles: providerProfileListSchema,
  }),
  z.strictObject({
    type: z.literal('provider-usage'),
    id: z.uuid(),
    usage: providerUsageSchema,
  }),
  z.strictObject({
    type: z.literal('skills'),
    id: z.uuid(),
    catalog: skillCatalogSchema,
  }),
  z.strictObject({
    type: z.literal('working-rules-review'),
    id: z.uuid(),
    review: workingRulesReviewSchema,
  }),
  z.strictObject({
    type: z.literal('claude-commands'),
    id: z.uuid(),
    list: claudeCommandListSchema,
  }),
  z.strictObject({
    type: z.literal('mcp-servers'),
    id: z.uuid(),
    list: mcpServerListSchema,
  }),
  z.strictObject({
    type: z.literal('mcp-connections'),
    id: z.uuid(),
    list: mcpConnectionListSchema,
  }),
  z.strictObject({
    type: z.literal('workspace-directory'),
    id: z.uuid(),
    directory: workspaceDirectorySchema,
  }),
  z.strictObject({
    type: z.literal('workspace-search'),
    id: z.uuid(),
    search: workspaceSearchSchema,
  }),
  z.strictObject({
    type: z.literal('workspace-file'),
    id: z.uuid(),
    file: workspaceFileSchema,
  }),
  z.strictObject({
    type: z.literal('attachment-upload'),
    id: z.uuid(),
    upload: attachmentUploadSchema,
  }),
  z.strictObject({
    type: z.literal('attachment-content'),
    id: z.uuid(),
    content: attachmentContentSchema,
  }),
  z.strictObject({
    type: z.literal('attachment-location'),
    id: z.uuid(),
    location: attachmentLocationSchema,
  }),
  z.strictObject({
    type: z.literal('history-search'),
    id: z.uuid(),
    search: historySearchPageSchema,
  }),
  z.strictObject({
    type: z.literal('conversation-import-catalog'),
    id: z.uuid(),
    catalog: conversationImportCatalogSchema,
  }),
  z.strictObject({
    type: z.literal('manager-import-catalog'),
    id: z.uuid(),
    catalog: managerImportCatalogSchema,
  }),
  z.strictObject({
    type: z.literal('manager-import-result'),
    id: z.uuid(),
    result: managerImportResultSchema,
  }),
  z.strictObject({
    type: z.literal('transcript-search'),
    id: z.uuid(),
    search: transcriptSearchPageSchema,
  }),
  z.strictObject({
    type: z.literal('git-branch'),
    id: z.uuid(),
    branch: gitBranchSchema,
  }),
  z.strictObject({
    type: z.literal('session-changes'),
    id: z.uuid(),
    changes: sessionChangesSchema,
  }),
  z.strictObject({
    type: z.literal('session-change-patch'),
    id: z.uuid(),
    patch: sessionChangePatchSchema,
  }),
  z.strictObject({
    type: z.literal('session-worktree-status'),
    id: z.uuid(),
    worktree: sessionWorktreeStatusSchema,
  }),
  z.strictObject({
    type: z.literal('session-worktree-setup'),
    id: z.uuid(),
    setup: sessionWorktreeSetupSchema,
  }),
  z.strictObject({
    type: z.literal('session-worktree-setup-result'),
    id: z.uuid(),
    result: sessionWorktreeSetupResultSchema,
  }),
  z.strictObject({
    type: z.literal('orphaned-session-worktrees'),
    id: z.uuid(),
    worktrees: orphanedSessionWorktreesSchema,
  }),
  z.strictObject({
    type: z.literal('orphaned-session-worktree-removal'),
    id: z.uuid(),
    removal: orphanedSessionWorktreeRemovalSchema,
  }),
  z.strictObject({
    type: z.literal('merged-worktree-cleanup'),
    id: z.uuid(),
    cleanup: mergedWorktreeCleanupSchema,
  }),
  z.strictObject({
    type: z.literal('merged-worktree-finish'),
    id: z.uuid(),
    result: mergedWorktreeFinishSchema,
  }),
  z.strictObject({
    type: z.literal('reviews'),
    id: z.uuid(),
    reviews: z.array(reviewSchema),
  }),
  z.strictObject({
    type: z.literal('review'),
    id: z.uuid(),
    review: reviewSchema,
  }),
  z.strictObject({
    type: z.literal('health'),
    id: z.uuid(),
    health: hostHealthSchema,
  }),
  z.strictObject({ type: z.literal('shutdown'), id: z.uuid() }),
  z.strictObject({
    type: z.literal('claude-status'),
    id: z.uuid(),
    status: claudeStatusSchema,
  }),
  z.strictObject({
    type: z.literal('codex-status'),
    id: z.uuid(),
    status: codexStatusSchema,
  }),
  z.strictObject({
    type: z.literal('sessions'),
    id: z.uuid(),
    sessions: z.array(sessionWindowSchema),
  }),
  z.strictObject({
    type: z.literal('session'),
    id: z.uuid(),
    session: sessionWindowSchema,
  }),
  z.strictObject({
    type: z.literal('session-messages'),
    id: z.uuid(),
    page: sessionMessagePageSchema,
  }),
  z.strictObject({
    type: z.literal('session-groups'),
    id: z.uuid(),
    list: sessionGroupListSchema,
  }),
  z.strictObject({
    type: z.literal('session-deletion'),
    id: z.uuid(),
    deletion: sessionDeletionSchema,
  }),
  z.strictObject({
    type: z.literal('transcript-retention'),
    id: z.uuid(),
    retention: transcriptRetentionSchema,
  }),
  z.strictObject({
    type: z.literal('tool-path'),
    id: z.uuid(),
    diagnostics: toolPathDiagnosticsSchema,
  }),
  z.strictObject({
    type: z.literal('terminal-environment'),
    id: z.uuid(),
    diagnostics: terminalEnvironmentDiagnosticsSchema,
  }),
  z.strictObject({
    type: z.literal('terminal-environment-probe'),
    id: z.uuid(),
    probe: terminalEnvironmentProbeSchema,
  }),
  z.strictObject({
    type: z.literal('database-backup'),
    id: z.uuid(),
    backup: databaseBackupSchema,
  }),
  z.strictObject({
    type: z.literal('pull-request-list'),
    id: z.uuid(),
    list: pullRequestListSchema,
  }),
  z.strictObject({
    type: z.literal('pull-request'),
    id: z.uuid(),
    pullRequest: pullRequestSchema,
  }),
  z.strictObject({
    type: z.literal('pull-request-files'),
    id: z.uuid(),
    files: pullRequestFilesSchema,
  }),
  z.strictObject({
    type: z.literal('pull-request-threads'),
    id: z.uuid(),
    threads: pullRequestThreadsSchema,
  }),
  z.strictObject({
    type: z.literal('pull-request-action'),
    id: z.uuid(),
    result: pullRequestActionResultSchema,
  }),
  z.strictObject({
    type: z.literal('pull-request-reference'),
    id: z.uuid(),
    reference: pullRequestReferenceSchema.nullable(),
  }),
  z.strictObject({
    type: z.literal('tracked-repositories'),
    id: z.uuid(),
    repositories: trackedRepositoryListSchema,
  }),
  z.strictObject({
    type: z.literal('worker-worktree'),
    id: z.uuid(),
    result: workerWorktreeResultSchema,
  }),
  z.strictObject({
    type: z.literal('child-work'),
    id: z.uuid(),
    page: childWorkPageSchema,
  }),
  z.strictObject({
    type: z.literal('child-steering'),
    id: z.uuid(),
    receipt: sessionSteerResultSchema,
  }),
  z.strictObject({
    type: z.literal('coordinator-wake'),
    id: z.uuid(),
    state: coordinatorWakeStateSchema,
  }),
  z.strictObject({
    type: z.literal('coordinator-delivery'),
    id: z.uuid(),
    receipt: coordinatorDeliveryReceiptSchema,
  }),
  z.strictObject({
    type: z.literal('session-control-policy'),
    id: z.uuid(),
    policy: coordinatorPolicySchema,
  }),
  z.strictObject({
    type: z.literal('launch-policy'),
    id: z.uuid(),
    state: workflowLaunchPolicyStateSchema,
  }),
  z.strictObject({
    type: z.literal('gate-rules'),
    id: z.uuid(),
    overview: gateRuleOverviewSchema,
  }),
  z.strictObject({
    type: z.literal('lessons'),
    id: z.uuid(),
    overview: lessonOverviewSchema,
  }),
  z.strictObject({
    type: z.literal('running-apps'),
    id: z.uuid(),
    list: runningAppListSchema,
  }),
  z.strictObject({
    type: z.literal('inbox-rules'),
    id: z.uuid(),
    catalog: inboxRuleCatalogSchema,
  }),
  z.strictObject({
    type: z.literal('inbox-rule-validation'),
    id: z.uuid(),
    validation: inboxRuleValidationSchema,
  }),
  z.strictObject({
    type: z.literal('inbox-rule-proposal'),
    id: z.uuid(),
    proposal: inboxRuleProposalSchema,
  }),
  z.strictObject({
    type: z.literal('branch-leases'),
    id: z.uuid(),
    leases: z.array(branchLeaseSchema),
  }),
  z.strictObject({
    type: z.literal('inbox-items'),
    id: z.uuid(),
    items: z.array(inboxItemSchema).max(500),
  }),
  z.strictObject({
    type: z.literal('external-inbox-devices'),
    id: z.uuid(),
    devices: externalInboxDevicesSchema,
  }),
  z.strictObject({
    type: z.literal('external-inbox-enrollment'),
    id: z.uuid(),
    enrollment: externalInboxEnrollmentSchema,
  }),
  z.strictObject({
    type: z.literal('external-inbox-result'),
    id: z.uuid(),
    result: externalInboxReplySchema,
  }),
  z.strictObject({
    type: z.literal('inbox-item'),
    id: z.uuid(),
    item: inboxItemSchema,
  }),
  z.strictObject({
    type: z.literal('inbox-settings'),
    id: z.uuid(),
    settings: inboxSettingsSchema,
  }),
  z.strictObject({
    type: z.literal('claude-autonomy'),
    id: z.string().min(1).max(200),
    autonomy: claudeAutonomySchema,
  }),
  z.strictObject({
    type: z.literal('computer-autonomy'),
    id: z.string().min(1).max(200),
    result: computerAutonomyResultSchema,
  }),
  z.strictObject({
    type: z.literal('repository-trust-settings'),
    id: z.uuid(),
    settings: repositoryTrustSettingsSchema,
  }),
  z.strictObject({
    type: z.literal('custom-worktree-providers'),
    id: z.uuid(),
    reply: worktreeProviderReplySchema,
  }),
  z.strictObject({
    type: z.literal('provider-usage-gates'),
    id: z.uuid(),
    settings: providerUsageGateSettingsSchema,
  }),
  z.strictObject({
    type: z.literal('readonly-integration-grants'),
    id: z.uuid(),
    reply: readonlyIntegrationReplySchema,
  }),
  z.strictObject({
    type: z.literal('external-session-messages'),
    id: z.uuid(),
    settings: externalSessionSettingsSchema,
  }),
  z.strictObject({
    type: z.literal('session-message-watchers'),
    id: z.uuid(),
    reply: sessionMessageWatcherReplySchema,
  }),
  z.strictObject({
    type: z.literal('default-session-folder'),
    id: z.uuid(),
    directory: defaultSessionFolderSchema,
  }),
  z.strictObject({
    type: z.literal('worktree-recipes'),
    id: z.uuid(),
    recipes: worktreeRecipeListSchema,
  }),
  z.strictObject({
    type: z.literal('worktree-recipe-match'),
    id: z.uuid(),
    match: worktreeRecipeMatchSchema,
  }),
  z.strictObject({
    type: z.literal('worktree-recipe-trial'),
    id: z.uuid(),
    trial: worktreeRecipeRunSchema.nullable(),
  }),
  z.strictObject({
    type: z.literal('session-worktree-recipe'),
    id: z.uuid(),
    run: worktreeRecipeRunSchema.nullable(),
  }),
  z.strictObject({
    type: z.literal('tracked-repository-suggestions'),
    id: z.uuid(),
    suggestions: trackedRepositorySuggestionListSchema,
  }),
  z.strictObject({
    type: z.literal('tracked-pull-request-lists'),
    id: z.uuid(),
    lists: trackedPullRequestListsSchema,
  }),
  z.strictObject({
    type: z.literal('code-review-settings'),
    id: z.uuid(),
    settings: codeReviewSettingsSchema,
  }),
  z.strictObject({
    type: z.literal('pull-request-review'),
    id: z.uuid(),
    draft: reviewDraftSchema,
  }),
  z.strictObject({
    type: z.literal('pull-request-reviews'),
    id: z.uuid(),
    drafts: reviewDraftListSchema,
  }),
  z.strictObject({
    type: z.literal('pull-request-review-publish'),
    id: z.uuid(),
    result: publishPullRequestReviewResultSchema,
  }),
  z.strictObject({
    type: z.literal('scheduled-jobs'),
    id: z.uuid(),
    list: scheduledJobListSchema,
  }),
  z.strictObject({
    type: z.literal('scheduled-job'),
    id: z.uuid(),
    scheduledJob: scheduledJobSchema,
  }),
  z.strictObject({
    type: z.literal('scheduled-job-deleted'),
    id: z.uuid(),
    scheduledJobId: z.uuid(),
  }),
  z.strictObject({
    type: z.literal('scheduled-job-runs'),
    id: z.uuid(),
    page: scheduledJobRunPageSchema,
  }),
  z.strictObject({
    type: z.literal('scheduled-job-run'),
    id: z.uuid(),
    run: scheduledJobRunSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-definitions'),
    id: z.uuid(),
    catalog: definitionCatalogSchema,
  }),
  workflowDefinitionConflictSchema.extend({ id: z.uuid() }),
  workflowDefinitionRefusedSchema.extend({ id: z.uuid() }),
  z.strictObject({
    type: z.literal('workflow-run'),
    id: z.uuid(),
    run: workflowRunSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-runs'),
    id: z.uuid(),
    page: workflowRunPageSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-run-detail'),
    id: z.uuid(),
    detail: workflowRunDetailSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-share-draft'),
    id: z.uuid(),
    draft: workflowShareDraftSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-import'),
    id: z.uuid(),
    result: workflowImportResultSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-evidence'),
    id: z.uuid(),
    evidence: workflowEvidenceSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-metrics'),
    id: z.uuid(),
    metrics: workflowMetricsSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-assistant-turn'),
    id: z.uuid(),
    turn: workflowAssistantTurnSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-assistant-undo'),
    id: z.uuid(),
    result: assistantUndoResultSchema,
  }),
  z.strictObject({
    type: z.literal('workflow-assistant-changes'),
    id: z.uuid(),
    history: assistantChangeHistorySchema,
  }),
  z.strictObject({
    type: z.literal('error'),
    id: z.uuid().nullable(),
    code: z.enum([
      'invalid-request',
      'unavailable',
      'busy',
      'not-found',
      'invalid-directory',
    ]),
    message: z.string().optional(),
    usageHold: providerUsageHoldSchema.optional(),
  }),
]);

export type HostRequest = z.infer<typeof hostRequestSchema>;
export type HostHealth = z.infer<typeof hostHealthSchema>;
export type HostResponse = z.infer<typeof hostResponseSchema>;
export const hostMessageSchema = z.union([
  hostResponseSchema,
  desktopEventSchema,
]);
export type HostMessage = z.infer<typeof hostMessageSchema>;
export type ScheduledJobsApi = {
  list: (hostId: HostId) => Promise<DesktopScheduledJob[]>;
  decideStart: (
    hostId: HostId,
    input: DecideScheduledJobStartInput,
  ) => Promise<DesktopScheduledJob>;
  resolve: (
    hostId: HostId,
    input: ResolveScheduledJobInput,
  ) => Promise<DesktopScheduledJob>;
  save: (
    hostId: HostId,
    input: Omit<SaveScheduledJobInput, 'expectedRevision'>,
    expectedRevision: number | null,
  ) => Promise<DesktopScheduledJob>;
  setActive: (
    hostId: HostId,
    id: string,
    active: boolean,
    expectedRevision: number,
  ) => Promise<DesktopScheduledJob>;
  delete: (
    hostId: HostId,
    id: string,
    expectedRevision: number,
  ) => Promise<void>;
  runNow: (
    hostId: HostId,
    id: string,
    requestId: string,
  ) => Promise<DesktopScheduledJobRun>;
  listRuns: (
    hostId: HostId,
    id: string,
    cursor: string | null,
  ) => Promise<DesktopScheduledJobRunPage>;
};
export type WorkflowMethod = Extract<
  HostRequest['method'],
  `${string}workflow${string}`
>;
export const isWorkflowMethod = (
  method: HostRequest['method'],
): method is WorkflowMethod => method.includes('workflow');
export type WorkflowsApi = {
  listDefinitions: (
    hostId: HostId,
    input: ListWorkflowDefinitionsInput,
  ) => Promise<DefinitionCatalog>;
  validateDefinitions: (
    hostId: HostId,
    input: ValidateWorkflowDefinitionsInput,
  ) => Promise<DefinitionCatalog>;
  startTask: (
    hostId: HostId,
    input: StartWorkflowTaskInput,
  ) => Promise<DesktopWorkflowRun>;
  runSteps: (
    hostId: HostId,
    input: RunWorkflowStepsInput,
  ) => Promise<DesktopWorkflowRun>;
  listRuns: (
    hostId: HostId,
    input: ListWorkflowRunsInput,
  ) => Promise<DesktopWorkflowRunPage>;
  getRun: (hostId: HostId, runId: string) => Promise<DesktopWorkflowRunDetail>;
  decideGate: (
    hostId: HostId,
    input: DecideWorkflowGateInput,
  ) => Promise<DesktopWorkflowRun>;
  skipStep: (
    hostId: HostId,
    input: SkipWorkflowStepInput,
  ) => Promise<DesktopWorkflowRun>;
  resolveStep: (
    hostId: HostId,
    input: ResolveWorkflowStepInput,
  ) => Promise<DesktopWorkflowRun>;
  resumeRun: (hostId: HostId, runId: string) => Promise<DesktopWorkflowRun>;
  stopRun: (hostId: HostId, runId: string) => Promise<DesktopWorkflowRun>;
  saveDefinition: (
    hostId: HostId,
    input: SaveWorkflowDefinitionInput,
  ) => Promise<DefinitionWriteResult>;
  deleteDefinition: (
    hostId: HostId,
    input: DeleteWorkflowDefinitionInput,
  ) => Promise<DefinitionWriteResult>;
  removeWorktree: (
    hostId: HostId,
    runId: string,
  ) => Promise<DesktopWorkflowRun>;
  readEvidence: (
    hostId: HostId,
    input: ReadWorkflowEvidenceInput,
  ) => Promise<WorkflowEvidence>;
  metrics: (
    hostId: HostId,
    input: WorkflowMetricsInput,
  ) => Promise<WorkflowMetrics>;
  assistantSend: (
    hostId: HostId,
    input: WorkflowAssistantSendInput,
  ) => Promise<WorkflowAssistantTurn>;
  assistantUndo: (
    hostId: HostId,
    input: AssistantUndoInput,
  ) => Promise<AssistantUndoResult>;
  assistantChanges: (
    hostId: HostId,
    conversationId: string,
  ) => Promise<AssistantChangeHistory>;
};
export type DesktopApi = {
  setupAssistant: (
    input: z.input<typeof setupAssistantInputSchema>,
    hostId: HostId,
  ) => Promise<SetupAssistantResult>;
  setupDetection: (
    input: z.input<typeof setupDetectionInputSchema>,
    hostId: HostId,
  ) => Promise<SetupDetectionResult>;
  setupProfile: (
    input: z.input<typeof setupProfileInputSchema>,
    hostId: HostId,
  ) => Promise<SetupProfileResult>;
  configuration: {
    completeReview: (
      input: DesktopConfigurationOwnerInput,
      hostId: HostId,
    ) => Promise<DesktopConfigurationOwnerResult>;
    draft: (
      input: z.input<typeof configurationInspectDraftSchema>,
      hostId: HostId,
    ) => Promise<ConfigurationResult>;
    restriction: (
      input: z.input<typeof restrictionSettingInputSchema>,
    ) => Promise<ConfigurationResult>;
    projectBrowser: (
      input: z.input<typeof projectBrowserSettingInputSchema>,
      hostId: HostId,
    ) => Promise<ConfigurationResult>;
    diskSpace: (
      input: z.input<typeof diskSpaceSettingInputSchema>,
      hostId: HostId,
    ) => Promise<ConfigurationResult>;
    toolPath: (
      input: z.input<typeof toolPathSettingInputSchema>,
      hostId: HostId,
    ) => Promise<ConfigurationResult>;
    toolPathDiagnostics: (hostId: HostId) => Promise<ToolPathDiagnostics>;
    terminalEnvironment: (
      input: z.input<typeof terminalEnvironmentInputSchema>,
      hostId: HostId,
    ) => Promise<ConfigurationResult>;
    terminalEnvironmentDiagnostics: (
      input: { refresh: boolean },
      hostId: HostId,
    ) => Promise<TerminalEnvironmentDiagnostics>;
    profile: (
      input: z.input<typeof configurationProfileInputSchema>,
    ) => Promise<ConfigurationProfile>;
    lookup: (
      input: ConfigurationInboxLookup,
      hostId: HostId,
    ) => Promise<z.infer<typeof configurationInboxLookupResultSchema>>;
    send: (
      input: z.input<typeof configurationInboxSendSchema>,
      hostId: HostId,
    ) => Promise<z.infer<typeof configurationInboxSendResultSchema>>;
    history: (
      input: ConfigurationHistoryInput,
      hostId: HostId,
    ) => Promise<ConfigurationResult>;
    decide: (
      input: z.input<typeof configurationDecisionSchema>,
      hostId: HostId,
    ) => Promise<ConfigurationResult>;
    undo: (
      input: z.input<typeof configurationUndoSchema>,
      hostId: HostId,
    ) => Promise<ConfigurationResult>;
    devices: (hostId: HostId) => Promise<ConfigurationDevice[]>;
    enroll: (
      input: z.input<typeof configurationEnrollSchema>,
      hostId: HostId,
    ) => Promise<ConfigurationEnrollment | ConfigurationResult>;
    revoke: (id: string, hostId: HostId) => Promise<ConfigurationDevice[]>;
    setGrants: (
      input: z.input<typeof configurationDeviceGrantsSchema>,
      hostId: HostId,
    ) => Promise<ConfigurationDevice[] | ConfigurationResult>;
  };
  scheduledJobs: ScheduledJobsApi;
  workflows: WorkflowsApi;
  sharing: WorkflowSharingApi;
  colorScheme: () => Promise<ColorScheme>;
  showsOnboardingOnLaunch: () => boolean;
  setOnboardingOpen: (
    open: z.input<typeof onboardingOpenSchema>,
  ) => Promise<void>;
  chooseDirectory: () => Promise<z.output<typeof chooseDirectoryResultSchema>>;
  reviewWorkingRules: (
    input: ReviewWorkingRulesInput,
  ) => Promise<WorkingRulesReview>;
  setColorScheme: (scheme: ColorScheme) => Promise<ColorScheme>;
  setInterfaceZoom: (zoom: InterfaceZoom) => Promise<InterfaceZoom>;
  onInterfaceZoomChanged: (
    listener: (zoom: InterfaceZoom) => void,
  ) => () => void;
  onAppliedColorScheme: (
    listener: (scheme: AppliedColorScheme) => void,
  ) => () => void;
  onFullScreenChanged: (listener: (fullScreen: boolean) => void) => () => void;
  openExternal: (url: string) => Promise<void>;
  openLogs: () => Promise<void>;
  about: () => Promise<AboutInfo>;
  updates: DesktopUpdatesApi;
  showDataDirectory: () => Promise<void>;
  showBackup: (path: string) => Promise<void>;
  openLicenses: () => Promise<void>;
  saveTextFile: (input: SaveTextFileInput) => Promise<SavedTextFile>;
  transcriptRetention: () => Promise<TranscriptRetention>;
  setTranscriptRetention: (days: number | null) => Promise<TranscriptRetention>;
  purgeTranscripts: (topic?: {
    groupId: string;
  }) => Promise<TranscriptRetention>;
  deleteLocalData: (confirmation: string) => Promise<void>;
  restrictions: () => Promise<RestrictionStatus>;
  backupDatabase: (hostId?: HostId) => Promise<DatabaseBackup>;
  focusWindow: () => Promise<void>;
  requestAttention: () => Promise<void>;
  setAttention: (attention: DesktopAttention) => Promise<void>;
  onOpenSession: (listener: (target: AttentionSession) => void) => () => void;
  keepRunningInBackground: () => Promise<boolean>;
  setKeepRunningInBackground: (enabled: boolean) => Promise<boolean>;
  reportError: (report: RendererErrorReport) => void;
  mobileStatus: () => Promise<MobileGatewayStatus>;
  enableMobile: () => Promise<MobileGatewayStatus>;
  disableMobile: () => Promise<MobileGatewayStatus>;
  pairMobile: () => Promise<MobilePairing>;
  revokeMobile: (deviceId: string) => Promise<MobileGatewayStatus>;
  listProviderProfiles: (hostId?: HostId) => Promise<ProviderProfile[]>;
  createProviderProfile: (
    input: CreateProviderProfileInput,
    hostId?: HostId,
  ) => Promise<ProviderProfile[]>;
  renameProviderProfile: (
    input: RenameProviderProfileInput,
    hostId?: HostId,
  ) => Promise<ProviderProfile[]>;
  removeProviderProfile: (
    input: { profileId: string },
    hostId?: HostId,
  ) => Promise<ProviderProfile[]>;
  providerUsage: (
    input: ProviderUsageInput,
    hostId?: HostId,
  ) => Promise<ProviderUsage>;
  readCosts: (input: ReadCostsInput, hostId?: HostId) => Promise<CostReport>;
  listCostBudgets: (hostId?: HostId) => Promise<CostBudgetList>;
  createCostBudget: (
    input: CreateCostBudgetInput,
    hostId?: HostId,
  ) => Promise<CostBudget>;
  updateCostBudget: (input: CostBudget, hostId?: HostId) => Promise<CostBudget>;
  deleteCostBudget: (
    input: { id: string },
    hostId?: HostId,
  ) => Promise<{ id: string }>;
  listComputers: () => Promise<Computer[]>;
  addComputer: (input: SshComputerInput) => Promise<Computer>;
  connectComputer: (hostId: HostId) => Promise<Computer>;
  disconnectComputer: (hostId: HostId) => Promise<Computer>;
  removeComputer: (hostId: HostId) => Promise<void>;
  health: (hostId?: HostId) => Promise<HostHealth>;
  claudeStatus: (
    hostId?: HostId,
    input?: ProviderProfileSelection,
  ) => Promise<ClaudeStatus>;
  codexStatus: (
    hostId?: HostId,
    input?: ProviderProfileSelection,
  ) => Promise<CodexStatus>;
  listSessions: (hostId?: HostId) => Promise<DesktopSession[]>;
  getSession: (
    input: GetSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  readSessionMessages: (
    input: ReadSessionMessagesInput,
    hostId?: HostId,
  ) => Promise<SessionMessagePage>;
  listReviews: (hostId?: HostId) => Promise<DesktopReview[]>;
  discoverSkills: (
    input: DiscoverSkillsInput,
    hostId?: HostId,
  ) => Promise<SkillCatalog>;
  listClaudeCommands: (
    input: ListClaudeCommandsInput,
    hostId?: HostId,
  ) => Promise<ClaudeCommandList>;
  readGitBranch: (
    input: ReadGitBranchInput,
    hostId?: HostId,
  ) => Promise<GitBranch>;
  searchHistory: (
    input: HistorySearchInput,
    hostId?: HostId,
  ) => Promise<HistorySearchPage>;
  searchTranscripts: (
    input: TranscriptSearchInput,
    hostId?: HostId,
  ) => Promise<TranscriptSearchPage>;
  listConversations: (
    input?: ListConversationsInput,
    hostId?: HostId,
  ) => Promise<ConversationImportCatalog>;
  adoptConversation: (
    input: AdoptConversationInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  listManagerImport: (
    input: ListManagerImportInput,
    hostId?: HostId,
  ) => Promise<ManagerImportCatalog>;
  adoptManagerImport: (
    input: AdoptManagerImportInput,
    hostId?: HostId,
  ) => Promise<ManagerImportResult>;
  trustRepositoryMcp: (
    input: TrustRepositoryMcpInput,
    hostId?: HostId,
  ) => Promise<McpServerList>;
  repositoryTrustSettings: (
    input: RepositoryTrustSettingsInput,
    hostId?: HostId,
  ) => Promise<RepositoryTrustSettings>;
  customWorktreeProviders: (
    input: WorktreeProviderInput,
    hostId?: HostId,
  ) => Promise<WorktreeProviderReply>;
  providerUsageGates: (
    input: ProviderUsageGateInput,
    hostId?: HostId,
  ) => Promise<ProviderUsageGateSettings>;
  readonlyIntegrationGrants: (
    input: ReadonlyIntegrationInput,
    hostId?: HostId,
  ) => Promise<ReadonlyIntegrationReply>;
  externalSessionMessages: (
    input: ExternalSessionSettingsInput,
    hostId?: HostId,
  ) => Promise<ExternalSessionSettings>;
  sessionMessageWatchers: (
    input: SessionMessageWatcherInput,
    hostId?: HostId,
  ) => Promise<SessionMessageWatcherReply>;
  listMcpServers: (
    input: ListMcpServersInput,
    hostId?: HostId,
  ) => Promise<McpServerList>;
  mcpConnections: (
    input: Omit<McpConnectionRequest, 'browser'>,
    hostId?: HostId,
  ) => Promise<McpConnectionList>;
  openMcpTerminal: (input: McpProfileTarget) => Promise<void>;
  setSessionMcp: (
    input: SetSessionMcpInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  readSessionWorktree: (
    input: ReadSessionWorktreeInput,
    hostId?: HostId,
  ) => Promise<SessionWorktreeStatus>;
  finishSessionWorktree: (
    input: FinishSessionWorktreeInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  readSessionWorktreeSetup: (
    input: ReadSessionWorktreeInput,
    hostId?: HostId,
  ) => Promise<SessionWorktreeSetup>;
  runSessionWorktreeSetup: (
    input: RunSessionWorktreeSetupInput,
    hostId?: HostId,
  ) => Promise<SessionWorktreeSetupResult>;
  listOrphanedSessionWorktrees: (
    hostId?: HostId,
  ) => Promise<OrphanedSessionWorktrees>;
  removeOrphanedSessionWorktree: (
    input: RemoveOrphanedSessionWorktreeInput,
    hostId?: HostId,
  ) => Promise<OrphanedSessionWorktreeRemoval>;
  listWorkspaceDirectory: (
    input: ListWorkspaceDirectoryInput,
    hostId?: HostId,
  ) => Promise<WorkspaceDirectory>;
  searchWorkspaceFiles: (
    input: SearchWorkspaceFilesInput,
    hostId?: HostId,
  ) => Promise<WorkspaceSearch>;
  readWorkspaceFile: (
    input: ReadWorkspaceFileInput,
    hostId?: HostId,
  ) => Promise<WorkspaceFile>;
  readSessionChanges: (
    input: ReadSessionChangesInput,
    hostId?: HostId,
  ) => Promise<SessionChanges>;
  readSessionChangePatch: (
    input: ReadSessionChangePatchInput,
    hostId?: HostId,
  ) => Promise<SessionChangePatch>;
  stageAttachment: (
    input: StageAttachmentInput,
    hostId?: HostId,
  ) => Promise<AttachmentUpload>;
  readAttachment: (
    input: ReadAttachmentInput,
    hostId?: HostId,
  ) => Promise<AttachmentContent>;
  openAttachment: (
    input: OpenAttachmentInput,
    hostId?: HostId,
  ) => Promise<void>;
  decideReview: (
    input: DecideReviewInput,
    hostId?: HostId,
  ) => Promise<DesktopReview>;
  createSession: (
    input: CreateSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  sendMessage: (
    input: SendMessageInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  assignSessionWorkflow: (
    input: AssignSessionWorkflowInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  forkSession: (
    input: ForkSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  restartSession: (
    input: RestartSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  resumeSession: (
    input: ResumeSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  readMergedWorktreeCleanup: (
    input: ReadMergedWorktreeCleanupInput,
    hostId?: HostId,
  ) => Promise<MergedWorktreeCleanup>;
  finishMergedWorktree: (
    input: FinishMergedWorktreeInput,
    hostId?: HostId,
  ) => Promise<MergedWorktreeFinish>;
  compactSession: (
    input: CompactSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  listSessionGroups: (hostId?: HostId) => Promise<SessionGroupList>;
  createSessionGroup: (
    input: CreateSessionGroupInput,
    hostId?: HostId,
  ) => Promise<SessionGroupList>;
  updateSessionGroup: (
    input: UpdateSessionGroupInput,
    hostId?: HostId,
  ) => Promise<SessionGroupList>;
  moveSessionGroup: (
    input: MoveSessionGroupInput,
    hostId?: HostId,
  ) => Promise<SessionGroupList>;
  deleteSessionGroup: (
    input: DeleteSessionGroupInput,
    hostId?: HostId,
  ) => Promise<SessionGroupList>;
  moveSession: (
    input: MoveSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  renameSession: (
    input: RenameSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  openSessionInTerminal: (
    input: OpenSessionTerminalInput,
    hostId?: HostId,
  ) => Promise<OpenedSessionTerminal>;
  setSessionTerminal: (
    input: SetSessionTerminalInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  setSessionPinned: (
    input: SetSessionPinnedInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  setSessionArchived: (
    input: SetSessionArchivedInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  deleteSession: (
    input: DeleteSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSessionDeletion>;
  restoreSession: (
    input: RestoreSessionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  listPullRequests: (
    input: ListPullRequestsInput,
    hostId?: HostId,
  ) => Promise<PullRequestList>;
  readPullRequest: (
    input: ReadPullRequestInput,
    hostId?: HostId,
  ) => Promise<PullRequest>;
  readPullRequestFiles: (
    input: ReadPullRequestInput,
    hostId?: HostId,
  ) => Promise<PullRequestFiles>;
  readPullRequestThreads: (
    input: ReadPullRequestInput,
    hostId?: HostId,
  ) => Promise<PullRequestThreads>;
  actOnPullRequest: (
    input: ActOnPullRequestInput,
    hostId?: HostId,
  ) => Promise<PullRequestActionResult>;
  linkSessionPullRequest: (
    input: LinkSessionPullRequestInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  findSessionPullRequest: (
    input: FindSessionPullRequestInput,
    hostId?: HostId,
  ) => Promise<PullRequestReference | null>;
  listTrackedRepositories: (hostId?: HostId) => Promise<TrackedRepository[]>;
  listRunningApps: (
    hostId?: HostId,
    input?: RunningAppQuery,
  ) => Promise<RunningAppList>;
  listInboxRules: (
    input: ListInboxRulesInput,
    hostId?: HostId,
  ) => Promise<InboxRuleCatalog>;
  validateInboxRule: (
    input: ValidateInboxRuleInput,
    hostId?: HostId,
  ) => Promise<InboxRuleValidation>;
  saveInboxRule: (
    input: SaveInboxRuleInput,
    hostId?: HostId,
  ) => Promise<InboxRuleCatalog>;
  deleteInboxRule: (
    input: DeleteInboxRuleInput,
    hostId?: HostId,
  ) => Promise<InboxRuleCatalog>;
  setInboxRuleEnabled: (
    input: SetInboxRuleEnabledInput,
    hostId?: HostId,
  ) => Promise<InboxRuleCatalog>;
  proposeInboxRule: (
    input: ProposeInboxRuleInput,
    hostId?: HostId,
  ) => Promise<InboxRuleProposal>;
  listInboxItems: (hostId?: HostId) => Promise<InboxItem[]>;
  listExternalInboxDevices: (hostId?: HostId) => Promise<ExternalInboxDevice[]>;
  readInboxCliInstallation: () => Promise<InboxCliInstallation | null>;
  enrollExternalInboxDevice: (
    input: z.input<typeof externalInboxDeviceNameSchema>,
    hostId?: HostId,
  ) => Promise<z.infer<typeof externalInboxEnrollmentSchema>>;
  revokeExternalInboxDevice: (
    input: z.input<typeof externalInboxDeviceIdSchema>,
    hostId?: HostId,
  ) => Promise<ExternalInboxDevice[]>;
  decideInboxItem: (
    input: DecideInboxItemInput,
    hostId?: HostId,
  ) => Promise<InboxItem>;
  branchLeases: (
    input: BranchLeaseInput,
    hostId?: HostId,
  ) => Promise<BranchLease[]>;
  readInboxSettings: (hostId?: HostId) => Promise<InboxSettings>;
  saveInboxSettings: (
    settings: InboxSettings,
    hostId?: HostId,
  ) => Promise<InboxSettings>;
  claudeAutonomy: (
    input: ClaudeAutonomyInput,
    hostId?: HostId,
  ) => Promise<ClaudeAutonomy>;
  computerAutonomy: (
    input: ComputerAutonomyInput,
    hostId?: HostId,
  ) => Promise<ComputerAutonomyResult>;
  readDefaultSessionFolder: (hostId?: HostId) => Promise<DefaultSessionFolder>;
  setDefaultSessionFolder: (
    directory: string | null,
    hostId?: HostId,
  ) => Promise<DefaultSessionFolder>;
  listWorktreeRecipes: (hostId?: HostId) => Promise<WorktreeRecipe[]>;
  saveWorktreeRecipe: (
    input: SaveWorktreeRecipeInput,
    hostId?: HostId,
  ) => Promise<WorktreeRecipe[]>;
  deleteWorktreeRecipe: (
    input: DeleteWorktreeRecipeInput,
    hostId?: HostId,
  ) => Promise<WorktreeRecipe[]>;
  matchWorktreeRecipe: (
    input: MatchWorktreeRecipeInput,
    hostId?: HostId,
  ) => Promise<WorktreeRecipeMatch>;
  startWorktreeRecipeTrial: (
    input: StartWorktreeRecipeTrialInput,
    hostId?: HostId,
  ) => Promise<WorktreeRecipeRun | null>;
  readWorktreeRecipeTrial: (
    input: WorktreeRecipeTrialRefInput,
    hostId?: HostId,
  ) => Promise<WorktreeRecipeRun | null>;
  stopWorktreeRecipeTrial: (
    input: WorktreeRecipeTrialRefInput,
    hostId?: HostId,
  ) => Promise<WorktreeRecipeRun | null>;
  readSessionWorktreeRecipe: (
    input: ReadSessionWorktreeRecipeInput,
    hostId?: HostId,
  ) => Promise<WorktreeRecipeRun | null>;
  decideSessionWorktreeRecipe: (
    input: DecideSessionWorktreeRecipeInput,
    hostId?: HostId,
  ) => Promise<WorktreeRecipeRun | null>;
  addTrackedRepository: (
    input: AddTrackedRepositoryInput,
    hostId?: HostId,
  ) => Promise<TrackedRepository[]>;
  removeTrackedRepository: (
    input: RemoveTrackedRepositoryInput,
    hostId?: HostId,
  ) => Promise<TrackedRepository[]>;
  reorderTrackedRepositories: (
    input: ReorderTrackedRepositoriesInput,
    hostId?: HostId,
  ) => Promise<TrackedRepository[]>;
  suggestTrackedRepositories: (
    hostId?: HostId,
  ) => Promise<TrackedRepositorySuggestion[]>;
  listTrackedPullRequests: (
    input: ListTrackedPullRequestsInput,
    hostId?: HostId,
  ) => Promise<TrackedPullRequestList[]>;
  readCodeReviewSettings: (hostId?: HostId) => Promise<CodeReviewSettings>;
  saveReviewerProfile: (
    input: SaveReviewerProfileInput,
    hostId?: HostId,
  ) => Promise<CodeReviewSettings>;
  deleteReviewerProfile: (
    input: DeleteReviewerProfileInput,
    hostId?: HostId,
  ) => Promise<CodeReviewSettings>;
  saveReviewConvention: (
    input: SaveReviewConventionInput,
    hostId?: HostId,
  ) => Promise<CodeReviewSettings>;
  deleteReviewConvention: (
    input: DeleteReviewConventionInput,
    hostId?: HostId,
  ) => Promise<CodeReviewSettings>;
  startPullRequestReview: (
    input: StartPullRequestReviewInput,
    hostId?: HostId,
  ) => Promise<DesktopReviewDraft>;
  listPullRequestReviews: (
    input: ListPullRequestReviewsInput,
    hostId?: HostId,
  ) => Promise<DesktopReviewDraft[]>;
  updateReviewFinding: (
    input: UpdateReviewFindingInput,
    hostId?: HostId,
  ) => Promise<DesktopReviewDraft>;
  discardPullRequestReview: (
    input: DiscardPullRequestReviewInput,
    hostId?: HostId,
  ) => Promise<DesktopReviewDraft>;
  publishPullRequestReview: (
    input: PublishPullRequestReviewInput,
    hostId?: HostId,
  ) => Promise<DesktopReviewPublishResult>;
  queueMessage: (
    input: SendMessageInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  cancelQueued: (
    input: QueuedMessageRefInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  startQueued: (
    input: StartQueuedInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  stopRun: (input: StopRunInput, hostId?: HostId) => Promise<DesktopSession>;
  respondApproval: (
    input: RespondApprovalInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  decideDelegation: (
    input: DecideDelegationInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  decideWorkerPlan: (
    input: DecideWorkerPlanInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  continueCoordinator: (
    input: ContinueCoordinatorInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  continueWorker: (
    input: ContinueWorkerInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  workerWorktree: (
    input: WorkerWorktreeInput,
    hostId?: HostId,
  ) => Promise<WorkerWorktreeResult>;
  decideSessionParent: (
    input: DecideSessionParentInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  decideSessionPlan: (
    input: DecideSessionPlanInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  answerSessionQuestion: (
    input: AnswerSessionQuestionInput,
    hostId?: HostId,
  ) => Promise<DesktopSession>;
  readCoordinatorWake: (
    input: { sessionId: string | null },
    hostId?: HostId,
  ) => Promise<CoordinatorWakeState>;
  setCoordinatorWake: (
    input: SetCoordinatorWakeInput,
    hostId?: HostId,
  ) => Promise<CoordinatorWakeState>;
  continueCoordinatorDelivery: (
    input: ContinueCoordinatorDeliveryInput,
    hostId?: HostId,
  ) => Promise<CoordinatorDeliveryReceipt>;
  steerChildSession: (
    input: OwnerSteerInput,
    hostId?: HostId,
  ) => Promise<SessionSteerResult>;
  decideChildSteering: (
    input: DecideSteeringInput,
    hostId?: HostId,
  ) => Promise<SessionSteerResult>;
  readChildWork: (
    input: OwnerChildWorkInput,
    hostId?: HostId,
  ) => Promise<ChildWorkPage>;
  readSessionControlPolicy: (hostId?: HostId) => Promise<CoordinatorPolicy>;
  saveSessionControlPolicy: (
    policy: CoordinatorPolicy,
    hostId?: HostId,
  ) => Promise<CoordinatorPolicy>;
  readWorkflowLaunchPolicy: (
    hostId?: HostId,
  ) => Promise<WorkflowLaunchPolicyState>;
  saveWorkflowLaunchPolicy: (
    input: SaveWorkflowLaunchPolicyInput,
    hostId?: HostId,
  ) => Promise<WorkflowLaunchPolicyState>;
  gateRules: (
    input: GateRulesInput,
    hostId?: HostId,
  ) => Promise<GateRuleOverview>;
  readLessons: (hostId?: HostId) => Promise<LessonOverview>;
  saveLessonSettings: (
    settings: LessonSettings,
    hostId?: HostId,
  ) => Promise<LessonOverview>;
  proposeLessons: (
    input: ProposeLessonsInput,
    hostId?: HostId,
  ) => Promise<LessonOverview>;
  decideLesson: (
    input: DecideLessonInput,
    hostId?: HostId,
  ) => Promise<LessonOverview>;
  subscribe: (listener: (event: WorkspaceEvent) => void) => () => void;
};
