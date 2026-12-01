import type { Meta, StoryObj } from '@storybook/react-vite';
import { RelativeTime } from '@/shared/ui/relative-time';
import {
  desktopSessionSchema,
  providerSchema,
  sessionModeSchema,
  type SubsessionEntry,
} from '@nesvo/contracts';
import { ChecksIcon, PullRequestStateIcon } from '@/entities/pull-request';
import { DecisionRow } from '@/entities/review/decision-row';
import { ModeIcon, ProviderGlyph, type Session } from '@/entities/session';
import { SubsessionRow } from '@/entities/session/subsession-row';
import { StepStateIcon } from '@/entities/workflow/step-state-icon';
import { Button } from '@/shared/ui/button';
import { FileTypeIcon } from '@/shared/ui/file-type-icon';
import {
  DiffStat,
  FileGlyph,
  StatusLetter,
  type FileChangeStatus,
} from '@/entities/file-change';
import { StatusIcon, type StatusKind } from '@/entities/status';
import { ProjectChip } from '@/shared/ui/project-chip';
import {
  CatalogSection,
  Specimen,
  SpecimenRow,
  StateCaption,
} from './specimen';

const STATUSES: StatusKind[] = [
  'success',
  'error',
  'warning',
  'info',
  'pending',
  'running',
  'idle',
];

const FILE_STATUSES: FileChangeStatus[] = [
  'added',
  'modified',
  'removed',
  'renamed',
  'copied',
  'unchanged',
  'changed',
];

const FILE_NAMES = [
  'app.tsx',
  'package.json',
  'readme.md',
  'styles.css',
  'config.yaml',
  'logo.svg',
  'notes',
];

const SAMPLE_TIME = '2026-01-02T03:04:05.000Z';
const SAMPLE_NOW = Date.parse(SAMPLE_TIME) + 60_000;
const WORKFLOW_STATES = [
  'pending',
  'running',
  'awaiting-human',
  'passed',
  'failed',
  'blocked',
  'done',
  'error',
  'skipped',
  'interrupted',
  'uncertain',
  'unreached',
] as const;
const FILE_CATEGORIES = [
  'image.png',
  'notes.pdf',
  'report.xlsx',
  'settings.json',
  'archive.zip',
  'audio.mp3',
  'video.mp4',
  'deploy.sh',
  'tools.py',
  'app.tsx',
  'layout.css',
  'workflow.yaml',
  'README',
];

const fixture = (
  status: Session['status'],
  title: string,
): SubsessionEntry<Session> => {
  const active = status === 'running' || status === 'stopping';
  const session = desktopSessionSchema.parse({
    id: '00000000-0000-4000-8000-000000000001',
    hostId: 'local',
    provider: 'Codex',
    providerSessionId: null,
    providerInitialized: false,
    title,
    model: 'gpt-5.4',
    actualModel: null,
    role: 'worker',
    directory: 'C:/Projects/sample-app/worker',
    status,
    error: status === 'failed' ? 'Sample check failed' : null,
    activity: null,
    runId: null,
    revision: 1,
    createdAt: SAMPLE_TIME,
    updatedAt: new Date(SAMPLE_NOW - 30_000).toISOString(),
    messages: [],
    messageCount: 0,
    usageTotals: {
      turns: 0,
      reportedTurns: 0,
      inputTokens: 0,
      outputTokens: 0,
      last: null,
      costUsd: null,
      costTurns: 0,
    },
  });
  return {
    session,
    active,
    startedAt: session.createdAt,
    finishedAt: active ? null : session.updatedAt,
  };
};

function SessionSpecimens() {
  const running = fixture('running', 'Running sample worker');
  const complete = fixture('completed', 'Completed sample worker');
  return (
    <Specimen
      title="SubsessionRow and DecisionRow"
      source="entities/session · entities/review"
    >
      <SubsessionRow
        entry={running}
        now={SAMPLE_NOW}
        parentDirectory="C:/Projects/sample-app"
        onOpen={() => undefined}
        onStop={() => undefined}
      />
      <SubsessionRow
        entry={complete}
        now={SAMPLE_NOW}
        compact
        onOpen={() => undefined}
      />
      <SubsessionRow
        entry={fixture('stopping', 'Stopping sample worker')}
        now={SAMPLE_NOW}
        stopping
        stopDisabled
        onOpen={() => undefined}
        onStop={() => undefined}
      />
      <SubsessionRow
        entry={fixture('failed', 'Sample validation failed')}
        now={SAMPLE_NOW}
        onOpen={() => undefined}
      />
      {(['heading', 'summary'] as const).map(alignActions => (
        <DecisionRow
          key={alignActions}
          centerActions={alignActions === 'summary'}
          heading="Approve a sample change"
          details="The worker wants to update the review fixture."
        >
          <Button variant="secondary">Approve</Button>
          <Button variant="ghost">Decline</Button>
        </DecisionRow>
      ))}
    </Specimen>
  );
}

