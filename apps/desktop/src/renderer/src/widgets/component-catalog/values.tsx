import { useState } from 'react';
import { ChecksIcon, PullRequestStateIcon } from '@/entities/pull-request';
import { ModeIcon, ProviderGlyph } from '@/entities/session';
import { StatusLetter } from '@/entities/file-change';
import { StatusIcon } from '@/entities/status';
import { StepStateIcon } from '@/entities/workflow/step-state-icon';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { PanelResizer } from '@/shared/ui/panel-resizer';
import { SelectField } from '@/shared/ui/select-field';
import { SidePanel, SidePanelHeader } from '@/shared/ui/side-panel';
import { StatusDot } from '@/shared/ui/status-dot';
import { StatusMessage } from '@/shared/ui/status-message';
import {
  CatalogSection,
  Specimen,
  SpecimenRow,
  StateCaption,
} from './specimen';

const SAMPLE_OPTIONS = [
  { value: 'main', label: 'main' },
  { value: 'review', label: 'review' },
];

const PANEL_SAMPLE_MIN_PX = 160;
const PANEL_SAMPLE_MAX_PX = 320;

function PanelResizerSpecimen() {
  const [width, setWidth] = useState(240);
  return (
    <div
      className="relative h-20 rounded-surface border bg-background"
      style={{ width }}
    >
      <PanelResizer
        label="Resize sample drawer"
        width={width}
        min={PANEL_SAMPLE_MIN_PX}
        max={PANEL_SAMPLE_MAX_PX}
        onResize={next =>
          setWidth(
            Math.min(PANEL_SAMPLE_MAX_PX, Math.max(PANEL_SAMPLE_MIN_PX, next)),
          )
        }
        onReset={() => setWidth(240)}
        onDraggingChange={() => undefined}
        className="block"
      />
      <p className="p-3 text-2xs text-muted-foreground">{width}px</p>
    </div>
  );
}

function SidePanelKinds() {
  const [shown, setShown] = useState(false);
  return (
    <Specimen title="SidePanel kinds" source="shared/ui/side-panel.tsx · kind">
      <Button
        variant="outline"
        size="sm"
        aria-expanded={shown}
        onClick={() => setShown(value => !value)}
      >
        {shown ? 'Hide panel kinds' : 'Show panel kinds'}
      </Button>
      {shown && (
        <div className="grid gap-3 overflow-x-auto">
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="files-tree" resizeLabel="Resize files-tree sample">
              <SidePanelHeader
                title="files-tree"
                closeLabel="Close files-tree sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel
              kind="files-editor"
              resizeLabel="Resize files-editor sample"
            >
              <SidePanelHeader
                title="files-editor"
                closeLabel="Close files-editor sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="child-work" resizeLabel="Resize child-work sample">
              <SidePanelHeader
                title="child-work"
                closeLabel="Close child-work sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="diff" resizeLabel="Resize diff sample">
              <SidePanelHeader
                title="diff"
                closeLabel="Close diff sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="changes" resizeLabel="Resize changes sample">
              <SidePanelHeader
                title="changes"
                closeLabel="Close changes sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="skills" resizeLabel="Resize skills sample">
              <SidePanelHeader
                title="skills"
                closeLabel="Close skills sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel
              kind="pull-request"
              resizeLabel="Resize pull-request sample"
            >
              <SidePanelHeader
                title="pull-request"
                closeLabel="Close pull-request sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel
              kind="pull-request-review"
              resizeLabel="Resize pull-request-review sample"
            >
              <SidePanelHeader
                title="pull-request-review"
                closeLabel="Close pull-request-review sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="inspector" resizeLabel="Resize inspector sample">
              <SidePanelHeader
                title="inspector"
                closeLabel="Close inspector sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="details" resizeLabel="Resize details sample">
              <SidePanelHeader
                title="details"
                closeLabel="Close details sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="context" resizeLabel="Resize context sample">
              <SidePanelHeader
                title="context"
                closeLabel="Close context sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="terminal" resizeLabel="Resize terminal sample">
              <SidePanelHeader
                title="terminal"
                closeLabel="Close terminal sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="automation" resizeLabel="Resize automation sample">
              <SidePanelHeader
                title="automation"
                closeLabel="Close automation sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel
              kind="automation-editor"
              resizeLabel="Resize automation-editor sample"
            >
              <SidePanelHeader
                title="automation-editor"
                closeLabel="Close automation-editor sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
          <div className="relative flex h-24 min-w-0 overflow-hidden rounded-surface border">
            <div className="min-w-0 flex-1" />
            <SidePanel kind="assistant" resizeLabel="Resize assistant sample">
              <SidePanelHeader
                title="assistant"
                closeLabel="Close assistant sample"
                titleBar={false}
                onClose={() => setShown(false)}
              />
            </SidePanel>
          </div>
        </div>
      )}
    </Specimen>
  );
}

