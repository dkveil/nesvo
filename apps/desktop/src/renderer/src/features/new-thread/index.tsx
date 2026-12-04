import { Heading } from '@/shared/ui/heading';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { providerModelMatches, sessionIsolationSchema } from '@nesvo/contracts';
import type {
  Computer,
  CreateSessionInput,
  DefinitionIssue,
  DesktopApi,
  DesktopSession,
  ListMcpServersInput,
  McpServerList,
  MessageAttachment,
  AttachWorktree,
  WorktreeProviderReply,
  StartWorkflowTaskInput,
} from '@nesvo/contracts';
import {
  directoryLabel,
  errorDetail,
  providerChecked,
  providerModes,
  providers,
  providerUsable,
  type Provider,
  type ProviderStates,
} from '@/entities/session';
import {
  SelectSkill,
  type SelectedSkill,
  type TypedSubmission,
} from '@/features/select-skill';
import { SelectedSkillChip } from '@/features/select-skill/selected-skill-chip';
import { useFeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import {
  localCommandOf,
  type LocalCommand,
} from '@/features/select-skill/local-commands';
import { isModeCycleShortcut } from '@/features/session-mode/cycle-mode';
import {
  creationMode,
  cycleModeChoice,
  modeChoice,
  offeredChoices,
  type ModeChoice,
} from '@/features/session-mode/mode-choices';
import { ModePicker } from '@/features/session-mode/mode-picker';
import type { ProviderProfile } from '@nesvo/contracts';
import { ProfileSelect } from '@/features/provider-profiles/profile-select';
import { useProfileStatus } from '@/features/provider-profiles/use-profile-status';
import { ImportConversation } from '@/features/import-conversation';
import { ProviderSetup } from '@/features/provider-setup';
import { WorktreeRecipeHint } from '@/features/worktree-recipe';
import { AttachButton } from '@/features/attach-files/attach-button';
import { AttachmentPreviewProvider } from '@/features/attach-files/attachment-preview';
import { attachmentSupport } from '@/features/attach-files/attachment-support';
import { AttachmentTray } from '@/features/attach-files/attachment-tray';
import { composerTokens } from '@/features/attach-files/composer-tokens';
import { placeInText } from '@/features/attach-files/placement';
import type { ComposerAttachments } from '@/features/attach-files/use-composer-attachments';
import {
  expandReferences,
  placeReferences,
  referenceLimit,
  referenceTokens,
  removeTextPlacement,
  type FileReference,
  type ReferenceDraft,
} from '@/features/file-mentions/references';
import { useFileMentionPicker } from '@/features/file-mentions/use-file-mention-picker';
import { ComposerSend, SessionComposer } from '@/shared/ui/composer';
import {
  ComposerEditor,
  type ComposerEditorHandle,
} from '@/shared/ui/composer-editor';
import { StatusMessage } from '@/shared/ui/status-message';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Hint } from '@/shared/ui/tooltip';
import { HostPicker } from './host-picker';
import { LocationPicker } from './location-picker';
import { ModelPicker } from './model-picker';
import {
  workflowIssues,
  resolveGate,
  type WorkflowChoice,
} from './workflow-choice';
import { WorkflowPicker } from './workflow-picker';
import { resolveProviderEffort } from './reasoning-effort';
import { deriveThreadTitle } from './thread-title';
import { RepositoryReviewDialog } from './repository-review-dialog';
import { ExistingWorktrees } from './existing-worktrees';
import { WorktreeOptions, type WorktreeTarget } from './worktree-options';
import { hasCodexBrowserServer, sessionBrowser } from './session-browser';
import { useWorktreePreview } from './use-worktree-preview';
import {
  defaultProfileKey,
  readNewSessionDefaults,
} from './new-session-defaults';
import { HelperText } from '@/shared/ui/helper-text';
import { IssueList } from '@/shared/ui/issue-list';

export type ThreadSetup = {
  hostId: string;
  provider: Provider;
  profileId?: string | null;
  model: string;
  effort: string;
  mode: CreateSessionInput['mode'];
  planFirst?: boolean;
  directory: string;
};

