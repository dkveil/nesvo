import type { Meta, StoryObj } from '@storybook/react-vite';
import '@xyflow/react/dist/base.css';
import { useState } from 'react';
import {
  Background,
  Position,
  ReactFlow,
  ReactFlowProvider,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { ChevronRight, Plus, Settings, SquarePen } from 'lucide-react';
import { ProviderGlyph } from '@/entities/session';
import {
  ShellBrand,
  ShellFrame,
  ShellSidebar,
  SidebarInset,
  SidebarPanel,
} from '@/shared/ui/app-shell';
import { BarChart, type BarChartBar } from '@/shared/ui/bar-chart';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogTitle, DialogTrigger } from '@/shared/ui/dialog';
import { GraphInteractionRegion, GraphPort } from '@/shared/ui/graph';
import { Heading } from '@/shared/ui/heading';
import { IconButton } from '@/shared/ui/icon-button';
import { InlineInputFrame } from '@/shared/ui/inline-input-frame';
import { Input } from '@/shared/ui/input';
import { Listbox } from '@/shared/ui/listbox';
import { MeterRing } from '@/shared/ui/meter-ring';
import { NavItem } from '@/shared/ui/nav-list';
import {
  OnboardingColumn,
  OnboardingFrame,
  OnboardingStep,
} from '@/shared/ui/onboarding-frame';
import { Panel } from '@/shared/ui/panel';
import { PathInput } from '@/shared/ui/path-input';
import { Prose } from '@/shared/ui/prose';
import { RelativeTime } from '@/shared/ui/relative-time';
import { Reveal } from '@/shared/ui/reveal';
import { ScrollArea } from '@/shared/ui/scroll-area';
import {
  SettingsWindowBody,
  SettingsWindowContent,
  SettingsWindowNav,
} from '@/shared/ui/settings-window';
import { Stat } from '@/shared/ui/stat';
import { StatusDot } from '@/shared/ui/status-dot';
import { Text } from '@/shared/ui/text';
import { CatalogSection, Specimen, SpecimenRow } from './specimen';

const SAMPLE_NOW = Date.parse('2026-11-20T12:00:00Z');
const SAMPLE_RESET = '2026-11-20T14:13:00Z';
const SAMPLE_FAR_RESET = '2026-11-23T16:00:00Z';
const SAMPLE_START = '2026-11-20T11:58:00Z';

const SAMPLE_BARS: BarChartBar[] = [
  { key: 'mon', value: 1.2, label: 'Mon · $1.20', tick: 'Mon' },
  { key: 'tue', value: 3.4, label: 'Tue · $3.40', tick: 'Tue' },
  { key: 'wed', value: 0, label: 'Wed · No usage', tick: 'Wed' },
  { key: 'thu', value: null, label: 'Thu · Cost unknown', tick: 'Thu' },
  { key: 'fri', value: 2.1, label: 'Fri · $2.10', tick: 'Fri' },
  { key: 'sat', tick: 'Sat' },
  { key: 'sun', tick: 'Sun' },
];

const formatDollars = (value: number) => `$${value.toFixed(2)}`;

const PALETTE_OPTIONS = Array.from({ length: 14 }, (_, index) => ({
  value: `session-${index + 1}`,
  label: `Sample session ${index + 1}`,
}));

type PortNode = Node<{ label: string }, 'port'>;

function PortNodeView({ data }: NodeProps<PortNode>) {
  return (
    <Panel surface="raised" className="flex w-44 items-center gap-2 p-2">
      <GraphPort type="target" position={Position.Left} id="in" />
      <Text size="ui" className="min-w-0 flex-1 truncate">
        {data.label}
      </Text>
      <GraphInteractionRegion asChild>
        <IconButton label="Sample node action" size={20}>
          <Plus />
        </IconButton>
      </GraphInteractionRegion>
      <GraphPort
        type="source"
        position={Position.Right}
        id="success"
        offset="40%"
      />
      <GraphPort
        type="source"
        position={Position.Right}
        id="failure"
        offset="76%"
      >
        <StatusDot size="md" tone="error" className="pointer-events-none" />
      </GraphPort>
    </Panel>
  );
}

const NODE_TYPES = { port: PortNodeView };
const SAMPLE_NODES: PortNode[] = [
  {
    id: 'a',
    type: 'port',
    position: { x: 16, y: 24 },
    data: { label: 'Run checks' },
  },
];