export function ValuesSection() {
  return (
    <CatalogSection
      id="values"
      title="Values"
      description="Every budgeted value of the domain glyphs and the remaining base variants, rendered with a literal prop."
    >
      <Specimen title="Domain glyph values" source="entities">
        <SpecimenRow label="StatusLetter">
          <StateCaption label="added">
            <StatusLetter status="added" />
          </StateCaption>
          <StateCaption label="modified">
            <StatusLetter status="modified" />
          </StateCaption>
          <StateCaption label="removed">
            <StatusLetter status="removed" />
          </StateCaption>
          <StateCaption label="renamed">
            <StatusLetter status="renamed" />
          </StateCaption>
          <StateCaption label="copied">
            <StatusLetter status="copied" />
          </StateCaption>
          <StateCaption label="changed">
            <StatusLetter status="changed" />
          </StateCaption>
          <StateCaption label="unchanged">
            <StatusLetter status="unchanged" />
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="ChecksIcon">
          <StateCaption label="none">
            <ChecksIcon checks="none" />
          </StateCaption>
          <StateCaption label="pending">
            <ChecksIcon checks="pending" />
          </StateCaption>
          <StateCaption label="passing">
            <ChecksIcon checks="passing" />
          </StateCaption>
          <StateCaption label="failing">
            <ChecksIcon checks="failing" />
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="PR state">
          <StateCaption label="open">
            <PullRequestStateIcon state="open" />
          </StateCaption>
          <StateCaption label="draft">
            <PullRequestStateIcon state="draft" />
          </StateCaption>
          <StateCaption label="merged">
            <PullRequestStateIcon state="merged" />
          </StateCaption>
          <StateCaption label="closed">
            <PullRequestStateIcon state="closed" />
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="ModeIcon">
          <StateCaption label="read-only">
            <ModeIcon mode="read-only" className="size-4" />
          </StateCaption>
          <StateCaption label="supervised">
            <ModeIcon mode="supervised" className="size-4" />
          </StateCaption>
          <StateCaption label="accept-edits">
            <ModeIcon mode="accept-edits" className="size-4" />
          </StateCaption>
          <StateCaption label="auto">
            <ModeIcon mode="auto" className="size-4" />
          </StateCaption>
          <StateCaption label="full-access">
            <ModeIcon mode="full-access" className="size-4" />
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="ProviderGlyph">
          <StateCaption label="Claude Code">
            <ProviderGlyph provider="Claude Code" className="size-4" />
          </StateCaption>
          <StateCaption label="Codex">
            <ProviderGlyph provider="Codex" className="size-4" />
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="StatusIcon">
          <StateCaption label="success">
            <StatusIcon status="success" label="success" />
          </StateCaption>
          <StateCaption label="error">
            <StatusIcon status="error" label="error" />
          </StateCaption>
          <StateCaption label="warning">
            <StatusIcon status="warning" label="warning" />
          </StateCaption>
          <StateCaption label="info">
            <StatusIcon status="info" label="info" />
          </StateCaption>
          <StateCaption label="pending">
            <StatusIcon status="pending" label="pending" />
          </StateCaption>
          <StateCaption label="running">
            <StatusIcon status="running" label="running" />
          </StateCaption>
          <StateCaption label="idle">
            <StatusIcon status="idle" label="idle" />
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="StepStateIcon">
          <StateCaption label="pending">
            <StepStateIcon state="pending" />
          </StateCaption>
          <StateCaption label="running">
            <StepStateIcon state="running" />
          </StateCaption>
          <StateCaption label="awaiting-human">
            <StepStateIcon state="awaiting-human" />
          </StateCaption>
          <StateCaption label="passed">
            <StepStateIcon state="passed" />
          </StateCaption>
          <StateCaption label="failed">
            <StepStateIcon state="failed" />
          </StateCaption>
          <StateCaption label="blocked">
            <StepStateIcon state="blocked" />
          </StateCaption>
          <StateCaption label="done">
            <StepStateIcon state="done" />
          </StateCaption>
          <StateCaption label="error">
            <StepStateIcon state="error" />
          </StateCaption>
          <StateCaption label="skipped">
            <StepStateIcon state="skipped" />
          </StateCaption>
          <StateCaption label="interrupted">
            <StepStateIcon state="interrupted" />
          </StateCaption>
          <StateCaption label="uncertain">
            <StepStateIcon state="uncertain" />
          </StateCaption>
          <StateCaption label="unreached">
            <StepStateIcon state="unreached" />
          </StateCaption>
        </SpecimenRow>
      </Specimen>
      <Specimen title="Remaining base values" source="shared/ui">
        <SpecimenRow label="Badge">
          <Badge size="sm">sm</Badge>
          <Badge tone="success">success</Badge>
          <Badge tone="error">error</Badge>
        </SpecimenRow>
        <SpecimenRow label="StatusDot">
          <StatusDot tone="success" label="Success" />
          <StatusDot tone="error" label="Error" />
        </SpecimenRow>
        <SpecimenRow label="StatusMessage">
          <StatusMessage tone="info">Info</StatusMessage>
          <StatusMessage tone="success">Success</StatusMessage>
          <StatusMessage tone="loading">Loading</StatusMessage>
        </SpecimenRow>
        <StatusMessage variant="notice" tone="warning" layout="compact">
          Compact notice inside a row.
        </StatusMessage>
        <StatusMessage variant="notice" tone="info" layout="padded">
          Padded notice for stand-alone panel content.
        </StatusMessage>
        <SpecimenRow label="Input">
          <Input
            size="md"
            aria-label="Medium input"
            defaultValue="md"
            className="w-32"
          />
          <Input
            size="lg"
            aria-label="Large input"
            defaultValue="lg"
            className="w-32"
          />
        </SpecimenRow>
        <SpecimenRow label="SelectField">
          <SelectField
            aria-label="Medium select"
            size="md"
            align="end"
            fullWidth={false}
            options={SAMPLE_OPTIONS}
            defaultValue="main"
          />
          <SelectField
            aria-label="Large select"
            size="lg"
            fullWidth={false}
            options={SAMPLE_OPTIONS}
            defaultValue="review"
          />
        </SpecimenRow>
        <SpecimenRow label="DialogContent">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                sm
              </Button>
            </DialogTrigger>
            <DialogContent size="sm">
              <DialogTitle size="sm">Sample sm dialog</DialogTitle>
              <DialogDescription>
                Escape returns to the catalog.
              </DialogDescription>
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                lg
              </Button>
            </DialogTrigger>
            <DialogContent size="lg">
              <DialogTitle>Sample lg dialog</DialogTitle>
              <DialogDescription>
                Escape returns to the catalog.
              </DialogDescription>
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                xl
              </Button>
            </DialogTrigger>
            <DialogContent size="xl" surface="panel">
              <DialogTitle>Sample xl dialog</DialogTitle>
              <DialogDescription>
                Escape returns to the catalog.
              </DialogDescription>
            </DialogContent>
          </Dialog>
        </SpecimenRow>
        <SpecimenRow label="PanelResizer">
          <PanelResizerSpecimen />
        </SpecimenRow>
      </Specimen>
      <SidePanelKinds />
    </CatalogSection>
  );
}
