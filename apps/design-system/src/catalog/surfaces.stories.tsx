import type { Meta, StoryObj } from '@storybook/react-vite';
import { BrandWordmark } from '@/shared/ui/brand-wordmark';
import { PageColumn } from '@/shared/ui/page-column';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { ZoomControls } from '@/shared/ui/zoom-controls';
import { useState } from 'react';
import {
  Bot,
  ChevronDown,
  Files,
  Folder,
  GitPullRequest,
  Maximize2,
  RefreshCw,
  WrapText,
  X,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Chip } from '@/shared/ui/chip';
import { CodeBlock } from '@/shared/ui/code-block';
import {
  SettingsRow,
  SettingsRows,
  SettingsSection,
} from '@/shared/ui/settings-section';
import {
  Composer,
  ComposerInput,
  ComposerSend,
  ComposerToolbar,
  SessionComposer,
} from '@/shared/ui/composer';
import { ComposerEditor } from '@/shared/ui/composer-editor';
import { Attachment } from '@/shared/ui/attachment';
import { IconButton } from '@/shared/ui/icon-button';
import { KeyValueList } from '@/shared/ui/key-value-list';
import {
  Panel,
  PanelAction,
  PanelBody,
  PanelHeader,
  PanelStrip,
  Toolbar,
  ToolbarSeparator,
  ToolbarSpacer,
} from '@/shared/ui/panel';
import { ListRow } from '@/shared/ui/list-row';
import { ResizeHandle } from '@/shared/ui/resize-handle';
import { Switch } from '@/shared/ui/switch';
import { Separator } from '@/shared/ui/separator';
import { SearchField } from '@/shared/ui/search-field';
import { FileGlyph } from '@/entities/file-change';
import {
  CatalogSection,
  Specimen,
  SpecimenRow,
  StateCaption,
} from './specimen';

const SAMPLE_TOKEN_IMAGE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="#3b82f6"/></svg>',
)}`;

const SAMPLE_CODE = `export function greet(name: string) {
  return \`Hello, \${name}\`;
}`;

function Composers() {
  const [draft, setDraft] = useState('');
  const [comment, setComment] = useState('Sample review comment');
  const [inlineDraft, setInlineDraft] = useState<{
    value: string;
    offsets: Record<string, number>;
  }>({
    value: 'Look at  here and compare it with .',
    offsets: { image: 8, image2: 34 },
  });
  const [inlineTokens, setInlineTokens] = useState(['image', 'image2']);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <StateCaption label="default · empty (send idle)">
        <form className="w-full" onSubmit={event => event.preventDefault()}>
          <Composer>
            <ComposerInput
              aria-label="Sample message"
              placeholder="Ask for a change"
              value={draft}
              onChange={event => setDraft(event.target.value)}
            />
            <ComposerToolbar
              start={
                <>
                  <Chip icon={<Folder />}>
                    <span>sample-project</span>
                  </Chip>
                  <Chip icon={<Bot />}>
                    <span>Sample model</span>
                    <ChevronDown />
                  </Chip>
                </>
              }
              end={<ComposerSend disabled={!draft.trim()} />}
            />
          </Composer>
        </form>
      </StateCaption>
      <StateCaption label="compact · comment box">
        <form className="w-full" onSubmit={event => event.preventDefault()}>
          <Composer variant="compact">
            <ComposerInput
              aria-label="Sample comment"
              value={comment}
              onChange={event => setComment(event.target.value)}
            />
            <ComposerToolbar
              start="Ctrl Enter to send"
              end={
                <>
                  <Button variant="ghost" size="xs">
                    Cancel
                  </Button>
                  <ComposerSend label="Comment" disabled={!comment.trim()} />
                </>
              }
            />
          </Composer>
        </form>
      </StateCaption>
      <StateCaption label="editor · inline image tokens">
        <form className="w-full" onSubmit={event => event.preventDefault()}>
          <Composer>
            <ComposerEditor
              aria-label="Sample message with images"
              placeholder="Ask for a change"
              value={inlineDraft.value}
              tokens={inlineTokens.map(token => ({
                id: token,
                offset: inlineDraft.offsets[token] ?? 0,
                content: (
                  <Attachment
                    layout="inline"
                    name={`${token}.png`}
                    detail="13 KB"
                    src={SAMPLE_TOKEN_IMAGE}
                  />
                ),
              }))}
              onChange={({ value, offsets, removed }) => {
                setInlineTokens(previous =>
                  previous.filter(token => !removed.includes(token)),
                );
                setInlineDraft(previous => ({
                  value,
                  offsets: { ...previous.offsets, ...offsets },
                }));
              }}
            />
            <ComposerToolbar
              end={<ComposerSend disabled={!inlineDraft.value.trim()} />}
            />
          </Composer>
        </form>
      </StateCaption>
      <StateCaption label="pending">
        <div className="w-full">
          <Composer variant="compact">
            <ComposerInput
              aria-label="Pending sample"
              defaultValue="Sending a sample"
              disabled
            />
            <ComposerToolbar end={<ComposerSend pending disabled />} />
          </Composer>
        </div>
      </StateCaption>
      <StateCaption label="SessionComposer · skill and files dragged over">
        <form className="w-full" onSubmit={event => event.preventDefault()}>
          <SessionComposer
            dragging
            skill={
              <Chip size="sm" icon={<Bot />}>
                <span>review-changes</span>
              </Chip>
            }
            editor={
              <ComposerInput
                aria-label="Sample session message"
                placeholder="Ask anything. / for commands"
              />
            }
            start={
              <Chip icon={<Folder />}>
                <span>sample-project</span>
              </Chip>
            }
            end={<ComposerSend disabled />}
          />
        </form>
      </StateCaption>
    </div>
  );
}

