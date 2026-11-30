import type { FeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import type { DesktopSession as Session } from '@nesvo/contracts';
import {
  BookOpen,
  Gauge,
  GitCompareArrows,
  PanelRight,
  SquareTerminal,
} from 'lucide-react';
import type { RowAction } from '@/widgets/session-sidebar/row-actions-menu';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import type { WorkflowRunSnapshot } from '@/pages/workspace/model/types';

type CreateHeaderMenuInput = {
  isFeatureVisible: FeatureVisibility;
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
  closeDiff: () => void;
  diffTrigger: RefObject<HTMLElement | null>;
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
  compactSessionHeader: boolean;
  cardRun: WorkflowRunSnapshot | undefined;
  headerActionsTrigger: RefObject<HTMLButtonElement | null>;
  toggleCard: (trigger: HTMLElement) => void;
  openSkills: () => void;
  supportsSessionChanges: (hostId: string) => boolean;
  selectedHostId: string;
  openChanges: () => void;
  selected: Session | undefined;
  headerActions: RowAction[];
};

export function createHeaderMenu({
  isFeatureVisible,
  panel,
  closeDiff,
  diffTrigger,
  setPanel,
  compactSessionHeader,
  cardRun,
  headerActionsTrigger,
  toggleCard,
  openSkills,
  supportsSessionChanges,
  selectedHostId,
  openChanges,
  selected,
  headerActions,
}: CreateHeaderMenuInput) {
  const toggleHeaderPanel = (
    kind: 'terminal' | 'context',
    trigger: HTMLElement | null,
  ) => {
    if (panel === kind) {
      closeDiff();
      return;
    }
    diffTrigger.current = trigger;
    setPanel(kind);
  };
  const headerMenuActions: RowAction[] = compactSessionHeader
    ? [
        ...(!cardRun
          ? [
              {
                label: 'Session details',
                icon: <Gauge />,
                onSelect: () => {
                  const trigger = headerActionsTrigger.current;
                  if (trigger) toggleCard(trigger);
                },
              },
            ]
          : []),
        {
          label: 'Open skills',
          icon: <BookOpen />,
          onSelect: () => {
            openSkills();
            diffTrigger.current = headerActionsTrigger.current;
          },
        },
        ...(supportsSessionChanges(selectedHostId)
          ? [
              {
                label: 'Open changes',
                icon: <GitCompareArrows />,
                onSelect: () => {
                  openChanges();
                  diffTrigger.current = headerActionsTrigger.current;
                },
              },
            ]
          : []),
        ...(selected?.provider === 'Claude Code' &&
        isFeatureVisible('session-terminal')
          ? [
              {
                label: 'Open Claude terminal',
                icon: <SquareTerminal />,
                onSelect: () =>
                  toggleHeaderPanel('terminal', headerActionsTrigger.current),
              },
            ]
          : []),
        {
          label: 'Open context',
          icon: <PanelRight />,
          onSelect: () =>
            toggleHeaderPanel('context', headerActionsTrigger.current),
        },
        ...(headerActions.length ? ['separator' as const] : []),
        ...headerActions,
      ]
    : headerActions;
  return { toggleHeaderPanel, headerMenuActions };
}
