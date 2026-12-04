import type { Meta, StoryObj } from '@storybook/react-vite';
import { ListGroup } from '@/shared/ui/list-group';
import { useState } from 'react';
import {
  Bot,
  ChevronDown,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/shared/ui/context-menu';
import type { PanelKind } from '@/shared/lib/use-panel-width';
import { Button } from '@/shared/ui/button';
import { Chip } from '@/shared/ui/chip';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { HelperText } from '@/shared/ui/helper-text';
import { SectionLabel } from '@/shared/ui/section-label';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { DisabledHint } from '@/shared/ui/disabled-hint';
import {
  Dialog,
  DialogCancel,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { IconButton } from '@/shared/ui/icon-button';
import { KeyCombo } from '@/shared/ui/kbd';
import { SearchField } from '@/shared/ui/search-field';
import { listboxOptionId } from '@/shared/ui/listbox-option-id';
import { Combobox, Listbox, type ListboxOption } from '@/shared/ui/listbox';
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/ui/popover';
import { StatusMessage } from '@/shared/ui/status-message';
import { PanelBody } from '@/shared/ui/panel';
import {
  SidePanel,
  SidePanelFooter,
  SidePanelHeader,
} from '@/shared/ui/side-panel';
import {
  Hint,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/ui/tooltip';
import { CatalogSection, Specimen, StateCaption } from './specimen';

const MODEL_OPTIONS: ListboxOption<string>[] = [
  {
    value: 'large',
    label: 'Sample large model',
    description: 'Slower, more thorough',
    group: 'Provider A',
    icon: <Bot />,
    trailing: <KeyCombo keys="1" />,
    keywords: 'recommended',
    ariaLabel: 'Sample large model, recommended',
    attributes: { 'data-sample-model': 'large' },
  },
  {
    value: 'small',
    label: 'Sample small model',
    description: 'Faster replies',
    group: 'Provider A',
  },
  {
    value: 'default',
    label: 'Sample default',
    group: 'Provider B',
    description: (
      <span>
        Uses the project's <strong>recommended model</strong>.
      </span>
    ),
    wrapDescription: true,
    hint: 'Use the provider default',
  },
  {
    value: 'locked',
    label: 'Unavailable sample',
    group: 'Provider B',
    disabled: true,
  },
];

function LiveMenu() {
  const [wrap, setWrap] = useState(true);
  const [density, setDensity] = useState('compact');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label="Open sample menu">
          <MoreHorizontal />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>Sample menu</DropdownMenuLabel>
        <DropdownMenuItem disabled>Duplicate</DropdownMenuItem>
        <DropdownMenuItem>
          <Pencil />
          Rename
          <DropdownMenuShortcut>F2</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuCheckboxItem
          checked={wrap}
          onCheckedChange={value => setWrap(value === true)}
        >
          Wrap lines
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={density} onValueChange={setDensity}>
          <DropdownMenuRadioItem value="compact">Compact</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="comfortable">
            Comfortable
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PickerSpecimens() {
  const [model, setModel] = useState('large');
  const [preview, setPreview] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const listId = 'catalog-external-models';
  const label =
    MODEL_OPTIONS.find(option => option.value === model)?.label ?? 'Model';
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <StateCaption label="Listbox · searchable, keyboard: ↑ ↓ Home End Enter">
        <div className="h-64 w-72 overflow-hidden rounded-surface border bg-popover">
          <Listbox
            label="Models"
            searchable
            options={MODEL_OPTIONS}
            value={model}
            onSelect={setModel}
          />
        </div>
      </StateCaption>
      <StateCaption label="Listbox · highlighted option reported beside it">
        <div className="flex h-40 w-80 overflow-hidden rounded-surface border bg-popover">
          <Listbox
            label="Models (preview)"
            inlineDescriptions
            options={MODEL_OPTIONS}
            value={model}
            onSelect={setModel}
            onActiveChange={setPreview}
            className="flex-1"
          />
          <p className="helper-text w-28 shrink-0 border-l p-3">
            {MODEL_OPTIONS.find(option => option.value === preview)?.label ??
              'None'}
          </p>
        </div>
      </StateCaption>
      <StateCaption label="Listbox · controlled query and active option">
        <div className="w-full max-w-80 rounded-surface border bg-popover p-1">
          <SearchField
            role="combobox"
            aria-label="Filter sample models"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={
              active === null ? undefined : listboxOptionId(listId, active)
            }
            value={query}
            onChange={event => setQuery(event.target.value)}
            onClear={() => setQuery('')}
            onKeyDown={event => {
              if (event.key === 'Enter' && active) {
                event.preventDefault();
                setModel(active);
              }
            }}
          />
          <Listbox
            id={listId}
            label="Filtered sample models"
            options={MODEL_OPTIONS}
            value={null}
            query={query}
            onQueryChange={setQuery}
            active={active}
            onActiveChange={setActive}
            onSelect={setModel}
            emptyText="No matching models"
            className="h-44"
          />
        </div>
      </StateCaption>
      <StateCaption label="Combobox">
        <Combobox
          label="Models"
          searchLabel="Filter by model"
          searchPlaceholder="Search models"
          options={MODEL_OPTIONS}
          value={model}
          onSelect={setModel}
          trigger={
            <Chip icon={<Bot />}>
              <span>{label}</span>
              <ChevronDown />
            </Chip>
          }
        />
      </StateCaption>
      <StateCaption label="ChipPicker">
        <ChipPicker
          label="Sample workflow"
          hint="Run this task through a workflow"
          trigger={
            <Chip icon={<Bot />}>
              <span>{label}</span>
            </Chip>
          }
          header={<SectionLabel>Workflow</SectionLabel>}
          footer={<HelperText>Reads .agents/workflows</HelperText>}
        >
          <Listbox
            label="Sample workflows"
            options={MODEL_OPTIONS}
            value={model}
            onSelect={setModel}
          />
        </ChipPicker>
      </StateCaption>
      <StateCaption label="ChipPicker columns">
        <ChipPicker
          label="Sample model"
          side="bottom"
          size="lg"
          trigger={
            <Chip size="sm" icon={<Bot />}>
              <span>{label}</span>
            </Chip>
          }
          start={<HelperText className="w-16 p-1">Provider</HelperText>}
          end={<HelperText className="w-24 p-2">Reasoning</HelperText>}
          className="p-0"
        >
          <Listbox
            label="Sample models"
            searchable
            options={MODEL_OPTIONS}
            value={model}
            onSelect={setModel}
          />
        </ChipPicker>
      </StateCaption>
    </div>
  );
}

const SAMPLE_CONFIRM_DELAY_MS = 900;

function ConfirmSpecimens() {
  const [open, setOpen] = useState<'destructive' | 'default' | null>(null);
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => setOpen('destructive')}
      >
        Remove sample computer
      </Button>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => setOpen('default')}
      >
        Confirm sample action
      </Button>
      <ConfirmDialog
        open={open === 'destructive'}
        onOpenChange={next => setOpen(next ? 'destructive' : null)}
        title="Remove sample computer?"
        description="Nesvo forgets this computer. Work on it keeps running."
        confirmLabel="Remove computer"
        pendingLabel="Removing…"
        onConfirm={() =>
          new Promise(resolve =>
            window.setTimeout(resolve, SAMPLE_CONFIRM_DELAY_MS),
          )
        }
      />
      <ConfirmDialog
        open={open === 'default'}
        onOpenChange={next => {
          if (!next) setFailed(false);
          setOpen(next ? 'default' : null);
        }}
        tone="default"
        title="Start the sample run now?"
        description="The run starts outside its schedule."
        confirmLabel={failed ? 'Try again' : 'Run now'}
        onConfirm={() => {
          if (failed) return true;
          setFailed(true);
          return false;
        }}
      >
        {failed && (
          <StatusMessage tone="error">
            The sample run failed to start.
          </StatusMessage>
        )}
      </ConfirmDialog>
    </div>
  );
}