const SAMPLE_EDGE_MIN_PX = 160;
const SAMPLE_EDGE_MAX_PX = 320;
const SAMPLE_STEP_PX = 16;

const clampSample = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function ResizeHandles() {
  const [width, setWidth] = useState(224);
  const [edgeStart, setEdgeStart] = useState(width);
  const resizeEdge = (next: number) =>
    setWidth(clampSample(next, SAMPLE_EDGE_MIN_PX, SAMPLE_EDGE_MAX_PX));
  return (
    <SpecimenRow label="edge · focus" className="items-end gap-8">
      <StateCaption label={`edge · ${width}px · ← →`}>
        <div
          style={{ width }}
          className="relative h-28 rounded-surface border bg-background"
        >
          <ResizeHandle
            label="Resize sample panel"
            hint="Drag to resize"
            right
            aria-valuenow={width}
            aria-valuemin={SAMPLE_EDGE_MIN_PX}
            aria-valuemax={SAMPLE_EDGE_MAX_PX}
            onResizeStart={() => setEdgeStart(width)}
            onResize={offset => resizeEdge(edgeStart + offset.x)}
            onStep={direction =>
              resizeEdge(width + direction.x * SAMPLE_STEP_PX)
            }
          />
        </div>
      </StateCaption>
      <StateCaption label="edge · focus">
        <div className="relative h-28 w-24 rounded-surface border bg-background">
          <ResizeHandle
            label="Focused sample handle"
            data-preview-focus=""
            onResize={() => undefined}
          />
        </div>
      </StateCaption>
    </SpecimenRow>
  );
}

