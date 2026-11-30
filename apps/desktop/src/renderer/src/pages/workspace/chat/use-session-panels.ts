import {
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import type {
  DesktopReview as Review,
  DesktopSession as Session,
} from '@nesvo/contracts';
import type { AutomationValues } from '@/features/edit-automation';
import { entityKey } from '@/shared/lib/host-key';
import type { FileTarget } from '@/widgets/conversation/message-link-target';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type UseSessionPanelStateInput = {
  panel:
    | 'diff'
    | 'files'
    | 'skills'
    | 'pull-request'
    | 'changes'
    | 'terminal'
    | 'details'
    | 'context'
    | 'child-work'
    | null;
};

export function useSessionPanelState({ panel }: UseSessionPanelStateInput) {
  const [fileLink, setFileLink] = useState<
    (FileTarget & { sessionKey: string; request: string }) | null
  >(null);
  const [messageTarget, setMessageTarget] = useState<{ id: string } | null>(
    null,
  );
  const [childWork, setChildWork] = useState<{
    hostId: string;
    coordinatorId: string;
    childId: string;
    runId: string | null;
  } | null>(null);
  const cardTrigger = useRef<HTMLElement | null>(null);
  const diffTrigger = useRef<HTMLElement | null>(null);
  const rememberDiffTrigger = (trigger: HTMLElement | null) => {
    diffTrigger.current = trigger;
  };
  const [resultsOpen, setResultsOpen] = useState(false);
  const resultsTrigger = useRef<HTMLButtonElement>(null);
  const contextTrigger = useRef<HTMLButtonElement>(null);
  const cardOpen = panel === 'details';
  const [repositoryReviewKey, setRepositoryReviewKey] = useState<string | null>(
    null,
  );
  return {
    fileLink,
    setFileLink,
    messageTarget,
    setMessageTarget,
    childWork,
    setChildWork,
    cardTrigger,
    diffTrigger,
    resultsOpen,
    setResultsOpen,
    resultsTrigger,
    contextTrigger,
    cardOpen,
    repositoryReviewKey,
    setRepositoryReviewKey,
    rememberDiffTrigger,
  };
}

type UseSessionPanelsInput = {
  cardOpen: boolean;
  cardTrigger: RefObject<HTMLElement | null>;
  diffTrigger: RefObject<HTMLElement | null>;
  setDiffTarget: Dispatch<
    SetStateAction<{
      reviewId: string;
      path?: string;
    } | null>
  >;
  setPanel: Dispatch<
    SetStateAction<
      | 'diff'
      | 'files'
      | 'skills'
      | 'pull-request'
      | 'changes'
      | 'terminal'
      | 'details'
      | 'context'
      | 'child-work'
      | null
    >
  >;
  setFileLink: Dispatch<
    SetStateAction<
      (FileTarget & { sessionKey: string; request: string }) | null
    >
  >;
  diffReview: Review | undefined;
  store: WorkspaceStore;
  selected: Session | undefined;
  selectedHostId: string;
  panel:
    | 'diff'
    | 'files'
    | 'skills'
    | 'pull-request'
    | 'changes'
    | 'terminal'
    | 'details'
    | 'context'
    | 'child-work'
    | null;
  selectedRun: WorkspaceStore['workflowRuns'][number] | undefined;
  setWorkflowErrors: Dispatch<SetStateAction<Record<string, string>>>;
};

export function useSessionPanels({
  cardOpen,
  cardTrigger,
  diffTrigger,
  setDiffTarget,
  setPanel,
  setFileLink,
  diffReview,
  store,
  selected,
  selectedHostId,
  panel,
  selectedRun,
  setWorkflowErrors,
}: UseSessionPanelsInput) {
  const panelTrigger = () =>
    cardOpen
      ? cardTrigger.current
      : document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  const openDiff = (reviewId: string, path?: string) => {
    diffTrigger.current = panelTrigger();
    setDiffTarget({ reviewId, path });
    setPanel('diff');
  };
  const openFiles = () => {
    setFileLink(null);
    diffTrigger.current = panelTrigger();
    if (!diffReview) {
      const latest = store.reviews
        .filter(
          review =>
            review.sessionId === selected?.id &&
            review.hostId === selectedHostId,
        )
        .sort((a, b) => b.version - a.version)[0];
      setDiffTarget(latest ? { reviewId: latest.id } : null);
    }
    setPanel('files');
  };
  const openChanges = () => {
    diffTrigger.current = panelTrigger();
    setPanel(panel === 'changes' ? null : 'changes');
  };
  const closeCard = () => {
    setPanel(current => (current === 'details' ? null : current));
    const trigger = cardTrigger.current;
    requestAnimationFrame(() => {
      const target = trigger?.isConnected
        ? trigger
        : document.querySelector<HTMLElement>('[data-session-card-trigger]');
      target?.focus();
    });
  };
  const openCard = (trigger: HTMLElement | null) => {
    cardTrigger.current = trigger;
    if (selectedRun)
      setWorkflowErrors(previous => ({
        ...previous,
        [entityKey(selectedRun)]: '',
      }));
    setPanel('details');
  };
  const toggleCard = (trigger: HTMLElement) => {
    if (cardOpen) {
      closeCard();
      return;
    }
    openCard(trigger);
  };
  const closeDiff = () => {
    setPanel(null);
    setDiffTarget(null);
    const trigger = diffTrigger.current;
    const restoresSkillsOpener = panel === 'skills';
    requestAnimationFrame(() => {
      if (trigger?.isConnected) trigger.focus();
      else if (restoresSkillsOpener)
        document.querySelector<HTMLElement>('[data-skills-trigger]')?.focus();
    });
  };
  const openSkills = () => {
    diffTrigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setPanel('skills');
  };
  return {
    panelTrigger,
    openDiff,
    openFiles,
    openChanges,
    closeCard,
    openCard,
    toggleCard,
    closeDiff,
    openSkills,
  };
}

type UseVisibleSessionPanelInput = {
  browsing: boolean;
  diffTarget: {
    reviewId: string;
    path?: string;
  } | null;
  store: WorkspaceStore;
  selected: Session | undefined;
  selectedHostId: string;
  editor: {
    initial: AutomationValues;
    jobKey: string;
    navigation: number;
  } | null;
  automation: string;
  panel:
    | 'diff'
    | 'files'
    | 'skills'
    | 'pull-request'
    | 'changes'
    | 'terminal'
    | 'details'
    | 'context'
    | 'child-work'
    | null;
  creating: boolean;
  selectedRun: WorkspaceStore['workflowRuns'][number] | undefined;
};

export function useVisibleSessionPanel({
  browsing,
  diffTarget,
  store,
  selected,
  selectedHostId,
  editor,
  automation,
  panel,
  creating,
  selectedRun,
}: UseVisibleSessionPanelInput) {
  const diffReview =
    !browsing && diffTarget
      ? store.reviews.find(
          review =>
            review.id === diffTarget.reviewId &&
            review.sessionId === selected?.id &&
            review.hostId === selectedHostId,
        )
      : undefined;
  const visiblePanel =
    !!editor?.jobKey ||
    (automation && automation !== 'list') ||
    (panel === 'diff' && !diffReview ? null : panel);
  const cardSession = !browsing && !creating && selected ? selected : null;
  const cardRun = cardSession ? selectedRun : undefined;
  return { diffReview, visiblePanel, cardSession, cardRun };
}