const PANEL_KINDS = [
  'files-tree',
  'files-editor',
  'child-work',
  'diff',
  'changes',
  'skills',
  'pull-request',
  'pull-request-review',
  'inspector',
  'details',
  'context',
  'terminal',
  'automation',
  'automation-editor',
  'assistant',
] as const satisfies readonly PanelKind[];

function PopoverSpecimens() {
  const [anchored, setAnchored] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline">default (288)</Button>
        </PopoverTrigger>
        <PopoverContent align="start">
          <p className="p-1 text-ui">Sample default popover</p>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline">md</Button>
        </PopoverTrigger>
        <PopoverContent size="md" padding="sm" align="start">
          <p className="p-1 text-ui">Sample md popover</p>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline">lg · scroll</Button>
        </PopoverTrigger>
        <PopoverContent size="lg" padding="md" scroll align="start">
          <ListGroup as="ol">
            {Array.from({ length: 30 }, (_, index) => (
              <li key={index} className="px-2 py-1 text-ui">
                Result {index + 1}
              </li>
            ))}
          </ListGroup>
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline">trigger</Button>
        </PopoverTrigger>
        <PopoverContent size="trigger" padding="none" align="start" quiet>
          <p className="p-2 text-ui">Trigger width</p>
        </PopoverContent>
      </Popover>
      <Popover open={anchored} onOpenChange={setAnchored}>
        <PopoverAnchor asChild>
          <Button
            variant="outline"
            aria-haspopup="dialog"
            aria-expanded={anchored}
            onClick={() => setAnchored(open => !open)}
          >
            Anchored
          </Button>
        </PopoverAnchor>
        <PopoverContent>Positioned at the anchor.</PopoverContent>
      </Popover>
    </div>
  );
}

