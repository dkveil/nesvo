import { isCostBudgetRefusal } from '@/shared/lib/cost-budget-refusal';
import type { ModeChoice } from '@/features/session-mode/mode-choices';
import {
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import type {
  DesktopSession as Session,
  CodeComment,
  MessageAttachment,
  Computer,
} from '@nesvo/contracts';
import { errorDetail, type ProviderState } from '@/entities/session';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import type { SelectedSkill } from '@/features/select-skill';
import type { ModelSelection } from '@/widgets/conversation';
import { desktopApi } from '../model/use-sessions';
import {
  expandReferences,
  type useFileReferences,
} from '@/features/file-mentions/references';
import type { useComposerAttachments } from '@/features/attach-files/use-composer-attachments';
import {
  clearCodeComments,
  readyCodeComments,
  restoreCodeComments,
} from '@/features/code-comments/store';
import {
  placeInText,
  withoutPlacement,
} from '@/features/attach-files/placement';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

export function useSendState() {
  const [feedbackNotice, setFeedbackNotice] = useState<{
    key: string;
    text: string;
    warning: boolean;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const sendAttempts = useRef<
    Record<
      string,
      {
        text: string;
        skillId?: string;
        skillHash?: string;
        selection: ModelSelection | null;
        mode: ModeChoice | null;
        attachmentIds: string;
        messageId: string;
      }
    >
  >({});
  const stopping = useRef(new Set<string>());
  return {
    feedbackNotice,
    setFeedbackNotice,
    sending,
    setSending,
    sendingRef,
    sendAttempts,
    stopping,
  };
}

type UseSendMessageInput = {
  sendAttempts: RefObject<
    Record<
      string,
      {
        text: string;
        skillId?: string;
        skillHash?: string;
        selection: ModelSelection | null;
        mode: ModeChoice | null;
        attachmentIds: string;
        messageId: string;
      }
    >
  >;
  sendingRef: RefObject<boolean>;
  setSending: Dispatch<SetStateAction<boolean>>;
  setFeedbackNotice: Dispatch<
    SetStateAction<{
      key: string;
      text: string;
      warning: boolean;
    } | null>
  >;
  setErrors: Dispatch<SetStateAction<Record<string, string>>>;
  supportsInlineAttachments: (hostId: string) => boolean;
  store: WorkspaceStore;
  selected: Session | undefined;
  orchestration: boolean;
  selectedComputer: Computer | undefined;
  pendingModeOf: (target: Session) => ModeChoice | null;
  modelSelections: Record<string, ModelSelection | null>;
  selectedKey: string;
  selectedSkills: Record<string, SelectedSkill | null>;
  composerAttachments: ReturnType<typeof useComposerAttachments>;
  fileReferences: ReturnType<typeof useFileReferences>;
  connection: 'connecting' | 'ready' | 'unavailable';
  folderBusy: boolean;
  selectedProviderState: ProviderState | undefined;
  drafts: Record<string, string>;
  draftVersions: RefObject<Record<string, number>>;
  setDrafts: Dispatch<SetStateAction<Record<string, string>>>;
  clearModelSelection: (key: string, sent: ModelSelection | null) => void;
  clearModeSelection: (key: string, sent: ModeChoice | null) => void;
  setSelectedSkills: Dispatch<
    SetStateAction<Record<string, SelectedSkill | null>>
  >;
  changeDraft: (id: string, value: string) => void;
  setModelSelections: Dispatch<
    SetStateAction<Record<string, ModelSelection | null>>
  >;
  setModeSelections: Dispatch<
    SetStateAction<Record<string, ModeChoice | null>>
  >;
  stopping: RefObject<Set<string>>;
};

export function useSendMessage({
  sendAttempts,
  sendingRef,
  setSending,
  setFeedbackNotice,
  setErrors,
  supportsInlineAttachments,
  store,
  selected,
  orchestration,
  selectedComputer,
  pendingModeOf,
  modelSelections,
  selectedKey,
  selectedSkills,
  composerAttachments,
  fileReferences,
  connection,
  folderBusy,
  selectedProviderState,
  drafts,
  draftVersions,
  setDrafts,
  clearModelSelection,
  clearModeSelection,
  setSelectedSkills,
  changeDraft,
  setModelSelections,
  setModeSelections,
  stopping,
}: UseSendMessageInput) {
  const deliver = async (
    target: Session,
    text: string,
    skill: SelectedSkill | null,
    onAcknowledge: () => void,
    queued = false,
    selection: ModelSelection | null = null,
    mode: ModeChoice | null = null,
    attachments: readonly MessageAttachment[] = [],
    codeComments: readonly CodeComment[] = [],
  ) => {
    const sessionId = target.id;
    const attachmentIds = [...attachments, ...codeComments]
      .map(item => `${item.id}@${item.offset ?? ''}`)
      .join();
    const sessionKey = entityKey(target);
    const hostId = target.hostId;
    const skillId = skill?.id;
    const skillHash = skill?.contentHash;
    const prior = sendAttempts.current[sessionKey];
    const attempt =
      prior?.text === text &&
      prior.skillId === skillId &&
      prior.skillHash === skillHash &&
      prior.selection?.model === selection?.model &&
      prior.selection?.effort === selection?.effort &&
      prior.mode === mode &&
      prior.attachmentIds === attachmentIds
        ? prior
        : {
            text,
            skillId,
            skillHash,
            selection,
            mode,
            attachmentIds,
            messageId: crypto.randomUUID(),
          };
    sendAttempts.current[sessionKey] = attempt;
    sendingRef.current = true;
    setSending(true);
    setFeedbackNotice(previous =>
      previous?.key === sessionKey ? null : previous,
    );
    setErrors(previous => ({ ...previous, [sessionKey]: '' }));
    const acknowledge = () => {
      delete sendAttempts.current[sessionKey];
      onAcknowledge();
    };
    try {
      const api = desktopApi(hostId);
      const session = await (queued ? api.queueMessage : api.sendMessage)({
        sessionId,
        messageId: attempt.messageId,
        text,
        ...(skillId ? { skillId } : {}),
        ...(skillHash ? { skillHash } : {}),
        ...(selection
          ? { model: selection.model, effort: selection.effort }
          : {}),
        ...(mode === 'plan' ? { plan: true } : mode ? { mode } : {}),
        ...(attachments.length
          ? {
              attachments: supportsInlineAttachments(hostId)
                ? [...attachments]
                : attachments.map(withoutPlacement),
            }
          : {}),
        ...(codeComments.length ? { codeComments: [...codeComments] } : {}),
      });
      store.merge([session]);
      acknowledge();
    } catch (failure) {
      const detail = errorDetail(failure);
      if (isCostBudgetRefusal(detail)) {
        delete sendAttempts.current[sessionKey];
        setErrors(previous => ({ ...previous, [sessionKey]: detail }));
        return;
      }
      setErrors(previous => ({
        ...previous,
        [sessionKey]: `Could not confirm that the message was sent. ${detail}`,
      }));
      try {
        const history = await store.recover(hostId);
        const recovered = history.find(session => session.id === sessionId);
        if (
          recovered?.messages.some(
            message => message.id === attempt.messageId,
          ) ||
          recovered?.queue.some(item => item.id === attempt.messageId)
        )
          acknowledge();
      } catch (recoveryFailure) {
        setErrors(previous => ({
          ...previous,
          [sessionKey]: `${previous[sessionKey] ?? ''} Could not refresh the conversation. ${errorDetail(recoveryFailure)} You can retry the same message.`,
        }));
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };
  const canSteerSelected =
    !!selected?.runId &&
    selected.provider === 'Codex' &&
    selected.status === 'running' &&
    selected.messages.some(
      message =>
        message.runId === selected.runId && message.author === 'operator',
    ) &&
    (selected.parentId
      ? orchestration
      : !!selectedComputer?.capabilities.includes('operator-turn-steering') &&
        !selected.workflowRunId &&
        !selected.workflowStepId &&
        !selected.scheduledJobId &&
        selected.role !== 'worker') &&
    !selected.pendingApprovals.length &&
    !selected.queue.some(item => item.held) &&
    !pendingModeOf(selected) &&
    !modelSelections[selectedKey] &&
    !selectedSkills[selectedKey] &&
    !composerAttachments.items(selectedKey).length &&
    !fileReferences(selectedKey).items.length;
  const send = async (
    typed?: { text: string; skill: SelectedSkill },
    forceQueue = false,
  ) => {
    if (!selected || sendingRef.current || connection !== 'ready') return;
    if (
      !folderBusy &&
      selected.status !== 'running' &&
      (selectedProviderState?.status?.status !== 'ready' ||
        selectedProviderState.loading ||
        selectedProviderState.error)
    )
      return;
    const sessionKey = entityKey(selected);
    const draft = drafts[sessionKey] ?? '';
    const base = typed?.text ?? draft.trim();
    const leading = Math.max(0, draft.indexOf(base));
    const references = fileReferences(sessionKey);
    const { text, offset } = expandReferences(base, references.items, leading);
    if (!text || text.length > 32000) return;
    if (composerAttachments.pending(sessionKey)) return;
    const attachments = placeInText(
      composerAttachments.ready(sessionKey),
      leading,
      base.length,
    ).map(item =>
      item.offset == null ? item : { ...item, offset: offset(item.offset) },
    );
    const codeComments = readyCodeComments(
      sessionKey,
      leading,
      base.length,
    ).map(item =>
      item.offset == null ? item : { ...item, offset: offset(item.offset) },
    );
    const version = draftVersions.current[sessionKey] ?? 0;
    const skill = typed?.skill ?? selectedSkills[sessionKey] ?? null;
    const selection = modelSelections[sessionKey] ?? null;
    const mode = pendingModeOf(selected);
    const running =
      selected.status === 'running' || selected.status === 'stopping';
    setFeedbackNotice(null);
    if (
      !forceQueue &&
      canSteerSelected &&
      selected.runId &&
      !skill &&
      !selection &&
      !mode &&
      !attachments.length &&
      !codeComments.length
    ) {
      sendingRef.current = true;
      setSending(true);
      try {
        const result = await window.nesvo.steerChildSession(
          {
            sessionId: selected.id,
            expectedRunId: selected.runId,
            text,
            fallback: 'queue',
            actionId: crypto.randomUUID(),
          },
          selected.hostId,
        );
        const warning = result.status === 'delivery-unknown';
        setFeedbackNotice({
          key: sessionKey,
          warning,
          text:
            result.status === 'steered'
              ? 'Steered'
              : result.status === 'queued'
                ? result.reason
                : warning
                  ? 'Delivery unconfirmed'
                  : 'Feedback is waiting for a decision.',
        });
        if ((draftVersions.current[sessionKey] ?? 0) === version)
          setDrafts(previous => ({ ...previous, [sessionKey]: '' }));
      } catch (error) {
        setFeedbackNotice({
          key: sessionKey,
          warning: true,
          text: errorDetail(error),
        });
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
      return;
    }
    await deliver(
      selected,
      text,
      skill,
      () => {
        clearModelSelection(sessionKey, selection);
        clearModeSelection(sessionKey, mode);
        composerAttachments.clear(sessionKey, attachments);
        clearCodeComments(sessionKey, codeComments);
        if ((draftVersions.current[sessionKey] ?? 0) === version) {
          setDrafts(previous => ({ ...previous, [sessionKey]: '' }));
          setSelectedSkills(previous => ({ ...previous, [sessionKey]: null }));
          references.onChange([]);
        }
      },
      folderBusy || running,
      selection,
      mode,
      attachments,
      codeComments,
    );
  };
  const resend = async () => {
    if (!selected || sendingRef.current || connection !== 'ready' || folderBusy)
      return;
    const last = selected.messages.findLast(
      message => message.author === 'operator',
    );
    if (!last) return;
    const sessionKey = entityKey(selected);
    const selection = modelSelections[sessionKey] ?? null;
    const mode = pendingModeOf(selected);
    delete sendAttempts.current[sessionKey];
    await deliver(
      selected,
      last.body,
      null,
      () => {
        clearModelSelection(sessionKey, selection);
        clearModeSelection(sessionKey, mode);
      },
      false,
      selection,
      mode,
      last.attachments,
      last.codeComments,
    );
  };
  const changeQueued = async (
    target: Session,
    messageId: string,
    action: 'cancel' | 'start',
  ) => {
    const key = entityKey(target);
    const api = desktopApi(target.hostId);
    if (action === 'start' && sendingRef.current) return false;
    if (action === 'start') {
      sendingRef.current = true;
      setSending(true);
      setFeedbackNotice(previous => (previous?.key === key ? null : previous));
    }
    setErrors(previous => ({ ...previous, [key]: '' }));
    try {
      const input = { sessionId: target.id, messageId };
      store.merge([
        await (action === 'cancel'
          ? api.cancelQueued(input)
          : api.startQueued(
              store.computers
                .find(computer => computer.id === target.hostId)
                ?.capabilities.includes('queued-send-now')
                ? {
                    ...input,
                    actionId: crypto.randomUUID(),
                    expectedRunId:
                      target.status === 'running' ? target.runId : null,
                  }
                : input,
            )),
      ]);
      return true;
    } catch (failure) {
      setErrors(previous => ({
        ...previous,
        [key]: `${action === 'cancel' ? 'Could not remove the queued message.' : 'Could not send the queued message.'} ${errorDetail(failure)}`,
      }));
      return false;
    } finally {
      if (action === 'start') {
        sendingRef.current = false;
        setSending(false);
      }
    }
  };
  const editQueued = async (
    target: Session,
    messageId: string,
    text: string,
  ) => {
    const entry = target.queue.find(item => item.id === messageId);
    if (!(await changeQueued(target, messageId, 'cancel'))) return;
    const key = entityKey(target);
    changeDraft(key, text);
    if (entry?.attachments) composerAttachments.restore(key, entry.attachments);
    if (entry?.codeComments) restoreCodeComments(key, entry.codeComments);
    const model = entry?.model;
    if (model)
      setModelSelections(previous => ({
        ...previous,
        [key]: { model, effort: entry.effort ?? null },
      }));
    const mode = entry?.mode;
    if (mode)
      setModeSelections(previous => ({
        ...previous,
        [key]: mode === target.mode ? null : mode,
      }));
  };
  const stop = async (target: Session | undefined = selected) => {
    if (
      !target?.runId ||
      !store.hostReady(target.hostId) ||
      target.status !== 'running' ||
      stopping.current.has(hostKey(target.runId, target.hostId))
    )
      return '';
    const { id: sessionId, runId } = target;
    const key = entityKey(target);
    const runKey = hostKey(runId, target.hostId);
    stopping.current.add(runKey);
    setErrors(previous => ({ ...previous, [key]: '' }));
    try {
      store.merge([
        await desktopApi(target.hostId).stopRun({ sessionId, runId }),
      ]);
    } catch (failure) {
      const message = `Could not stop the run. ${errorDetail(failure)}`;
      setErrors(previous => ({ ...previous, [key]: message }));
      try {
        await store.recover(target.hostId);
      } catch (recoveryFailure) {
        setErrors(previous => ({
          ...previous,
          [key]: `${previous[key] ?? ''} Could not refresh the conversation. ${errorDetail(recoveryFailure)}`,
        }));
      }
      return message;
    } finally {
      stopping.current.delete(runKey);
    }
    return '';
  };
  return {
    deliver,
    canSteerSelected,
    send,
    resend,
    changeQueued,
    editQueued,
    stop,
  };
}