function GraphSpecimen() {
  return (
    <Specimen title="GraphInteractionRegion and GraphPort" source="graph.tsx">
      <div className="h-32 overflow-hidden rounded-control border">
        <ReactFlowProvider>
          <ReactFlow
            nodes={SAMPLE_NODES}
            nodeTypes={NODE_TYPES}
            proOptions={{ hideAttribution: true }}
            panOnScroll={false}
            zoomOnScroll={false}
          >
            <Background gap={16} size={1} />
          </ReactFlow>
        </ReactFlowProvider>
      </div>
      <GraphInteractionRegion scroll className="max-h-16 overflow-y-auto">
        <Text as="p" size="xs" tone="muted">
          A scrolling region inside a node keeps its own wheel and pointer input
          instead of panning the canvas.
        </Text>
        <Text as="p" size="xs" tone="muted">
          Second line of the scrolling sample.
        </Text>
        <Text as="p" size="xs" tone="muted">
          Third line of the scrolling sample.
        </Text>
      </GraphInteractionRegion>
    </Specimen>
  );
}

function TimeAndMeterSpecimen() {
  return (
    <Specimen
      title="RelativeTime countdown, MeterRing and Stat"
      source="relative-time.tsx · meter-ring.tsx · stat.tsx"
    >
      <SpecimenRow label="RelativeTime">
        <Text size="xs" tone="muted">
          <RelativeTime
            at={SAMPLE_RESET}
            now={SAMPLE_NOW}
            countdown
            focusable
            prefix="Resets"
          />
        </Text>
        <Text size="xs" tone="muted">
          <RelativeTime
            at={SAMPLE_FAR_RESET}
            now={SAMPLE_NOW}
            countdown
            hint={false}
          />
        </Text>
        <Text size="xs" tabular>
          <RelativeTime at={SAMPLE_START} hint={false}>
            2m 04s
          </RelativeTime>
        </Text>
      </SpecimenRow>
      <SpecimenRow label="MeterRing">
        <Text tone="success" className="flex">
          <MeterRing value={72}>
            <ProviderGlyph provider="Claude Code" className="size-3.5" />
          </MeterRing>
        </Text>
        <Text tone="warning" className="flex">
          <MeterRing value={30}>
            <ProviderGlyph provider="Codex" className="size-3.5" />
          </MeterRing>
        </Text>
        <Text tone="error" className="flex">
          <MeterRing value={8} stale>
            <ProviderGlyph provider="Codex" className="size-3.5" />
          </MeterRing>
        </Text>
        <Text tone="muted" className="flex">
          <MeterRing value={null} pending>
            <ProviderGlyph provider="Claude Code" className="size-3.5" />
          </MeterRing>
        </Text>
      </SpecimenRow>
      <SpecimenRow label="Stat">
        <Stat value="$12.40" detail="Estimated from 42 turns" />
      </SpecimenRow>
    </Specimen>
  );
}

function ChartSpecimen() {
  return (
    <Specimen title="BarChart" source="bar-chart.tsx">
      <BarChart
        aria-label="Sample daily cost"
        caption="Nov 16 to Nov 22"
        captionHidden
        title="Daily cost"
        formatValue={formatDollars}
        bars={SAMPLE_BARS}
        className="max-w-lg"
      />
    </Specimen>
  );
}

function TextBlockSpecimen() {
  return (
    <Specimen
      title="Prose, InlineInputFrame, PathInput mono and ScrollArea focusable"
      source="prose.tsx · inline-input-frame.tsx · path-input.tsx · scroll-area.tsx"
    >
      <Prose className="max-w-md">
        <p>Rendered markdown keeps its structure in a compact block:</p>
        <ul>
          <li>bulleted items show their markers</li>
          <li>
            long-identifiers-break-anywhere-instead-of-overflowing-the-row
          </li>
        </ul>
        <ol>
          <li>numbered items count</li>
        </ol>
      </Prose>
      <SpecimenRow label="InlineInputFrame">
        <InlineInputFrame className="w-56">
          <Input
            variant="ghost"
            aria-label="Sample workflow name"
            defaultValue="Release checks"
          />
        </InlineInputFrame>
      </SpecimenRow>
      <SpecimenRow label="PathInput mono">
        <PathInput
          mono
          aria-label="Sample folder"
          value="/home/sample/projects/nesvo/apps/desktop"
          onChange={() => undefined}
          containerClassName="w-72"
        />
      </SpecimenRow>
      <ScrollArea
        role="log"
        aria-label="Sample summary"
        focusable
        className="max-h-16 max-w-md"
      >
        <div className="space-y-1">
          {['First', 'Second', 'Third', 'Fourth', 'Fifth'].map(line => (
            <Text key={line} as="p" size="xs">
              {line} line of a focusable scrolling summary.
            </Text>
          ))}
        </div>
      </ScrollArea>
    </Specimen>
  );
}