export type NewThreadProps = {
  setup: ThreadSetup;
  draft: string;
  onDraft: (text: string) => void;
  attachments: ComposerAttachments;
  references: ReferenceDraft;
  onSetupChange: (setup: ThreadSetup) => void;
  computers: Computer[];
  defaultFolders: Readonly<Record<string, string | null>>;
  statuses: ProviderStates;
  profiles: ProviderProfile[];
  onOpenProviderSettings?: () => void;
  onRefreshProvider: (provider: Provider) => void;
  onManageComputers: () => void;
  busyReason: string;
  hostApi: Pick<
    DesktopApi,
    | 'discoverSkills'
    | 'workflows'
    | 'listConversations'
    | 'adoptConversation'
    | 'codexStatus'
    | 'claudeStatus'
    | 'matchWorktreeRecipe'
    | 'customWorktreeProviders'
    | 'searchWorkspaceFiles'
    | 'listMcpServers'
    | 'trustRepositoryMcp'
  >;
  onAdopted: (session: DesktopSession) => void;
  gitRepository: boolean;
  setupSummary?: ReactNode;
  onStart: (
    input: CreateSessionInput,
    text: string,
    skill: SelectedSkill | null,
    attachments: MessageAttachment[],
    references: FileReference[],
  ) => Promise<void>;
  onStartWorkflow: (
    input: StartWorkflowTaskInput,
  ) => Promise<'opened' | 'started'>;
};

const MAX_MESSAGE_LENGTH = 32000;

const composerColumn = { maxWidth: 'var(--composer-max-width)' };

