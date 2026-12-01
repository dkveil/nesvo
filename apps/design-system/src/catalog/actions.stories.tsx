import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  ArrowUp,
  Bot,
  ChevronDown,
  Copy,
  ExternalLink,
  Folder,
  FolderOpen,
  MessageSquare,
  Inbox,
  ListEnd,
  ListPlus,
  MoreHorizontal,
  PanelLeft,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AddTile } from '@/shared/ui/add-tile';
import { Attachment } from '@/shared/ui/attachment';
import { DropdownMenuItem } from '@/shared/ui/dropdown-menu';
import { Button } from '@/shared/ui/button';
import { Chip } from '@/shared/ui/chip';
import { IconButton } from '@/shared/ui/icon-button';
import { Spinner } from '@/shared/ui/spinner';
import {
  CatalogSection,
  Specimen,
  SpecimenRow,
  StateCaption,
} from './specimen';

const VARIANTS = [
  'default',
  'secondary',
  'outline',
  'ghost',
  'quiet',
  'destructive',
  'link',
] as const;

const SIZES = ['xs', 'sm', 'md', 'lg'] as const;

const SAMPLE_IMAGE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#27272a"/><rect x="8" y="10" width="64" height="8" rx="2" fill="#52525b"/><rect x="8" y="26" width="40" height="6" rx="2" fill="#3f3f46"/><rect x="8" y="38" width="52" height="6" rx="2" fill="#3f3f46"/><rect x="8" y="54" width="28" height="14" rx="3" fill="#fafafa"/></svg>',
)}`;

const sampleFileMenu = (
  <>
    <DropdownMenuItem>
      <ExternalLink />
      Open
    </DropdownMenuItem>
    <DropdownMenuItem>
      <FolderOpen />
      Show in folder
    </DropdownMenuItem>
  </>
);

function ActionsSection() {
  return (
    <CatalogSection
      id="actions"
      title="Actions"
      description="Button for labelled commands, IconButton for glyph-only commands with a built-in tooltip, Chip for compact composer and filter triggers."
    >
      <Specimen title="Button · variants" source="shared/ui/button.tsx">
        <SpecimenRow label="sm (default)">
          {VARIANTS.map(variant => (
            <Button key={variant} variant={variant}>
              {variant === 'destructive' ? 'Delete group' : 'Save changes'}
            </Button>
          ))}
        </SpecimenRow>
        <SpecimenRow label="with icon">
          <Button>
            <Plus />
            New session
          </Button>
          <Button variant="outline">
            <RefreshCw />
            Refresh
          </Button>
          <Button variant="ghost">
            <Copy />
            Copy path
          </Button>
        </SpecimenRow>
      </Specimen>
      <Specimen title="Button with an anchor" source="button.tsx · asChild">
        <Button asChild variant="link">
          <a href="#catalog-foundations">View foundations</a>
        </Button>
        <SpecimenRow label="Tooltip side">
          <StateCaption label="top (default)">
            <IconButton label="Copy sample path" shortcut="Ctrl C">
              <Copy />
            </IconButton>
          </StateCaption>
          <StateCaption label="right">
            <IconButton
              label="Copy sample path"
              shortcut="Ctrl C"
              tooltipSide="right"
            >
              <Copy />
            </IconButton>
          </StateCaption>
          <StateCaption label="bottom">
            <IconButton
              label="Copy sample path"
              shortcut="Ctrl C"
              tooltipSide="bottom"
            >
              <Copy />
            </IconButton>
          </StateCaption>
        </SpecimenRow>
      </Specimen>
      <Specimen title="Button · sizes" source="xs 24 · sm 28 · md 32 · lg 36">
        {SIZES.map(size => (
          <SpecimenRow key={size} label={size}>
            <Button size={size}>Primary</Button>
            <Button size={size} variant="outline">
              Outline
            </Button>
            <Button size={size} variant="ghost">
              Ghost
            </Button>
          </SpecimenRow>
        ))}
        <SpecimenRow label="inline">
          <p className="text-ui text-muted-foreground">
            Sample session is running ·{' '}
            <Button variant="link" size="inline">
              Stop
            </Button>
          </p>
        </SpecimenRow>
      </Specimen>
      <Specimen
        title="Button · states"
        source="hover · focus · pressed · selected · disabled · loading"
      >
        {(['default', 'outline', 'ghost'] as const).map(variant => (
          <SpecimenRow key={variant} label={variant} className="gap-3">
            <StateCaption label="rest">
              <Button variant={variant}>Run check</Button>
            </StateCaption>
            <StateCaption label="hover">
              <Button variant={variant} data-preview-hover="">
                Run check
              </Button>
            </StateCaption>
            <StateCaption label="focus">
              <Button variant={variant} data-preview-focus="">
                Run check
              </Button>
            </StateCaption>
            <StateCaption label="pressed">
              <Button variant={variant} data-preview-active="">
                Run check
              </Button>
            </StateCaption>
            {variant === 'ghost' && (
              <StateCaption label="selected">
                <Button variant={variant} selected>
                  Run check
                </Button>
              </StateCaption>
            )}
            <StateCaption label="disabled">
              <Button variant={variant} disabled>
                Run check
              </Button>
            </StateCaption>
            <StateCaption label="loading">
              <Button variant={variant} disabled>
                <Spinner className="text-current" />
                Checking…
              </Button>
            </StateCaption>
          </SpecimenRow>
        ))}
      </Specimen>
      <Specimen title="IconButton" source="shared/ui/icon-button.tsx">
        <SpecimenRow label="sizes">
          <StateCaption label="20">
            <IconButton label="More actions (20px)" size={20}>
              <MoreHorizontal />
            </IconButton>
          </StateCaption>
          <StateCaption label="24">
            <IconButton label="More actions (24px)" size={24}>
              <MoreHorizontal />
            </IconButton>
          </StateCaption>
          <StateCaption label="28 (default)">
            <IconButton label="More actions (28px)">
              <MoreHorizontal />
            </IconButton>
          </StateCaption>
          <StateCaption label="32">
            <IconButton label="More actions (32px)" size={32}>
              <MoreHorizontal />
            </IconButton>
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="states" className="gap-4">
          <StateCaption label="rest">
            <IconButton label="Copy">
              <Copy />
            </IconButton>
          </StateCaption>
          <StateCaption label="hover">
            <IconButton label="Copy" data-preview-hover="">
              <Copy />
            </IconButton>
          </StateCaption>
          <StateCaption label="focus">
            <IconButton label="Copy" data-preview-focus="">
              <Copy />
            </IconButton>
          </StateCaption>
          <StateCaption label="pressed">
            <IconButton label="Toggle sidebar" pressed>
              <PanelLeft />
            </IconButton>
          </StateCaption>
          <StateCaption label="expanded">
            <IconButton label="Menu" aria-haspopup="menu" aria-expanded>
              <MoreHorizontal />
            </IconButton>
          </StateCaption>
          <StateCaption label="disabled">
            <IconButton label="Copy" disabled>
              <Copy />
            </IconButton>
          </StateCaption>
          <StateCaption label="stale">
            <IconButton label="Last known state" stale>
              <Copy />
            </IconButton>
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="tones" className="gap-4">
          <StateCaption label="default">
            <IconButton label="Refresh" data-preview-hover="">
              <RefreshCw />
            </IconButton>
          </StateCaption>
          <div className="rounded-control bg-sidebar p-1">
            <StateCaption label="sidebar">
              <IconButton
                label="New session"
                tone="sidebar"
                data-preview-hover=""
              >
                <Plus />
              </IconButton>
            </StateCaption>
          </div>
          <div className="flex gap-1 rounded-control bg-sidebar py-1 pr-1 pl-2">
            <StateCaption label="rail · current + marker">
              <IconButton label="Inbox" size={32} tone="sidebar" current marker>
                <Inbox />
              </IconButton>
            </StateCaption>
            <StateCaption label="rail · idle">
              <IconButton label="Folders" size={32} tone="sidebar" marker>
                <Folder />
              </IconButton>
            </StateCaption>
          </div>
          <StateCaption label="danger">
            <IconButton label="Remove" tone="danger" data-preview-hover="">
              <Trash2 />
            </IconButton>
          </StateCaption>
          <StateCaption label="round">
            <IconButton label="Collapse" shape="round" data-preview-hover="">
              <ChevronDown />
            </IconButton>
          </StateCaption>
          <StateCaption label="32 · floating launcher">
            <IconButton
              label="Open assistant"
              size={32}
              shape="round"
              surface="floating"
              className="text-foreground"
            >
              <Sparkles />
            </IconButton>
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="primary" className="gap-4">
          <StateCaption label="ready">
            <IconButton label="Send message" primary shape="round">
              <ArrowUp />
            </IconButton>
          </StateCaption>
          <StateCaption label="idle (disabled)">
            <IconButton label="Send message" primary shape="round" disabled>
              <ArrowUp />
            </IconButton>
          </StateCaption>
          <StateCaption label="queue">
            <IconButton label="Queue message" primary shape="round">
              <ListEnd />
            </IconButton>
          </StateCaption>
        </SpecimenRow>
      </Specimen>
      <Specimen title="Chip" source="shared/ui/chip.tsx">
        <SpecimenRow label="md (h-7)" className="gap-1">
          <Chip icon={<Bot />}>
            <span>Sample model</span>
            <ChevronDown />
          </Chip>
          <Chip icon={<Folder />} data-preview-hover="">
            <span>sample-project</span>
          </Chip>
          <Chip icon={<Folder />} data-preview-focus="">
            <span>focused</span>
          </Chip>
          <Chip selected>
            <span>Selected</span>
          </Chip>
          <Chip disabled>
            <span>Disabled</span>
          </Chip>
          <Chip data-state="open" icon={<Folder />}>
            <span>Open picker</span>
          </Chip>
          <Chip data-preview-active="">
            <span>Active</span>
          </Chip>
        </SpecimenRow>
        <SpecimenRow label="asChild (static)" className="gap-1">
          <Chip asChild size="sm">
            <span tabIndex={0}>82%</span>
          </Chip>
        </SpecimenRow>
        <SpecimenRow label="sm (h-6)" className="gap-1">
          <Chip size="sm" icon={<Folder />}>
            <span>a-very-long-folder-name-that-truncates-inside-the-chip</span>
          </Chip>
          <Chip size="sm" pressed={false}>
            <span>Toggle off</span>
          </Chip>
          <Chip size="sm" pressed>
            <span>Toggle on</span>
          </Chip>
        </SpecimenRow>
      </Specimen>
      <Specimen title="Attachment" source="shared/ui/attachment.tsx">
        <SpecimenRow label="Images · sm" className="items-end gap-3 pt-2">
          <StateCaption label="Ready">
            <Attachment
              layout="tile"
              name="screenshot.png"
              detail="182 KB"
              src={SAMPLE_IMAGE}
              onOpen={() => undefined}
              onRemove={() => undefined}
            />
          </StateCaption>
          <StateCaption label="Uploading">
            <Attachment
              layout="tile"
              name="uploading.png"
              src={SAMPLE_IMAGE}
              status="uploading"
              onRemove={() => undefined}
            />
          </StateCaption>
          <StateCaption label="Failed">
            <Attachment
              layout="tile"
              name="broken.png"
              detail="Could not attach broken.png"
              src={SAMPLE_IMAGE}
              status="failed"
              onRemove={() => undefined}
            />
          </StateCaption>
          <StateCaption label="No preview">
            <Attachment
              layout="tile"
              name="missing.png"
              detail="Preview unavailable"
            />
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="Images · md" className="gap-3">
          <StateCaption label="Opens preview">
            <Attachment
              layout="tile"
              name="screenshot.png"
              detail="182 KB"
              size="md"
              src={SAMPLE_IMAGE}
              onOpen={() => undefined}
            />
          </StateCaption>
        </SpecimenRow>
        <SpecimenRow label="Files · sm / md" className="items-end gap-3 pt-2">
          <StateCaption label="Ready">
            <Attachment
              layout="tile"
              name="brief.pdf"
              kind="file"
              detail="1.2 MB"
              onRemove={() => undefined}
            />
          </StateCaption>
          <StateCaption label="Uploading">
            <Attachment
              layout="tile"
              name="archive.zip"
              kind="file"
              status="uploading"
            />
          </StateCaption>
          <StateCaption label="Failed">
            <Attachment
              layout="tile"
              name="notes.txt"
              kind="file"
              detail="Could not attach notes.txt"
              status="failed"
            />
          </StateCaption>
          <StateCaption label="File actions">
            <Attachment
              layout="tile"
              name="report.csv"
              kind="file"
              detail="48 KB"
              size="md"
              menu={sampleFileMenu}
            />
          </StateCaption>
        </SpecimenRow>
      </Specimen>
      <Specimen title="Attachment inline" source="shared/ui/attachment.tsx">
        <SpecimenRow label="Images" className="gap-3">
          <Attachment
            layout="inline"
            name="image.png"
            detail="13 KB"
            src={SAMPLE_IMAGE}
          />
          <Attachment layout="inline" name="uploading.png" status="uploading" />
          <Attachment
            layout="inline"
            name="broken.png"
            detail="Not attached"
            status="failed"
          />
          <Attachment layout="inline" name="missing.png" detail="26 KB" />
          <Attachment
            layout="inline"
            name="notes.ts:12"
            label="Code comment"
            icon={<MessageSquare />}
          />
          <Attachment
            layout="inline"
            name="remove.png"
            src={SAMPLE_IMAGE}
            onRemove={() => {}}
          />
        </SpecimenRow>
        <SpecimenRow label="Files" className="gap-3">
          <Attachment
            layout="inline"
            name="brief.pdf"
            kind="file"
            detail="1.2 MB"
          />
          <Attachment
            layout="inline"
            name="index.ts"
            kind="file"
            detail="4 KB"
          />
          <Attachment
            layout="inline"
            name="logs.zip"
            kind="file"
            detail="8.4 MB"
          />
          <Attachment
            layout="inline"
            name="report.csv"
            kind="file"
            detail="48 KB"
            menu={sampleFileMenu}
          />
        </SpecimenRow>
        <SpecimenRow label="Opens in history">
          <p className="text-sm leading-6">
            Look at{' '}
            <Attachment
              layout="inline"
              name="image.png"
              detail="13 KB"
              src={SAMPLE_IMAGE}
              onOpen={() => undefined}
              className="mx-0.5"
            />{' '}
            and compare it with the previous build.
          </p>
        </SpecimenRow>
      </Specimen>
      <Specimen title="AddTile" source="shared/ui/add-tile.tsx">
        <SpecimenRow label="rest · hover · focus · disabled" className="gap-4">
          <AddTile
            title="Add first step"
            description="A check, an agent, an approval or an action"
            className="w-64"
          />
          <AddTile
            title="Add first step"
            description="Hover"
            data-preview-hover=""
            className="w-64"
          />
          <AddTile
            title="Add a list"
            icon={ListPlus}
            data-preview-focus=""
            className="w-64"
          />
          <AddTile title="Add first step" disabled className="w-64" />
        </SpecimenRow>
      </Specimen>
    </CatalogSection>
  );
}

const meta = {
  title: 'Catalog/Actions',
  component: ActionsSection,
} satisfies Meta<typeof ActionsSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