function AlertDialogSpecimen() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Open alert dialog
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <DialogHeader>
            <AlertDialogTitle>Cancel sample upload?</AlertDialogTitle>
            <AlertDialogDescription>
              Uploaded parts will be removed.
            </AlertDialogDescription>
          </DialogHeader>
          <DialogFooter>
            <AlertDialogCancel>Keep uploading</AlertDialogCancel>
            <Button
              variant="destructive"
              size="lg"
              onClick={() => setOpen(false)}
            >
              Cancel upload
            </Button>
          </DialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function OverlaysSection() {
  const [panelKind, setPanelKind] = useState<PanelKind | null>(null);
  const closeSidePanel = () => setPanelKind(null);
  return (
    <CatalogSection
      id="overlays"
      title="Overlays"
      description="Tooltips, popovers, menus, pickers, and dialogs. Menus, Select and Listbox share one item spec: 28px, 13px text, control radius, accent highlight."
    >
      <Specimen title="Tooltip" source="shared/ui/tooltip.tsx">
        <TooltipProvider>
          <div className="flex flex-wrap items-center gap-3">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline">Label tooltip</Button>
              </TooltipTrigger>
              <TooltipContent side="top" hideWhenDetached>
                Copy path
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton label="Toggle sidebar" tooltip={false}>
                  <PanelLeft />
                </IconButton>
              </TooltipTrigger>
              <TooltipContent side="bottom" shortcut="Ctrl B" hideWhenDetached>
                Toggle sidebar
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost">Panel tooltip</Button>
              </TooltipTrigger>
              <TooltipContent
                side="right"
                panel
                className="w-56"
                hideWhenDetached
              >
                Panel tooltips hold a short explanation, such as when a sample
                limit resets.
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="flex flex-wrap gap-2">
            <Hint label="Hint on top">
              <Button variant="quiet">top (default)</Button>
            </Hint>
            <Hint side="right" label="Hint on right">
              <Button variant="quiet">right</Button>
            </Hint>
            <Hint side="bottom" label="Hint on bottom">
              <Button variant="quiet">bottom</Button>
            </Hint>
          </div>
        </TooltipProvider>
        <p className="helper-text">
          Hover any IconButton for its label · <KeyCombo keys="Tab" /> focus
          shows it, programmatic focus does not
        </p>
      </Specimen>
      <Specimen title="DisabledHint" source="shared/ui/disabled-hint.tsx">
        <div className="flex flex-wrap items-center gap-2">
          <DisabledHint reason="Connect the computer to create a workflow.">
            <Button variant="ghost" disabled>
              New workflow
            </Button>
          </DisabledHint>
          <DisabledHint reason="" hint="Starts the automation once">
            <Button variant="secondary">Run now</Button>
          </DisabledHint>
        </div>
      </Specimen>
      <Specimen title="Popover" source="surface glass · solid">
        <PopoverSpecimens />
      </Specimen>
      <Specimen title="DropdownMenu" source="shared/ui/dropdown-menu.tsx">
        <LiveMenu />
      </Specimen>
      <Specimen title="ContextMenu" source="shared/ui/context-menu.tsx">
        <ContextMenu modal={false}>
          <ContextMenuTrigger asChild>
            <Button
              variant="outline"
              aria-haspopup="menu"
              aria-keyshortcuts="Shift+F10"
            >
              Right-click or press Shift+F10
            </Button>
          </ContextMenuTrigger>
          <ContextMenuContent aria-label="Sample row actions">
            <ContextMenuItem>
              <Pencil />
              Rename
            </ContextMenuItem>
            <ContextMenuItem disabled>Duplicate</ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem destructive>
              <Trash2 />
              Delete
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      </Specimen>
      <Specimen title="Listbox and Combobox" source="shared/ui/listbox.tsx">
        <PickerSpecimens />
      </Specimen>
      <Specimen title="AlertDialog" source="shared/ui/alert-dialog.tsx">
        <AlertDialogSpecimen />
      </Specimen>
      <Specimen title="ConfirmDialog" source="shared/ui/confirm-dialog.tsx">
        <ConfirmSpecimens />
      </Specimen>
      <Specimen title="Dialog" source="shared/ui/dialog.tsx">
        <div className="flex flex-wrap items-center gap-2">
          {(['sm', 'md', 'lg', 'xl'] as const).map(size => (
            <Dialog key={size}>
              <DialogTrigger asChild>
                <Button variant="outline">Open {size}</Button>
              </DialogTrigger>
              <DialogContent
                size={size}
                placement="center"
                surface={size === 'xl' ? 'panel' : 'card'}
              >
                <DialogHeader>
                  <DialogTitle size={size === 'sm' ? 'sm' : 'md'}>
                    Sample editor
                  </DialogTitle>
                  <DialogDescription>
                    Review your changes before saving.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <DialogCancel />
                  </DialogClose>
                  <DialogClose asChild>
                    <Button size="lg">Save</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ))}
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open top</Button>
            </DialogTrigger>
            <DialogContent placement="top">
              <DialogTitle visuallyHidden>Sample top dialog</DialogTitle>
              <DialogDescription visuallyHidden>
                Escape returns to the catalog.
              </DialogDescription>
              <p className="p-4 pr-12 text-ui">Sample top dialog</p>
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open fullscreen</Button>
            </DialogTrigger>
            <DialogContent placement="fullscreen">
              <DialogTitle visuallyHidden>Sample fullscreen dialog</DialogTitle>
              <DialogDescription visuallyHidden>
                Escape returns to the catalog.
              </DialogDescription>
              <p className="p-4 pr-12 text-ui">Sample fullscreen dialog</p>
            </DialogContent>
          </Dialog>
          {([true, 'body'] as const).map(scroll => (
            <Dialog key={String(scroll)}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  {scroll === 'body'
                    ? 'Open scrolling body'
                    : 'Open scrolling dialog'}
                </Button>
              </DialogTrigger>
              <DialogContent
                scroll={scroll}
                className={scroll === 'body' ? 'flex flex-col' : undefined}
              >
                <DialogHeader>
                  <DialogTitle>Sample activity</DialogTitle>
                  <DialogDescription>
                    Review the recent activity.
                  </DialogDescription>
                </DialogHeader>
                <PanelBody
                  className={scroll === true ? 'overflow-visible' : undefined}
                >
                  <ListGroup as="ol">
                    {Array.from({ length: 36 }, (_, index) => (
                      <li key={index} className="py-2 text-ui">
                        Completed step {index + 1}
                      </li>
                    ))}
                  </ListGroup>
                </PanelBody>
                <DialogFooter showCloseButton />
              </DialogContent>
            </Dialog>
          ))}
        </div>
      </Specimen>
      <Specimen title="SidePanel" source="shared/ui/side-panel.tsx">
        <div className="relative flex min-h-40 overflow-hidden border">
          <div className="flex flex-1 flex-wrap content-start gap-2 p-3">
            {PANEL_KINDS.map(kind => (
              <Button
                key={kind}
                variant="outline"
                onClick={() => setPanelKind(kind)}
              >
                {kind}
              </Button>
            ))}
          </div>
          {panelKind && (
            <SidePanel
              key={panelKind}
              kind={panelKind}
              resizeLabel="Resize sample side panel"
              aria-label="Sample side panel"
              focusOnOpen
              onEscape={closeSidePanel}
            >
              <SidePanelHeader
                title={panelKind}
                closeLabel="Close side panel"
                onClose={closeSidePanel}
              />
              <PanelBody className="p-3 text-ui">Body content.</PanelBody>
              <SidePanelFooter label="Side panel actions">
                <Button variant="ghost" onClick={closeSidePanel}>
                  Done
                </Button>
              </SidePanelFooter>
            </SidePanel>
          )}
        </div>
      </Specimen>
    </CatalogSection>
  );
}

const meta = {
  title: 'Catalog/Overlays',
  component: OverlaysSection,
} satisfies Meta<typeof OverlaysSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