function LayoutSpecimens() {
  const [zoom, setZoom] = useState(1);
  return (
    <>
      <Specimen title="BrandWordmark and PageColumn" source="shared/ui">
        <BrandWordmark />
        <PageColumn className="rounded-control bg-info-panel py-2 text-xs">
          standard (default)
        </PageColumn>
        <PageColumn
          as="section"
          width="wide"
          className="rounded-control bg-info-panel py-2 text-xs"
        >
          wide · section
        </PageColumn>
        <PageColumn
          as="div"
          width="standard"
          className="rounded-control bg-info-panel py-2 text-xs"
        >
          standard · div
        </PageColumn>
      </Specimen>
      <Specimen title="ScrollArea and ZoomControls" source="shared/ui">
        <Toolbar label="Sample graph zoom">
          <ZoomControls
            zoom={zoom}
            onZoomIn={() => setZoom(value => Math.min(2, value + 0.1))}
            onZoomOut={() => setZoom(value => Math.max(0.5, value - 0.1))}
            onFit={() => setZoom(1)}
            fitLabel="Fit sample graph"
          />
        </Toolbar>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {(['hover', 'scroll', 'auto', 'always'] as const).map(type => (
            <StateCaption key={type} label={type}>
              <ScrollArea
                type={type}
                className="h-24 w-full rounded-control border"
              >
                {Array.from({ length: 10 }, (_, index) => (
                  <p key={index} className="px-3 py-1 text-ui">
                    Sample row {index + 1}
                  </p>
                ))}
              </ScrollArea>
            </StateCaption>
          ))}
        </div>
      </Specimen>
    </>
  );
}