function DomainSection() {
  return (
    <CatalogSection
      id="domain"
      title="Domain glyphs"
      description="Provider, pull request, workflow, file and session components."
    >
      <Specimen title="StatusIcon" source="entities/status">
        <SpecimenRow label="status" className="gap-4">
          {STATUSES.map(status => (
            <StateCaption key={status} label={status}>
              <StatusIcon status={status} className="size-3.5" />
            </StateCaption>
          ))}
        </SpecimenRow>
      </Specimen>
      <Specimen title="ProviderGlyph and ModeIcon" source="entities/session">
        <SpecimenRow label="Provider">
          {providerSchema.options.map(provider => (
            <StateCaption key={provider} label={provider}>
              <ProviderGlyph provider={provider} />
            </StateCaption>
          ))}
        </SpecimenRow>
        <SpecimenRow label="Mode">
          {sessionModeSchema.options.map(mode => (
            <StateCaption key={mode} label={mode}>
              <ModeIcon mode={mode} className="size-3.5" />
            </StateCaption>
          ))}
        </SpecimenRow>
      </Specimen>
      <Specimen
        title="PullRequestStateIcon, ChecksIcon and RelativeTime"
        source="entities/pull-request"
      >
        <SpecimenRow label="Pull request">
          {(['open', 'draft', 'merged', 'closed'] as const).map(state => (
            <StateCaption key={state} label={state}>
              <PullRequestStateIcon state={state} />
            </StateCaption>
          ))}
        </SpecimenRow>
        <SpecimenRow label="Checks">
          {(['none', 'pending', 'passing', 'failing'] as const).map(checks => (
            <StateCaption key={checks} label={checks}>
              <span className="inline-flex h-4 items-center">
                <ChecksIcon checks={checks} />
              </span>
            </StateCaption>
          ))}
        </SpecimenRow>
        <SpecimenRow label="Time">
          <RelativeTime at={SAMPLE_TIME} now={SAMPLE_NOW} />
          <RelativeTime at={SAMPLE_TIME} now={SAMPLE_NOW} prefix="updated" />
        </SpecimenRow>
      </Specimen>
      <Specimen title="StepStateIcon" source="entities/workflow">
        {WORKFLOW_STATES.map(state => (
          <span
            key={state}
            className="mr-3 inline-flex items-center gap-1.5 text-xs"
          >
            <StepStateIcon state={state} />
            {state}
          </span>
        ))}
      </Specimen>
      <SessionSpecimens />
      <Specimen title="FileTypeIcon" source="shared/ui/file-type-icon.tsx">
        <SpecimenRow label="File type">
          {FILE_CATEGORIES.map(name => (
            <span
              key={name}
              className="inline-flex items-center gap-1.5 text-xs"
            >
              <FileTypeIcon name={name} className="size-3.5" />
              {name}
            </span>
          ))}
        </SpecimenRow>
      </Specimen>
      <Specimen
        title="DiffStat, StatusLetter, FileGlyph, ProjectChip"
        source="entities/file-change · shared/ui/project-chip"
      >
        <SpecimenRow label="diff stat">
          <DiffStat additions={128} deletions={14} />
        </SpecimenRow>
        <SpecimenRow label="status letter" className="gap-3">
          {FILE_STATUSES.map(status => (
            <StateCaption key={status} label={status}>
              <StatusLetter status={status} />
            </StateCaption>
          ))}
        </SpecimenRow>
        <SpecimenRow label="file glyph" className="gap-3">
          {FILE_NAMES.map(name => (
            <span
              key={name}
              className="inline-flex items-center gap-1.5 text-xs"
            >
              <FileGlyph name={name} />
              {name}
            </span>
          ))}
        </SpecimenRow>
        <SpecimenRow label="project chip" className="gap-3">
          {['sample-app', 'sample-api', 'sample-docs', 'sample-site'].map(
            name => (
              <span
                key={name}
                className="inline-flex items-center gap-1.5 text-xs"
              >
                <ProjectChip label={name} />
                {name}
              </span>
            ),
          )}
        </SpecimenRow>
      </Specimen>
    </CatalogSection>
  );
}

const meta = {
  title: 'Catalog/Domain',
  component: DomainSection,
} satisfies Meta<typeof DomainSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