export function NewThread({
  setup,
  draft: text,
  onDraft: setText,
  attachments,
  references,
  onSetupChange,
  computers,
  defaultFolders,
  statuses: defaultStatuses,
  profiles,
  onRefreshProvider: refreshDefaultProvider,
  onOpenProviderSettings,
  onManageComputers,
  busyReason,
  gitRepository,
  setupSummary,
  hostApi,
  onStart,
  onAdopted,
  onStartWorkflow,
}: NewThreadProps) {
  const isVisible = useFeatureVisibility();
  const [modelOpen, setModelOpen] = useState(false);
  const removePromptText = (start: number, end: number) => {
    setText(text.slice(0, start) + text.slice(end));
    attachments.onPlace(
      removeTextPlacement(
        attachments.items.map(item => ({
          id: item.localId,
          offset: item.offset,
        })),
        start,
        end,
      ),
    );
    return removeTextPlacement(references.items, start, end);
  };
  const runLocalCommand = (command: LocalCommand) => {
    const prefix = /^\s*\/[^\s]*\s?/.exec(text)?.[0];
    if (prefix) placeReferences(references, removePromptText(0, prefix.length));
    if (command === 'model') requestAnimationFrame(() => setModelOpen(true));
    else
      setError(
        command === 'clear'
          ? 'This conversation is already new.'
          : 'Send a message before compacting this conversation.',
      );
  };
  const [skill, setSkill] = useState<SelectedSkill | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [locationOpen, setLocationOpen] = useState(false);
  const [workflow, setWorkflow] = useState<WorkflowChoice | null>(null);
  const [issues, setIssues] = useState<DefinitionIssue[]>([]);
  const [startNotice, setStartNotice] = useState('');
  const [worktreeDefault] = useState(() => readNewSessionDefaults().worktree);
  const [worktreeChoice, setWorktreeChoice] = useState<WorktreeTarget | null>(
    null,
  );
  const [importOpen, setImportOpen] = useState(false);
  const [worktreeBranch, setWorktreeBranch] = useState('');
  const [worktreeTaskType, setWorktreeTaskType] = useState('');
  const [worktreeTicket, setWorktreeTicket] = useState('');
  const [attachment, setAttachment] = useState<{
    directory: string;
    hostId: string;
    choice: AttachWorktree;
  }>();
  const [worktreePreview, setWorktreePreview] =
    useState<Extract<WorktreeProviderReply, { action: 'effective' }>>();
  const [codexBrowser, setCodexBrowser] = useState<{
    key: string;
    available: boolean;
  }>();
  const [repositoryReview, setRepositoryReview] = useState<{
    hostId: string;
    target: Extract<ListMcpServersInput, { directory: string }>;
    list: McpServerList;
    start: () => Promise<void>;
  }>();
  const piped = !!workflow?.workflowName;
  const input = useRef<ComposerEditorHandle>(null);
  const submitting = useRef(false);
  const mounted = useRef(true);
  const latestSetup = useRef(setup);
  useEffect(() => {
    latestSetup.current = setup;
  }, [setup]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const computer = computers.find(item => item.id === setup.hostId);
  const connected = computer?.status === 'connected';
  const worktreeAvailable =
    !piped &&
    gitRepository &&
    !!computer?.capabilities.includes('session-worktrees');
  const worktreeTarget: WorktreeTarget =
    worktreeChoice ?? (worktreeDefault && worktreeAvailable ? 'new' : 'folder');
  const useWorktree = worktreeTarget !== 'folder';
  const attached =
    worktreeTarget === 'existing' &&
    attachment?.directory === setup.directory &&
    attachment.hostId === setup.hostId
      ? attachment.choice
      : undefined;
  const customWorktrees =
    connected &&
    worktreeAvailable &&
    !!computer?.capabilities.includes('custom-worktree-providers');
  const planFirstAvailable =
    !piped && !!computer?.capabilities.includes('session-stages');
  const usePlanFirst = !!setup.planFirst && planFirstAvailable;
  const isolation = sessionIsolationSchema.safeParse({
    kind: 'worktree',
    ...(attached
      ? { attach: attached }
      : {
          branch: worktreeBranch.trim() || undefined,
          task:
            worktreeTaskType || worktreeTicket
              ? {
                  type: worktreeTaskType || undefined,
                  ticket: worktreeTicket || undefined,
                }
              : undefined,
        }),
  });
  const previewTitle =
    text.trim() || references.items.length
      ? deriveThreadTitle(
          expandReferences(text, references.items, 0, 'title').text,
        )
      : 'New session';
  useWorktreePreview({
    api: hostApi,
    enabled: customWorktrees && useWorktree && !attached,
    hostId: setup.hostId,
    directory: setup.directory,
    title: previewTitle,
    branch: worktreeBranch,
    taskType: worktreeTaskType,
    ticket: worktreeTicket,
    onPreview: setWorktreePreview,
  });
  const validProfile =
    !setup.profileId ||
    profiles.some(
      profile =>
        profile.id === setup.profileId && profile.provider === setup.provider,
    );
  const profileProbe = useProfileStatus(
    hostApi,
    setup.hostId,
    setup.provider,
    setup.profileId,
    connected && validProfile,
  );
  const statuses = setup.profileId
    ? { ...defaultStatuses, [setup.provider]: profileProbe.state }
    : defaultStatuses;
  const onRefreshProvider = (provider: Provider) => {
    if (provider === setup.provider && setup.profileId) profileProbe.refresh();
    else refreshDefaultProvider(provider);
  };
  const accountFor = (hostId: string, provider: Provider) =>
    readNewSessionDefaults().profileIds[defaultProfileKey(hostId, provider)] ??
    null;
  const providerState = statuses[setup.provider];
  const modes = providerModes(setup.provider, providerState.status);
  const offeredModes = offeredChoices(modes, planFirstAvailable);
  const currentMode = modeChoice(setup.mode, usePlanFirst);
  const modeRefusals: Partial<Record<ModeChoice, string>> = {
    ...providerState.status?.modeRefusals,
    ...(planFirstAvailable
      ? {}
      : {
          plan: piped
            ? 'Workflow tasks follow their own steps.'
            : 'This computer cannot plan first yet.',
        }),
  };
  const chooseMode = (choice: ModeChoice) =>
    onSetupChange({ ...setup, ...creationMode(choice) });
  const browserCapable = !!computer?.capabilities.includes('session-browser');
  const codexBrowserKey = JSON.stringify([
    setup.hostId,
    setup.profileId ?? null,
    setup.directory.trim(),
  ]);
  const checkCodexBrowser =
    connected &&
    browserCapable &&
    !piped &&
    setup.provider === 'Codex' &&
    !!computer?.capabilities.includes('mcp-servers');
  useEffect(() => {
    if (!checkCodexBrowser) return;
    let current = true;
    const [hostId, profileId, directory] = JSON.parse(codexBrowserKey) as [
      string,
      string | null,
      string,
    ];
    void hostApi
      .listMcpServers({ provider: 'Codex', profileId, directory }, hostId)
      .then(
        list => hasCodexBrowserServer(list),
        () => false,
      )
      .then(available => {
        if (current) setCodexBrowser({ key: codexBrowserKey, available });
      });
    return () => {
      current = false;
    };
  }, [checkCodexBrowser, codexBrowserKey, hostApi]);
  const browserState = sessionBrowser({
    provider: setup.provider,
    capable: browserCapable,
    workflow: piped,
    claudeBrowser:
      providerState.status && 'browser' in providerState.status
        ? providerState.status.browser
        : null,
    codexBrowserServer:
      codexBrowser?.key === codexBrowserKey
        ? codexBrowser.available
        : checkCodexBrowser
          ? null
          : false,
  });
  const useBrowser = browserState.enabled;
  const providerReady =
    providerState.status?.status === 'ready' &&
    !providerState.loading &&
    !providerState.error;
  const noProviderUsable = providers.every(
    item => providerChecked(statuses[item]) && !providerUsable(statuses[item]),
  );
  const someProviderUsable = providers.some(item =>
    providerUsable(statuses[item]),
  );
  const [setupHostId, setSetupHostId] = useState('');
  if (connected && noProviderUsable && setupHostId !== setup.hostId)
    setSetupHostId(setup.hostId);
  if (someProviderUsable && setupHostId === setup.hostId) setSetupHostId('');
  const showSetup =
    connected &&
    setupHostId === setup.hostId &&
    !profiles.length &&
    !setup.profileId;
  const models = providerState.status?.models ?? [];
  const model = models.some(option => providerModelMatches(option, setup.model))
    ? setup.model
    : (models[0]?.id ?? '');
  const effort = resolveProviderEffort(
    setup.provider,
    providerState,
    model,
    setup.effort,
  );
  const support = attachmentSupport({
    provider: setup.provider,
    model,
    modelLabel:
      models.find(option => providerModelMatches(option, model))?.label ??
      'This model',
    state: providerState,
    capabilities: computer?.capabilities ?? [],
  });
  const attachmentsReady = attachments.items.every(
    item => item.status === 'ready' && support[item.kind].enabled,
  );
  const mentions = useFileMentionPicker({
    scope: { directory: setup.directory.trim() },
    hostId: setup.hostId,
    api: hostApi.searchWorkspaceFiles,
    enabled:
      connected &&
      !pending &&
      !piped &&
      !!setup.directory.trim() &&
      !!computer?.capabilities.includes('workspace-file-mentions'),
    value: text,
    onPick: (path, start, end) => {
      if (references.items.length >= referenceLimit) {
        attachments.onNotice(
          `Reference up to ${referenceLimit} files per message.`,
        );
        return;
      }
      const { offsets } = removePromptText(start, end);
      references.onChange([
        ...references.items.map(item => ({
          ...item,
          offset: offsets[item.id] ?? item.offset,
        })),
        { id: crypto.randomUUID(), path, offset: start },
      ]);
    },
  });
  const addFiles = (
    files: File[],
    offset = input.current?.selection().start ?? text.length,
  ) => {
    if (!piped && connected && !pending)
      attachments.onAdd(files, offset, support);
  };
  useEffect(() => {
    if (!showSetup) input.current?.focus();
  }, [showSetup]);
  const project = setup.directory.trim()
    ? directoryLabel(setup.directory.trim())
    : '';
  const blockedReason = !connected
    ? `${computer?.name ?? 'This computer'} is offline. Connect it in Computers to start a thread.`
    : busyReason
      ? busyReason
      : !validProfile
        ? 'The selected account is unavailable on this computer. Choose another account.'
        : piped && setup.profileId
          ? 'Choose Default account to start a workflow task.'
          : !providerReady
            ? `${setup.provider} is not ready on ${computer?.name ?? 'this computer'}.`
            : !model
              ? 'No model is available for this provider yet.'
              : !piped && useWorktree && worktreeAvailable && !isolation.success
                ? 'Use a valid Git branch name for the worktree.'
                : !piped && worktreeTarget === 'existing' && !attached
                  ? 'Choose an existing worktree in the folder picker.'
                  : '';
  const canSend =
    !pending &&
    !blockedReason &&
    (piped || !useWorktree || (worktreeAvailable && isolation.success)) &&
    (workflow?.workflowName
      ? !!workflow.specPath.trim()
      : !!text.trim() || !!references.items.length);
  const changeWorkflow = (next: WorkflowChoice | null) => {
    if (next?.workflowName) setSkill(null);
    setWorkflow(next);
    setIssues([]);
    setError('');
    setStartNotice('');
  };
  const startWorkflow = async (choice: WorkflowChoice) => {
    const gate = resolveGate(choice, setup.provider, statuses);
    const title = text.trim()
      ? deriveThreadTitle(text.trim())
      : choice.specTitle;
    let outcome: 'opened' | 'started';
    try {
      outcome = await onStartWorkflow({
        specPath: choice.specPath.trim(),
        workflowName: choice.workflowName,
        ...(title ? { title: title.slice(0, 100) } : {}),
        provider: setup.provider,
        model,
        ...(effort ? { effort } : {}),
        mode: setup.mode,
        directory: setup.directory.trim(),
        isolation:
          choice.isolation && setup.directory.trim() ? 'worktree' : 'none',
        gateProvider: gate.provider,
        gateModel: gate.model,
      });
    } catch (failure) {
      setError(`Could not start the workflow task. ${errorDetail(failure)}`);
      try {
        const catalog = await hostApi.workflows.validateDefinitions(
          setup.hostId,
          { directory: setup.directory.trim() },
        );
        if (mounted.current)
          setIssues(
            workflowIssues(catalog, choice.workflowName, choice.specPath),
          );
      } catch {
        return;
      }
      return;
    }
    if (!mounted.current || outcome === 'opened') return;
    setWorkflow(null);
    setText('');
    setStartNotice(
      'The task started. Its session appears in the sidebar once this computer reports it.',
    );
  };
  const submit = async (
    resolveTyped: (draft: string) => Promise<TypedSubmission>,
  ) => {
    const command = localCommandOf(text);
    if (command && !skill && !piped && !pending) {
      runLocalCommand(command);
      return;
    }
    if (!canSend || submitting.current || (!piped && !attachmentsReady)) return;
    if (workflow?.workflowName) {
      submitting.current = true;
      setPending(true);
      setError('');
      setIssues([]);
      setStartNotice('');
      try {
        await startWorkflow(workflow);
      } finally {
        submitting.current = false;
        if (mounted.current) setPending(false);
      }
      return;
    }
    submitting.current = true;
    setPending(true);
    setError('');
    try {
      const submittedSetup = setup;
      const typed = skill ? null : await resolveTyped(text);
      if (typed?.status === 'error' || !mounted.current) return;
      if (latestSetup.current !== submittedSetup) {
        setError(
          'The thread settings changed while the skill was checked. Send again to use the new settings.',
        );
        return;
      }
      const message = typed?.status === 'skill' ? typed.text : text.trim();
      const chosen = typed?.status === 'skill' ? typed.skill : skill;
      const leading = Math.max(0, text.indexOf(message));
      const mentions = references.items.map(item => ({
        ...item,
        offset: Math.max(0, Math.min(message.length, item.offset - leading)),
      }));
      const expanded = expandReferences(message, mentions, 0).text;
      if (!expanded || expanded.length > MAX_MESSAGE_LENGTH)
        throw new Error(
          'Shorten the message or remove file references before sending.',
        );
      const title = deriveThreadTitle(
        expandReferences(message, mentions, 0, 'title').text,
      );
      const files = placeInText(
        attachments.items.flatMap(item =>
          item.attachment
            ? [
                item.offset == null
                  ? item.attachment
                  : { ...item.attachment, offset: item.offset },
              ]
            : [],
        ),
        leading,
        message.length,
      );
      let isolated =
        useWorktree && isolation.success ? isolation.data : undefined;
      if (customWorktrees && isolated && !attached) {
        const effective = await hostApi.customWorktreeProviders(
          {
            action: 'effective',
            directory: setup.directory,
            title,
            branch: isolated.branch,
            fields: isolated.task,
          },
          setup.hostId,
        );
        if (!mounted.current || latestSetup.current !== submittedSetup) return;
        if (effective.action === 'effective') {
          setWorktreePreview(effective);
          if (effective.reason) throw new Error(effective.reason);
          if (effective.provider)
            isolated = {
              ...isolated,
              providerRevision: effective.provider.fingerprint,
            };
        }
      }
      const start = () =>
        onStart(
          {
            title,
            provider: setup.provider,
            ...(setup.profileId ? { profileId: setup.profileId } : {}),
            model,
            ...(effort ? { effort } : {}),
            mode: setup.mode,
            directory: setup.directory.trim(),
            ...(isolated ? { isolation: isolated } : {}),
            ...(usePlanFirst ? { planFirst: true } : {}),
            ...(useBrowser ? { browser: true } : {}),
          },
          message,
          chosen,
          files,
          mentions,
        );
      if (
        gitRepository &&
        computer?.capabilities.includes('repository-trust-rules')
      ) {
        const target = {
          provider: setup.provider,
          profileId: setup.profileId,
          directory: setup.directory.trim(),
        };
        const list = await hostApi.listMcpServers(target, setup.hostId);
        if (!mounted.current || latestSetup.current !== submittedSetup) return;
        const repository = list.repository;
        if (
          repository &&
          repository.identity?.status !== 'unverified' &&
          (repository.status === 'needs-trust' ||
            repository.status === 'unavailable' ||
            repository.changed)
        ) {
          setRepositoryReview({ hostId: setup.hostId, target, list, start });
          return;
        }
      }
      await start();
    } catch (failure) {
      setError(`Could not start the thread. ${errorDetail(failure)}`);
    } finally {
      submitting.current = false;
      if (mounted.current) setPending(false);
    }
  };
  return (
    <section
      aria-label="New thread"
      data-host-id={setup.hostId}
      className="flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center px-5 pb-16 lg:px-6"
    >
      {repositoryReview && (
        <RepositoryReviewDialog
          api={hostApi}
          hostId={repositoryReview.hostId}
          target={repositoryReview.target}
          list={repositoryReview.list}
          onOpenChange={open => {
            if (!open) setRepositoryReview(undefined);
          }}
          onContinue={async () => {
            await repositoryReview.start();
            if (mounted.current) setRepositoryReview(undefined);
          }}
        />
      )}
      <div className="w-full space-y-5" style={composerColumn}>
        {showSetup ? (
          <ProviderSetup
            statuses={statuses}
            computerName={computer?.name ?? 'this computer'}
            onCheckAgain={() => {
              for (const item of providers) onRefreshProvider(item);
            }}
          />
        ) : (
          <header className="space-y-1 text-center">
            <Heading level="page">What should we build?</Heading>
            {project && (
              <Hint label={setup.directory.trim()}>
                <HelperText data-thread-project className="truncate">
                  {project}
                </HelperText>
              </Hint>
            )}
          </header>
        )}
        <SelectSkill
          scope={{
            hostId: setup.hostId,
            provider: setup.provider,
            input: {
              provider: setup.provider,
              ...(setup.profileId ? { profileId: setup.profileId } : {}),
              directory: setup.directory.trim(),
            },
          }}
          api={hostApi}
          enabled={connected && !pending && !piped}
          draft={text}
          onLocalCommand={runLocalCommand}
          onSelect={next => {
            setSkill(next);
            const prefix = /^\/[^\s]*\s?/.exec(text)?.[0];
            if (prefix)
              placeReferences(references, removePromptText(0, prefix.length));
          }}
          onFocusMessage={() => input.current?.focus()}
        >
          {({
            anchor,
            notice,
            onKeyDown: onSkillKeyDown,
            onInput,
            resolveTyped,
            inputAria,
          }) => (
            <form
              onDragOver={event => {
                if (!piped && event.dataTransfer.types.includes('Files'))
                  event.preventDefault();
              }}
              onDrop={event => {
                if (piped || !event.dataTransfer.types.includes('Files'))
                  return;
                event.preventDefault();
                addFiles(
                  [...event.dataTransfer.files],
                  input.current?.offsetAt(event.clientX, event.clientY) ??
                    undefined,
                );
              }}
              onSubmit={event => {
                event.preventDefault();
                void submit(resolveTyped);
              }}
              className="space-y-2"
            >
              <AttachmentPreviewProvider
                hostId={setup.hostId}
                sessionId=""
                api={attachments.api}
              >
                {anchor(
                  <SessionComposer
                    tray={
                      !piped && (
                        <AttachmentTray
                          items={attachments.items.filter(
                            item =>
                              item.kind === 'image' || item.offset == null,
                          )}
                          onRemove={attachments.onRemove}
                        />
                      )
                    }
                    skill={
                      skill && (
                        <SelectedSkillChip
                          skill={skill}
                          onRemove={() => setSkill(null)}
                        />
                      )
                    }
                    editor={mentions.wrap(
                      <div>
                        <ComposerEditor
                          ref={input}
                          id="thread-input"
                          aria-label="Message"
                          placeholder={
                            piped
                              ? 'Task title (optional). The spec starts the task.'
                              : 'Ask anything. / for commands'
                          }
                          value={text}
                          {...inputAria}
                          {...mentions.inputAria}
                          onInput={onInput}
                          tokens={
                            piped
                              ? []
                              : [
                                  ...composerTokens(
                                    attachments.items,
                                    attachments.onRemove,
                                  ),
                                  ...referenceTokens(references),
                                ]
                          }
                          onChange={({ value, offsets, removed }) => {
                            setText(value);
                            if (!piped) {
                              attachments.onPlace({ offsets, removed });
                              placeReferences(references, { offsets, removed });
                              mentions.onEdit(
                                value,
                                input.current?.selection().start ??
                                  value.length,
                              );
                            }
                          }}
                          onPaste={event => {
                            const files = [...event.clipboardData.files];
                            if (piped || !files.length) return;
                            addFiles(files);
                            if (!event.clipboardData.getData('text/plain'))
                              event.preventDefault();
                          }}
                          onKeyDown={event => {
                            mentions.onKeyDown(event);
                            onSkillKeyDown(event);
                            if (event.defaultPrevented) return;
                            if (isModeCycleShortcut(event.nativeEvent)) {
                              const next = cycleModeChoice(
                                setup.provider,
                                offeredModes,
                                currentMode,
                              );
                              if (
                                providerReady &&
                                connected &&
                                !pending &&
                                next !== currentMode
                              ) {
                                event.preventDefault();
                                chooseMode(next);
                              }
                              return;
                            }
                            if (
                              event.key === 'Enter' &&
                              !event.shiftKey &&
                              !event.nativeEvent.isComposing
                            ) {
                              event.preventDefault();
                              void submit(resolveTyped);
                            }
                          }}
                          maxLength={MAX_MESSAGE_LENGTH}
                          disabled={pending}
                        />
                      </div>,
                    )}
                    start={
                      <>
                        {!piped && (
                          <AttachButton
                            support={support}
                            disabled={!connected || pending}
                            onFiles={addFiles}
                          />
                        )}
                        {(isVisible('workflows') || !!workflow) && (
                          <WorkflowPicker
                            key={`${setup.hostId}:${setup.directory.trim()}`}
                            hostId={setup.hostId}
                            directory={setup.directory}
                            connected={connected}
                            authorProvider={setup.provider}
                            statuses={statuses}
                            api={hostApi.workflows}
                            value={workflow}
                            disabled={pending}
                            onChange={changeWorkflow}
                          />
                        )}
                        <span className="min-w-0 truncate">
                          {pending ? 'Starting…' : blockedReason}
                        </span>
                      </>
                    }
                    end={
                      <>
                        <ModelPicker
                          open={modelOpen}
                          onOpenChange={setModelOpen}
                          provider={setup.provider}
                          model={model}
                          effort={effort}
                          claudeEffort
                          statuses={statuses}
                          disabled={pending}
                          onChange={(provider, nextModel, nextEffort) => {
                            if (provider !== setup.provider) setSkill(null);
                            onSetupChange({
                              ...setup,
                              provider,
                              profileId:
                                provider === setup.provider
                                  ? setup.profileId
                                  : accountFor(setup.hostId, provider),
                              model: nextModel,
                              effort: nextEffort,
                              mode: providerModes(
                                provider,
                                statuses[provider].status,
                              ).includes(setup.mode)
                                ? setup.mode
                                : 'read-only',
                            });
                          }}
                          onRefreshProvider={onRefreshProvider}
                          onOpenProviderSettings={onOpenProviderSettings}
                        />
                        <ComposerSend
                          disabled={!canSend || (!piped && !attachmentsReady)}
                          label={piped ? 'Start workflow task' : 'Send message'}
                          shortcut="Enter"
                        />
                      </>
                    }
                  />,
                )}
              </AttachmentPreviewProvider>
              {notice}
              {!piped &&
                (attachments.notice ||
                  (!attachmentsReady &&
                    attachments.items.some(
                      item => item.status !== 'uploading',
                    ))) && (
                  <StatusMessage tone="warning">
                    {attachments.notice ||
                      'Remove files that cannot be attached before sending.'}
                  </StatusMessage>
                )}
              {setupSummary}
              <div className="flex min-w-0 items-center gap-1 px-2">
                <ModePicker
                  provider={setup.provider}
                  offered={offeredModes}
                  refusals={modeRefusals}
                  value={currentMode}
                  disabled={pending}
                  note={
                    setup.provider === 'Claude Code' &&
                    modes.every(option => option === 'read-only')
                      ? 'Claude runs read-only analysis in Nesvo'
                      : 'Cycle in the message box'
                  }
                  onChange={chooseMode}
                />
                <HostPicker
                  computers={computers}
                  defaultFolders={defaultFolders}
                  hostId={setup.hostId}
                  disabled={pending}
                  browser={browserState}
                  onChange={hostId => {
                    if (hostId !== setup.hostId) {
                      setSkill(null);
                      changeWorkflow(null);
                      setWorktreeChoice(null);
                      setWorktreeBranch('');
                    }
                    const previousDefault = defaultFolders[setup.hostId] ?? '';
                    const keepsDefault =
                      !setup.directory.trim() ||
                      setup.directory.trim() === previousDefault;
                    onSetupChange({
                      ...setup,
                      hostId,
                      directory:
                        hostId !== setup.hostId && keepsDefault
                          ? (defaultFolders[hostId] ?? '')
                          : setup.directory,
                      profileId:
                        hostId === setup.hostId
                          ? setup.profileId
                          : accountFor(hostId, setup.provider),
                    });
                  }}
                  onManageComputers={
                    isVisible('computers') ? onManageComputers : undefined
                  }
                  onImportConversation={
                    isVisible('conversation-import')
                      ? () => setImportOpen(true)
                      : undefined
                  }
                />
                {(profiles.some(
                  profile => profile.provider === setup.provider,
                ) ||
                  setup.profileId) && (
                  <ProfileSelect
                    profiles={profiles}
                    provider={setup.provider}
                    value={setup.profileId}
                    disabled={pending || !connected}
                    className="max-w-40"
                    fullWidth={false}
                    onChange={profileId => {
                      setSkill(null);
                      setError('');
                      onSetupChange({
                        ...setup,
                        profileId,
                        model: 'default',
                        effort: '',
                        mode: 'read-only',
                      });
                    }}
                  />
                )}
                <LocationPicker
                  label="Folder"
                  directory={setup.directory}
                  defaultDirectory={defaultFolders[setup.hostId] ?? null}
                  computerName={computer?.name ?? 'this computer'}
                  disabled={pending}
                  open={locationOpen && !pending}
                  onOpenChange={setLocationOpen}
                  worktreeLabel={
                    !worktreeAvailable || !useWorktree
                      ? undefined
                      : attached
                        ? attached.branch
                        : worktreeTarget === 'existing'
                          ? 'Existing worktree'
                          : worktreeBranch.trim() || 'New worktree'
                  }
                  onChange={directory => {
                    if (directory !== setup.directory) {
                      setSkill(null);
                      changeWorkflow(null);
                      setWorktreeChoice(null);
                      setWorktreeBranch('');
                    }
                    onSetupChange({ ...setup, directory });
                  }}
                  target={worktreeAvailable ? worktreeTarget : 'folder'}
                  targets={
                    worktreeAvailable
                      ? [
                          'folder',
                          'new',
                          ...(customWorktrees ? (['existing'] as const) : []),
                        ]
                      : ['folder']
                  }
                  onTargetChange={setWorktreeChoice}
                >
                  {worktreeAvailable && (
                    <WorktreeOptions
                      target={worktreeTarget}
                      disabled={pending}
                      branch={worktreeBranch}
                      branchValid={isolation.success}
                      onBranchChange={setWorktreeBranch}
                      taskFields={
                        customWorktrees &&
                        worktreePreview?.provider && (
                          <div className="grid grid-cols-2 gap-2">
                            <Field id="worktree-task-type" label="Task type">
                              <Input
                                id="worktree-task-type"
                                placeholder="fix"
                                value={worktreeTaskType}
                                onChange={event =>
                                  setWorktreeTaskType(event.target.value)
                                }
                                disabled={pending}
                              />
                            </Field>
                            <Field id="worktree-ticket" label="Ticket">
                              <Input
                                id="worktree-ticket"
                                placeholder="TASK-123"
                                value={worktreeTicket}
                                onChange={event =>
                                  setWorktreeTicket(event.target.value)
                                }
                                disabled={pending}
                              />
                            </Field>
                          </div>
                        )
                      }
                      preview={
                        customWorktrees &&
                        (worktreePreview?.reason ? (
                          <StatusMessage tone="warning">
                            {worktreePreview.reason}
                          </StatusMessage>
                        ) : (
                          <HelperText>
                            {worktreePreview?.provider?.name ?? 'Built-in Git'}
                            {worktreePreview?.branch
                              ? `, ${worktreePreview.branch.replace(/00000000$/, '…')}`
                              : ''}
                          </HelperText>
                        ))
                      }
                      existing={
                        customWorktrees && (
                          <ExistingWorktrees
                            key={setup.hostId + ':' + setup.directory}
                            api={hostApi}
                            hostId={setup.hostId}
                            directory={setup.directory}
                            adopted={attached}
                            onAdopt={choice =>
                              setAttachment({
                                directory: setup.directory,
                                hostId: setup.hostId,
                                choice,
                              })
                            }
                            onView={directory => {
                              onSetupChange({ ...setup, directory });
                              setWorktreeChoice('folder');
                            }}
                          />
                        )
                      }
                    />
                  )}
                </LocationPicker>
              </div>
              <WorktreeRecipeHint
                api={hostApi}
                directory={setup.directory}
                boundWorktree={
                  !!attached || worktreePreview?.provider?.kind === 'external'
                }
                enabled={
                  worktreeAvailable &&
                  useWorktree &&
                  connected &&
                  !!computer?.capabilities.includes('worktree-recipes')
                }
              />
              {!piped && useWorktree && !worktreeAvailable && (
                <StatusMessage tone="warning" variant="notice">
                  Choose a Git project folder to create the worktree.
                </StatusMessage>
              )}
              {error && (
                <StatusMessage tone="error" variant="notice">
                  {error}
                </StatusMessage>
              )}
              {startNotice && (
                <StatusMessage tone="success" variant="notice">
                  {startNotice}
                </StatusMessage>
              )}
              <IssueList label="Workflow issues" issues={issues} />
            </form>
          )}
        </SelectSkill>
        <ImportConversation
          key={[setup.hostId, computer?.instanceId].join(':')}
          open={importOpen}
          onOpenChange={setImportOpen}
          computer={computer}
          profiles={profiles}
          initialProfileId={setup.profileId}
          api={hostApi}
          onAdopted={onAdopted}
        />
      </div>
    </section>
  );
}