function SurfacesSection() {
  return (
    <CatalogSection
      id="surfaces"
      title="Panels and surfaces"
      description="Docked panels use PanelHeader (h-10) and an optional Toolbar (h-9). Composer is the only glass shell for writing to an agent or a review."
    >
      <Specimen
        title="Panel, PanelHeader and Toolbar"
        source="shared/ui/panel.tsx"
      >
        <Panel className="h-80 w-full max-w-md overflow-hidden rounded-control border">
          <PanelHeader icon={Files} title="Files" meta="sample-project">
            <PanelAction label="Refresh">
              <RefreshCw />
            </PanelAction>
            <PanelAction label="Expand" tooltip={false}>
              <Maximize2 />
            </PanelAction>
            <PanelAction label="Close" tooltip={false}>
              <X />
            </PanelAction>
          </PanelHeader>
          <Toolbar label="File tools">
            <SearchField
              aria-label="Search files"
              placeholder="Search files"
              containerClassName="flex-1"
            />
            <ToolbarSeparator />
            <IconButton label="Wrap lines" pressed>
              <WrapText />
            </IconButton>
          </Toolbar>
          <PanelBody className="p-1">
            {['app.tsx', 'styles.css', 'package.json', 'readme.md'].map(
              (name, index) => (
                <ListRow
                  key={name}
                  density="tree"
                  leading={<FileGlyph name={name} />}
                  title={name}
                  selected={index === 1}
                  onClick={() => undefined}
                />
              ),
            )}
          </PanelBody>
          <Toolbar label="Footer" bordered={false}>
            <span className="text-2xs text-muted-foreground">
              4 sample files
            </span>
            <ToolbarSpacer />
            <Button variant="ghost" size="xs">
              Collapse all
            </Button>
          </Toolbar>
        </Panel>
        <Panel className="w-full max-w-md overflow-hidden rounded-control border">
          <PanelHeader
            leading={
              <GitPullRequest
                aria-hidden="true"
                className="size-3.5 shrink-0 text-success-foreground"
              />
            }
            title={
              <>
                <span className="font-normal text-muted-foreground">
                  sample/a-long-repository-name
                </span>{' '}
                #42
              </>
            }
          >
            <PanelAction label="Close" tooltip={false}>
              <X />
            </PanelAction>
          </PanelHeader>
        </Panel>
        <div className="flex flex-wrap items-start gap-3">
          <Panel surface="raised" aria-label="Sample proposal">
            <PanelStrip as="header" className="px-0 pt-0">
              Proposed changes
            </PanelStrip>
            <p className="helper-text py-2">Update the validation step.</p>
            <PanelStrip edge="top" className="px-0 pb-0">
              Ready to review
            </PanelStrip>
          </Panel>
          <Toolbar surface="floating" label="Sample canvas tools">
            <IconButton label="Fit to view">
              <Maximize2 />
            </IconButton>
            <IconButton label="Wrap lines" pressed>
              <WrapText />
            </IconButton>
          </Toolbar>
          <Panel surface="floating" className="p-2">
            <p className="helper-text">Sample overlay</p>
          </Panel>
          <Panel surface="code" className="max-h-24 overflow-auto px-3 py-2">
            <p className="helper-text">Sample diff surface</p>
          </Panel>
          <Toolbar bordered={false} label="Borderless sample tools">
            <IconButton label="Refresh">
              <RefreshCw />
            </IconButton>
          </Toolbar>
        </div>
      </Specimen>
      <Specimen title="PanelStrip" source="shared/ui/panel.tsx">
        <PanelStrip as="div" edge="bottom" className="text-ui">
          Summary
        </PanelStrip>
        <PanelStrip as="header" sticky className="text-ui">
          Sticky file header
        </PanelStrip>
        <PanelStrip
          as="header"
          role="navigation"
          aria-label="Catalog surface examples"
        >
          <Button asChild size="inline" variant="link">
            <a href="#catalog-domain">Domain examples</a>
          </Button>
        </PanelStrip>
        <PanelStrip edge="top" className="helper-text">
          Updated from the latest sample run.
        </PanelStrip>
      </Specimen>
      <LayoutSpecimens />
      <Specimen title="Composer" source="shared/ui/composer.tsx">
        <Composers />
      </Specimen>
      <div className="grid gap-3 lg:grid-cols-2">
        <Specimen title="KeyValueList" source="shared/ui/key-value-list.tsx">
          <KeyValueList
            density="compact"
            entries={[
              { key: 'host', label: 'Computer', value: 'Sample computer' },
              { key: 'branch', label: 'Branch', value: 'sample/feature' },
              { key: 'mode', label: 'Permissions', value: 'Read-only' },
              {
                key: 'path',
                label: 'Folder',
                value: 'C:\\samples\\a-long-folder-name\\that-wraps-anywhere',
              },
            ]}
          />
          <KeyValueList
            density="comfortable"
            entries={[
              { key: 'name', label: 'Name', value: 'Sample task' },
              { key: 'mode', label: 'Permissions', value: 'Read-only' },
            ]}
          />
        </Specimen>
        <Specimen title="CodeBlock" source="shared/ui/code-block.tsx">
          <CodeBlock code={SAMPLE_CODE} label="greet.ts" variant="panel" />
          <CodeBlock code="bun run check" />
          <CodeBlock
            code="nesvo --help"
            label="Shell"
            variant="flat"
            maxHeightClassName={null}
          />
          <CodeBlock
            code="Sample content with wrapped lines"
            wrap
            copyable={false}
          />
        </Specimen>
        <Specimen
          title="SettingsSection"
          source="shared/ui/settings-section.tsx"
        >
          <SettingsSection title="Appearance">
            <SettingsRow title="Color scheme" description="System" />
          </SettingsSection>
          <SettingsSection
            title="Devices"
            stackAction
            action={<Button size="xs">Add device</Button>}
          >
            <SettingsRow title="Release runner" />
            <SettingsRow title="Build server" />
          </SettingsSection>
          <SettingsRows>
            <SettingsRow title="Usage" description="Updated today" />
            <SettingsRow
              title="Notifications"
              htmlFor="catalog-settings-notification"
            >
              <Switch id="catalog-settings-notification" defaultChecked />
            </SettingsRow>
          </SettingsRows>
        </Specimen>
        <Specimen title="Separator" source="shared/ui/separator.tsx">
          <Separator orientation="horizontal" />
          <div className="flex h-7 items-center gap-2 text-xs">
            <span>Branch</span>
            <Separator orientation="vertical" decorative={false} />
            <span>Worktree</span>
          </div>
          <Separator label="Mode changed to Accept edits" />
        </Specimen>
      </div>
      <Specimen title="ResizeHandle" source="shared/ui/resize-handle.tsx">
        <ResizeHandles />
      </Specimen>
    </CatalogSection>
  );
}

const meta = {
  title: 'Catalog/Surfaces',
  component: SurfacesSection,
} satisfies Meta<typeof SurfacesSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
