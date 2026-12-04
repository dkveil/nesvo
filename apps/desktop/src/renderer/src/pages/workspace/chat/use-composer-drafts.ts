import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { ModeChoice } from '@/features/session-mode/mode-choices';
import type { ThreadSetup } from '@/features/new-thread';
import type { SelectedSkill } from '@/features/select-skill';
import type { ModelSelection } from '@/widgets/conversation';
import { desktopApi } from '../model/use-sessions';
import { readDrafts, writeDrafts } from './draft-store';
import {
  useFileReferences,
  type FileReference,
} from '@/features/file-mentions/references';
import {
  useComposerAttachments,
  type ComposerAttachments,
} from '@/features/attach-files/use-composer-attachments';

export function useDraftState() {
  const [drafts, setDrafts] = useState<Record<string, string>>(readDrafts);
  useEffect(() => writeDrafts(drafts), [drafts]);
  const [selectedSkills, setSelectedSkills] = useState<
    Record<string, SelectedSkill | null>
  >({});
  const [modelSelections, setModelSelections] = useState<
    Record<string, ModelSelection | null>
  >({});
  const clearModelSelection = (key: string, sent: ModelSelection | null) =>
    setModelSelections(previous =>
      sent && previous[key] === sent ? { ...previous, [key]: null } : previous,
    );
  const [modeSelections, setModeSelections] = useState<
    Record<string, ModeChoice | null>
  >({});
  const clearModeSelection = (key: string, sent: ModeChoice | null) =>
    setModeSelections(previous =>
      sent && previous[key] === sent ? { ...previous, [key]: null } : previous,
    );
  return {
    drafts,
    setDrafts,
    selectedSkills,
    setSelectedSkills,
    modelSelections,
    setModelSelections,
    clearModelSelection,
    modeSelections,
    setModeSelections,
    clearModeSelection,
  };
}

type UseComposerDraftsInput = {
  threadSetup: ThreadSetup;
  setDrafts: Dispatch<SetStateAction<Record<string, string>>>;
  setSelectedSkills: Dispatch<
    SetStateAction<Record<string, SelectedSkill | null>>
  >;
};

export function useComposerDrafts({
  threadSetup,
  setDrafts,
  setSelectedSkills,
}: UseComposerDraftsInput) {
  const draftVersions = useRef<Record<string, number>>({});
  const composerAttachments = useComposerAttachments();
  const newThreadDraftKey = 'new-thread';
  const newThreadAttachmentKey = `new:${threadSetup.hostId}`;
  const newThreadReferenceKey = `${newThreadAttachmentKey}:${threadSetup.directory.trim()}`;
  const fileReferences = useFileReferences();
  const referenceDraft = (key: string) => {
    const draft = fileReferences(key);
    return {
      ...draft,
      onChange: (items: FileReference[]) => {
        draftVersions.current[key] = (draftVersions.current[key] ?? 0) + 1;
        draft.onChange(items);
      },
    };
  };
  const attachmentDraft = (
    key: string,
    hostId: string,
  ): ComposerAttachments => {
    const api = desktopApi(hostId);
    return {
      items: composerAttachments.items(key),
      notice: composerAttachments.notice(key),
      api,
      onAdd: (files, offset, support) =>
        composerAttachments.add(key, api, support, files, offset),
      onPlace: placement => composerAttachments.place(key, placement),
      onRemove: id => composerAttachments.remove(key, id),
      onNotice: notice => composerAttachments.notify(key, notice),
    };
  };
  const changeDraft = (id: string, value: string) => {
    draftVersions.current[id] = (draftVersions.current[id] ?? 0) + 1;
    setDrafts(previous => ({ ...previous, [id]: value }));
  };
  const changeSkill = (id: string, skill: SelectedSkill | null) => {
    draftVersions.current[id] = (draftVersions.current[id] ?? 0) + 1;
    setSelectedSkills(previous => ({ ...previous, [id]: skill }));
  };
  return {
    draftVersions,
    composerAttachments,
    newThreadDraftKey,
    newThreadAttachmentKey,
    newThreadReferenceKey,
    fileReferences,
    referenceDraft,
    attachmentDraft,
    changeDraft,
    changeSkill,
  };
}