function ShellFrameSpecimen() {
  const [open, setOpen] = useState(true);
  return (
    <Specimen
      title="ShellFrame, ShellSidebar, ShellBrand, SidebarPanel, SidebarInset and Reveal"
      source="app-shell.tsx · reveal.tsx"
    >
      <Button variant="outline" size="xs" onClick={() => setOpen(!open)}>
        {open ? 'Collapse sidebar' : 'Expand sidebar'}
      </Button>
      <ShellFrame
        sidebarExtent={open ? 160 : 0}
        animating
        className="h-40 rounded-control border"
      >
        <div className="flex w-10 shrink-0 flex-col items-center gap-1 border-r border-sidebar-border bg-sidebar pt-10">
          <Reveal open={!open}>
            <IconButton label="New session" tone="sidebar">
              <SquarePen />
            </IconButton>
          </Reveal>
          <IconButton label="Settings" tone="sidebar">
            <Settings />
          </IconButton>
        </div>
        <ShellSidebar aria-label="Sample sidebar" expanded={open} shown>
          <div className="h-full w-40 overflow-hidden" inert={!open}>
            <SidebarPanel>
              <SidebarInset className="pt-10">
                <NavItem tone="sidebar" selected>
                  Inbox
                </NavItem>
                <NavItem tone="sidebar">Workflows</NavItem>
              </SidebarInset>
            </SidebarPanel>
          </div>
        </ShellSidebar>
        <ShellBrand />
        <div className="min-w-0 flex-1 p-3 pt-10">
          <Text size="xs" tone="muted">
            Conversation column
          </Text>
        </div>
      </ShellFrame>
    </Specimen>
  );
}

function SettingsWindowSpecimen() {
  return (
    <Specimen
      title="SettingsWindowContent, SettingsWindowNav and SettingsWindowBody"
      source="settings-window.tsx"
    >
      <div className="flex h-48 overflow-hidden rounded-overlay border bg-card">
        <SettingsWindowNav label="Sample settings sections">
          <NavItem selected>General</NavItem>
          <NavItem>Appearance</NavItem>
        </SettingsWindowNav>
        <div className="flex min-w-0 flex-1 flex-col">
          <SettingsWindowBody label="Sample settings page">
            <Heading as="h3">General</Heading>
            <Text as="p" size="xs" tone="muted">
              Pages sit in the 44rem Settings column.
            </Text>
          </SettingsWindowBody>
        </div>
      </div>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" size="xs">
            Open the settings window
          </Button>
        </DialogTrigger>
        <SettingsWindowContent aria-describedby={undefined}>
          <DialogTitle visuallyHidden>Sample settings window</DialogTitle>
          <SettingsWindowNav label="Sample window sections">
            <NavItem selected>General</NavItem>
          </SettingsWindowNav>
          <div className="flex min-w-0 flex-1 flex-col">
            <SettingsWindowBody label="Sample window page" wide>
              <Text as="p" size="ui">
                A wide page uses the full window width. Press Escape to close.
              </Text>
            </SettingsWindowBody>
          </div>
        </SettingsWindowContent>
      </Dialog>
    </Specimen>
  );
}

function OnboardingSpecimen() {
  return (
    <Specimen
      title="OnboardingFrame, OnboardingColumn and OnboardingStep"
      source="onboarding-frame.tsx"
    >
      <OnboardingFrame
        aria-label="Sample getting started"
        className="h-56 overflow-hidden rounded-control border"
      >
        <OnboardingColumn>
          <OnboardingStep aria-label="Sample step" className="py-7">
            <Heading as="h3" level="display">
              Welcome
            </Heading>
            <Text as="p" size="ui" tone="muted">
              A step section takes focus without a ring when it opens.
            </Text>
            <Button size="lg">
              Continue
              <ChevronRight />
            </Button>
          </OnboardingStep>
        </OnboardingColumn>
      </OnboardingFrame>
    </Specimen>
  );
}

function PaletteListSpecimen() {
  return (
    <Specimen title="Listbox palette" source="listbox.tsx">
      <div className="max-w-md rounded-overlay border">
        <Listbox
          label="Sample palette results"
          options={PALETTE_OPTIONS}
          onSelect={() => undefined}
          palette
        />
      </div>
    </Specimen>
  );
}

function FramesSection() {
  return (
    <CatalogSection
      id="frames"
      title="Frames and charts"
      description="Window frames, shell parts, charts and graph helpers. Sample data only."
    >
      <ShellFrameSpecimen />
      <SettingsWindowSpecimen />
      <OnboardingSpecimen />
      <TimeAndMeterSpecimen />
      <ChartSpecimen />
      <TextBlockSpecimen />
      <PaletteListSpecimen />
      <GraphSpecimen />
    </CatalogSection>
  );
}

const meta = {
  title: 'Catalog/Frames',
  component: FramesSection,
} satisfies Meta<typeof FramesSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
