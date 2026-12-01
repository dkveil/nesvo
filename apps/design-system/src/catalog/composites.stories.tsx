import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import {
  Archive,
  Inbox,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { SkillReference } from '@nesvo/contracts';
import {
  ComputerGlyph,
  ComputerStatus,
} from '@/entities/computer/computer-status';
import { ChangedFileRow, StatusLetter } from '@/entities/file-change';
import {
  CorrectionForm,
  DecisionActions,
} from '@/entities/review/decision-actions';
import { DecisionCard } from '@/entities/review/decision-card';
import { ProviderGlyph } from '@/entities/session';
import { SkillChip } from '@/entities/skill/skill-chip';
import { Badge } from '@/shared/ui/badge';
import { BrandWordmark } from '@/shared/ui/brand-wordmark';
import { Button } from '@/shared/ui/button';
import { IconButton } from '@/shared/ui/icon-button';
import { Indicator } from '@/shared/ui/indicator';
import { ListGroup } from '@/shared/ui/list-group';
import { ListRow } from '@/shared/ui/list-row';
import { CopyButton } from '@/shared/ui/copy-button';
import {
  MessageActions,
  MessageBubble,
  MessageFrame,
} from '@/shared/ui/message-bubble';
import { MeterRow, MeterRows } from '@/shared/ui/meter-row';
import {
  ActionContextMenu,
  OverflowMenu,
  type MenuAction,
} from '@/shared/ui/overflow-menu';
import { Progress } from '@/shared/ui/progress';
import { StatusDot } from '@/shared/ui/status-dot';
import { TopBar } from '@/shared/ui/top-bar';
import {
  CatalogSection,
  Specimen,
  SpecimenRow,
  StateCaption,
} from './specimen';

const SAMPLE_ACTIONS: MenuAction[] = [
  { label: 'Rename', icon: <Pencil />, onSelect: () => undefined },
  { label: 'Archive', icon: <Archive />, onSelect: () => undefined },
  'separator',
  {
    label: 'Delete',
    icon: <Trash2 />,
    onSelect: () => undefined,
    destructive: true,
  },
];

const SAMPLE_SKILL: SkillReference = {
  id: 'sample-review',
  name: 'review-checklist',
  path: '.claude/skills/review-checklist/SKILL.md',
  source: 'project',
  delivery: 'instructions',
};

const LONG_PROMPT = Array.from(
  { length: 14 },
  (_, index) => `Line ${index + 1} of a long sample prompt.`,
).join('\n');

function ShellSpecimens() {
  return (
    <Specimen
      title="TopBar, Indicator and OverflowMenu"
      source="top-bar.tsx · indicator.tsx · overflow-menu.tsx"
    >
      <div className="overflow-hidden rounded-control border bg-sidebar">
        <TopBar drag={false} className="justify-between">
          <BrandWordmark />
          <IconButton label="Toggle sidebar" tone="sidebar">
            <PanelLeft />
          </IconButton>
        </TopBar>
      </div>
      <div className="overflow-hidden rounded-control border">
        <TopBar drag={false} controlsInset>
          <span className="text-ui">Title bar insets · controlsInset</span>
        </TopBar>
      </div>
      <div className="overflow-hidden rounded-control border">
        <TopBar drag={false} besideSidebar>
          <span className="text-ui">Workspace header · besideSidebar</span>
        </TopBar>
      </div>
      <div className="flex w-12 overflow-hidden rounded-control border bg-sidebar">
        <TopBar drag={false} centered>
          <IconButton label="Toggle sidebar (rail)" tone="sidebar">
            <PanelLeft />
          </IconButton>
        </TopBar>
      </div>
      <SpecimenRow label="Indicator">
        <Indicator indicator={<Badge count={3} />}>
          <IconButton label="Inbox with a count">
            <Inbox />
          </IconButton>
        </Indicator>
        <Indicator
          bottom
          indicator={
            <StatusDot tone="warning" ringClassName="border-background" />
          }
        >
          <ProviderGlyph provider="Codex" className="size-5" />
        </Indicator>
      </SpecimenRow>
      <SpecimenRow label="OverflowMenu">
        <OverflowMenu label="Sample row actions" actions={SAMPLE_ACTIONS} />
        <OverflowMenu
          label="Sample header actions"
          actions={SAMPLE_ACTIONS}
          trigger={
            <IconButton label="Sample header actions" size={24}>
              <MoreHorizontal />
            </IconButton>
          }
        />
        <ActionContextMenu actions={SAMPLE_ACTIONS}>
          <Button variant="outline" aria-haspopup="menu">
            Right-click for the same actions
          </Button>
        </ActionContextMenu>
      </SpecimenRow>
    </Specimen>
  );
}

function MeterAndBubbleSpecimens() {
  return (
    <Specimen
      title="MeterRows, MeterRow and MessageBubble"
      source="meter-row.tsx · message-bubble.tsx"
    >
      <MeterRows aria-label="Sample meters" className="max-w-sm py-2">
        <MeterRow
          tabIndex={0}
          label="Context"
          meter={<Progress role="meter" label="Sample context" value={42} />}
          value="84k / 200k"
        />
        <MeterRow
          icon={<ProviderGlyph provider="Claude Code" />}
          label="Claude Code weekly"
          meter={
            <Progress
              role="meter"
              label="Sample weekly limit"
              value={18}
              tone="error"
            />
          }
          value="18%"
        />
      </MeterRows>
      <div className="flex flex-col items-end gap-2">
        <MessageBubble>A short operator message.</MessageBubble>
        <MessageBubble queued>
          A queued follow-up waiting for the turn.
        </MessageBubble>
        <MessageBubble clamp>
          <p className="whitespace-pre-line">{LONG_PROMPT}</p>
        </MessageBubble>
      </div>
      <MessageFrame operator aria-label="You">
        <MessageBubble>An operator message in its frame.</MessageBubble>
      </MessageFrame>
      <MessageFrame deferred aria-label="Agent">
        <p className="text-ui">
          An agent reply. Hover it to reveal its actions.
        </p>
        <MessageActions>
          <CopyButton text="An agent reply." label="Copy message" />
        </MessageActions>
      </MessageFrame>
    </Specimen>
  );
}

function DomainCompositeSpecimens() {
  const [selected, setSelected] = useState('src/app.tsx');
  const [feedback, setFeedback] = useState('');
  return (
    <>
      <Specimen
        title="ComputerGlyph, ComputerStatus, ChangedFileRow and SkillChip"
        source="entities/computer · entities/file-change · entities/skill"
      >
        <SpecimenRow label="ComputerGlyph">
          <ComputerGlyph />
          <ComputerGlyph remote />
        </SpecimenRow>
        <SpecimenRow label="ComputerStatus">
          <ComputerStatus status="connected" />
          <ComputerStatus status="connecting" />
          <ComputerStatus status="syncing" />
          <ComputerStatus status="disconnected" />
          <ComputerStatus status="incompatible" />
          <ComputerStatus status="error" />
          <ComputerStatus status="connected" hideConnected />
        </SpecimenRow>
        <ListGroup aria-label="Sample changed files" className="max-w-md">
          <ChangedFileRow
            path="src/app.tsx"
            additions={12}
            deletions={3}
            leading={<StatusLetter status="modified" />}
            expanded
            selected={selected === 'src/app.tsx'}
            onClick={() => setSelected('src/app.tsx')}
          />
          <ChangedFileRow
            path="docs/notes.md"
            additions={4}
            deletions={0}
            leading={<StatusLetter status="added" />}
            expanded={false}
            selected={selected === 'docs/notes.md'}
            onClick={() => setSelected('docs/notes.md')}
          />
          <ChangedFileRow path="assets/logo.png" />
        </ListGroup>
        <SpecimenRow label="SkillChip">
          <SkillChip skill={SAMPLE_SKILL} onRemove={() => undefined} />
          <SkillChip skill={{ ...SAMPLE_SKILL, delivery: 'native' }} sent />
          <SkillChip sent />
        </SpecimenRow>
      </Specimen>
      <Specimen
        title="DecisionCard, DecisionActions and CorrectionForm"
        source="entities/review"
      >
        <ListGroup aria-label="Sample decisions">
          <DecisionCard
            kind="operation"
            typeLabel="Operation approval"
            title="Sample refactor session"
            onOpen={() => undefined}
            location="Local"
            summary="Run bun run check in the sample folder"
          >
            <DecisionActions inline>
              <Button size="xs" variant="secondary">
                Allow once
              </Button>
              <Button size="xs" variant="ghost">
                Deny
              </Button>
            </DecisionActions>
          </DecisionCard>
          <DecisionCard
            kind="worker"
            typeLabel="Worker approval"
            title="Write tests for the parser"
            summary="Read-only worker in packages/parser"
          >
            <DecisionActions inline>
              <Button size="xs" variant="secondary">
                Start worker
              </Button>
              <Button size="xs" variant="ghost">
                Decline
              </Button>
            </DecisionActions>
          </DecisionCard>
          <DecisionCard
            kind="result"
            typeLabel="Saved result"
            title="Sample refactor session"
            why="Changed 3 files"
            summary="Moved the parser into its own module."
            details={<p className="helper-text">Full sample summary.</p>}
          >
            <DecisionActions
              inline
              form={
                <CorrectionForm
                  id="catalog-correction"
                  value={feedback}
                  onChange={setFeedback}
                  onSubmit={() => setFeedback('')}
                  help="Starts a correction in this session."
                />
              }
            >
              <Button size="xs" variant="secondary">
                Accept result
              </Button>
              <Button size="xs" variant="ghost" aria-expanded>
                Request changes
              </Button>
            </DecisionActions>
          </DecisionCard>
        </ListGroup>
        <StateCaption label="DecisionActions · block">
          <DecisionActions
            status={<p className="helper-text">Saving decision…</p>}
          >
            <Button size="sm">Accept result</Button>
            <Button size="sm" variant="ghost">
              Request changes
            </Button>
          </DecisionActions>
        </StateCaption>
        <ListRow title="Unrelated row for alignment" density="compact" />
      </Specimen>
    </>
  );
}

function CompositesSection() {
  return (
    <CatalogSection
      id="composites"
      title="Composites"
      description="Shared compositions that replaced duplicated area code. Data and callbacks come from props."
    >
      <ShellSpecimens />
      <MeterAndBubbleSpecimens />
      <DomainCompositeSpecimens />
    </CatalogSection>
  );
}

const meta = {
  title: 'Catalog/Composites',
  component: CompositesSection,
} satisfies Meta<typeof CompositesSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
