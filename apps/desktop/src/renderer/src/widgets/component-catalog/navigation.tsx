import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { DisclosureChevron } from '@/shared/ui/disclosure-chevron';
import { IssueList } from '@/shared/ui/issue-list';
import { InlineCode } from '@/shared/ui/inline-code';
import { IconTile } from '@/shared/ui/icon-tile';
import { ListGroup } from '@/shared/ui/list-group';
import { CheckRow } from '@/shared/ui/check-row';
import { useState } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronRight,
  Folder,
  Inbox,
  MessageSquare,
  MoreHorizontal,
  Pin,
  Settings2,
  Square,
  Workflow,
  GitBranch,
} from 'lucide-react';
import { DiffStat, FileGlyph } from '@/entities/file-change';
import { StatusIcon } from '@/entities/status';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { IconButton } from '@/shared/ui/icon-button';
import { Input } from '@/shared/ui/input';
import { ListRow, ListRowIcon } from '@/shared/ui/list-row';
import { NavItem, NavList, NavRail } from '@/shared/ui/nav-list';
import { SectionLabel } from '@/shared/ui/section-label';
import { StatusDot } from '@/shared/ui/status-dot';
import { TabPanel, Tabs, TabsRoot } from '@/shared/ui/tabs';
import {
  CatalogSection,
  Specimen,
  SpecimenRow,
  StateCaption,
} from './specimen';

function TabSpecimens() {
  const [tab, setTab] = useState<'summary' | 'timeline' | 'code'>('summary');
  const [files, setFiles] = useState(['app.tsx', 'styles.css', 'readme.md']);
  const [file, setFile] = useState('app.tsx');
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <StateCaption label="underline · sliding indicator">
        <div className="w-full rounded-control border bg-card">
          <TabsRoot value={tab} onChange={setTab}>
            <Tabs
              label="Sample sections"
              keepLabelsVisible
              value={tab}

              options={[
                { value: 'summary', label: 'Summary' },
                { value: 'timeline', label: 'Timeline', count: 12 },
                { value: 'code', label: 'Code', count: 4 },
              ]}
            />
            <TabPanel
              value={tab}
              className="px-3 py-3 text-xs text-muted-foreground"
            >
              Sample {tab} panel.
            </TabPanel>
          </TabsRoot>
        </div>
      </StateCaption>
      <StateCaption label="editor · closable">
        <div className="w-full overflow-hidden rounded-control border">
          <TabsRoot value={file} onChange={setFile}>
            <Tabs
              label="Open files"
              editor
              value={file}

              onClose={value => {
                const next = files.filter(entry => entry !== value);
                setFiles(next.length ? next : ['app.tsx']);
                if (value === file) setFile(next[0] ?? 'app.tsx');
              }}
              options={files.map(name => ({
                value: name,
                label: name,
                icon: <FileGlyph name={name} />,
                closable: true,
              }))}
            />
            <TabPanel
              value={file}
              className="bg-background px-3 py-3 font-mono text-xs text-muted-foreground"
            >
              {file}
            </TabPanel>
          </TabsRoot>
        </div>
      </StateCaption>
    </div>
  );
}

function NavSpecimens() {
  const [page, setPage] = useState('general');
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <StateCaption label="default tone · sm">
        <NavList
          label="Sample settings"
          className="w-52 rounded-control bg-card p-2"
        >
          <NavItem
            icon={<Settings2 />}
            selected={page === 'general'}
            onClick={() => setPage('general')}
          >
            General
          </NavItem>
          <NavItem
            icon={<Folder />}
            selected={page === 'folders'}
            onClick={() => setPage('folders')}
          >
            Folders
          </NavItem>
          <NavItem icon={<Archive />} data-preview-hover="">
            Hover
          </NavItem>
          <NavItem icon={<Archive />} data-preview-focus="">
            Focus
          </NavItem>
          <NavItem icon={<Archive />} disabled>
            Disabled
          </NavItem>
        </NavList>
      </StateCaption>
      <StateCaption label="sidebar tone">
        <NavList
          label="Sample sidebar"
          className="w-52 rounded-control bg-sidebar p-2"
        >
          <NavItem tone="sidebar" icon={<MessageSquare />}>
            Sessions
          </NavItem>
          <NavItem
            tone="sidebar"
            icon={<Inbox />}
            selected
            trailing={<Badge count={3} />}
          >
            Inbox
          </NavItem>
          <NavItem tone="sidebar" icon={<Workflow />} data-preview-hover="">
            Workflows
          </NavItem>
        </NavList>
      </StateCaption>
      <StateCaption label="rail">
        <NavRail
          label="Sample rail"
          className="h-40 gap-1 rounded-control py-2"
        >
          <IconButton
            size={32}
            tone="sidebar"
            tooltipSide="right"
            current
            marker
            label="Inbox"
          >
            <Inbox />
          </IconButton>
          <IconButton
            size={32}
            tone="sidebar"
            tooltipSide="right"
            marker
            label="Workflows"
          >
            <Workflow />
          </IconButton>
        </NavRail>
      </StateCaption>
    </div>
  );
}

function RowSpecimens() {
  const [selected, setSelected] = useState('two');
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <StateCaption label="compact 28px · hover · selected · disabled · actions">
        <div className="w-full space-y-0.5 rounded-control border bg-card p-1">
          {(
            [
              ['one', 'Sample session one'],
              ['two', 'Sample session two'],
              ['three', 'Sample session three'],
            ] as const
          ).map(([id, title]) => (
            <ListRow
              key={id}
              leading={<MessageSquare />}
              title={title}
              trailing="2m"
              selected={selected === id}
              onClick={() => setSelected(id)}
              actions={
                <IconButton label="Row actions" size={20}>
                  <MoreHorizontal />
                </IconButton>
              }
            />
          ))}
          <ListRow
            leading={<Pin />}
            title="Hover preview"
            trailing="1h"
            onClick={() => undefined}
            data-preview-hover=""
          />
          <ListRow
            leading={<Archive />}
            title="Disabled row"
            disabled
            onClick={() => undefined}
          />
        </div>
      </StateCaption>
      <StateCaption label="tree 22px · drop indicators">
        <div className="w-full rounded-control border bg-card p-1">
          <ListRow
            density="tree"
            leading={<ChevronRight />}
            title="src"
            onClick={() => undefined}
          />
          <ListRow
            density="tree"
            level={1}
            leading={<FileGlyph name="app.tsx" />}
            title="app.tsx"
            onClick={() => undefined}
            dropIndicator="before"
          />
          <ListRow
            density="tree"
            level={1}
            leading={<FileGlyph name="styles.css" />}
            title="styles.css"
            selected
            onClick={() => undefined}
          />
          <ListRow
            density="tree"
            level={1}
            leading={<Folder />}
            title="shared (drop inside)"
            onClick={() => undefined}
            dropIndicator="inside"
          />
          <ListRow
            density="tree"
            level={2}
            leading={<FileGlyph name="package.json" />}
            title="package.json"
            onClick={() => undefined}
          />
        </div>
      </StateCaption>
      <StateCaption label="two-line">
        <div className="w-full rounded-control border bg-card p-1">
          <ListRow
            density="two-line"
            leading={<StatusIcon status="success" className="size-3.5" />}
            title="Sample pull request title"
            description="sample/repository #42 · updated 2h ago"
            trailing={<DiffStat additions={128} deletions={14} />}
            onClick={() => undefined}
          />
          <ListRow
            density="two-line"
            leading={<StatusIcon status="pending" className="size-3.5" />}
            title="Another sample change"
            description="sample/repository #41 · draft"
            trailing={<DiffStat additions={6} deletions={2} />}
            selected
            onClick={() => undefined}
          />
        </div>
      </StateCaption>
      <StateCaption label="info-panel · compact · visible open action">
        <div className="w-full rounded-control border border-info-panel-border bg-info-panel p-1">
          <ListRow
            leading={<StatusDot tone="info" variant="spinner" size="md" />}
            title="Sample worker"
            trailing={<span>4m 12s</span>}
            actionsPlacement="visible"
            actions={
              <IconButton size={24} label="Open sample worker">
                <ChevronRight />
              </IconButton>
            }
            onClick={() => undefined}
          />
        </div>
      </StateCaption>
      <StateCaption label="info-panel · two-line sm · actions on hover">
        <div className="w-full rounded-control border border-info-panel-border bg-info-panel p-1">
          <ListRow
            density="two-line"
            size="sm"
            leading={<StatusDot tone="warning" size="md" />}
            title="Sample worker"
            meta={
              <>
                <span className="text-warning-foreground">Needs approval</span>
                <span>12s</span>
              </>
            }
            description="Sample model"
            actions={
              <IconButton size={24} tone="danger" label="Stop sample worker">
                <Square className="fill-current" />
              </IconButton>
            }
            onClick={() => undefined}
          />
        </div>
      </StateCaption>
      <StateCaption label="sidebar tone · sm · heading · meta · overlay actions">
        <div className="w-full space-y-0.5 rounded-control bg-sidebar p-1">
          <ListRow
            tone="sidebar"
            size="sm"
            heading
            leading={<ChevronDown />}
            title="Sample group"
            trailing="3"
            actionsPlacement="overlay"
            actions={
              <IconButton label="Group actions" size={20} tone="sidebar">
                <MoreHorizontal />
              </IconButton>
            }
            onClick={() => undefined}
          />
          {(
            [
              ['one', 'Sample session one', 'now', 'info', 'spinner'],
              ['two', 'Sample session two', '2h', 'success', 'solid'],
              [
                'three',
                'Sample session three',
                'Needs you',
                'warning',
                'solid',
              ],
            ] as const
          ).map(([id, title, time, tone, variant]) => (
            <ListRow
              key={id}
              tone="sidebar"
              density="two-line"
              size="sm"
              level={1}
              leading={<StatusDot size="md" tone={tone} variant={variant} />}
              title={title}
              meta={
                tone === 'warning' ? (
                  <span className="font-medium text-warning-foreground">
                    {time}
                  </span>
                ) : (
                  time
                )
              }
              description="sample-folder · main"
              actionsPlacement="overlay"
              actions={
                <IconButton label="Session actions" size={20} tone="sidebar">
                  <MoreHorizontal />
                </IconButton>
              }
              selected={id === 'two'}
              onClick={() => undefined}
            />
          ))}
          <ListRow
            tone="sidebar"
            density="tree"
            size="sm"
            level={2}
            leading={<ChevronRight />}
            title="Tree row in the sidebar"
            onClick={() => undefined}
          />
        </div>
      </StateCaption>
      <StateCaption label="sidebar · toggle · tooltip · unread · icons · rename">
        <div className="w-full space-y-0.5 rounded-control bg-sidebar p-1">
          <ListRow
            tone="sidebar"
            density="two-line"
            size="sm"
            unread
            leading={<StatusDot size="md" tone="info" variant="spinner" />}
            tooltip="Running · 2m"
            title="Parent session with workers"
            meta="2m"
            description={
              <span className="flex min-w-0 items-center gap-1">
                <span className="min-w-16 shrink truncate">sample-folder</span>
                <ListRowIcon aria-hidden="true">·</ListRowIcon>
                <ListRowIcon>
                  <GitBranch aria-hidden="true" />
                </ListRowIcon>
                <span className="truncate">main</span>
              </span>
            }
            toggle={
              <IconButton
                label="Hide 2 subsessions"
                size={20}
                tone="sidebar"
                aria-expanded
              >
                <ChevronDown />
              </IconButton>
            }
            actionsPlacement="overlay"
            actions={
              <IconButton label="Session actions" size={20} tone="sidebar">
                <MoreHorizontal />
              </IconButton>
            }
            onClick={() => undefined}
          />
          <ListRow
            tone="sidebar"
            density="two-line"
            size="sm"
            leading={<StatusDot size="md" tone="neutral" />}
            title={
              <Input
                variant="ghost"
                data-list-row-title-input=""
                aria-label="Session name"
                defaultValue="Renaming a session"
              />
            }
            description="sample-folder"
          />
        </div>
      </StateCaption>
      <StateCaption label="block · multi-line with decisions">
        <div className="w-full rounded-control border bg-card p-1">
          <ListRow density="block" columns="minmax(0,1fr) auto">
            <div className="min-w-0 space-y-1">
              <Button variant="link" size="inline">
                Sample session
              </Button>
              <p className="line-clamp-2 text-muted-foreground">
                A wrapped summary of the request that needs a decision.
              </p>
              <p className="helper-text">Result · v2 · Pending</p>
            </div>
            <div className="flex items-center gap-1.5 self-center">
              <Button variant="secondary">Accept</Button>
              <Button variant="ghost">Decline</Button>
            </div>
          </ListRow>
        </div>
      </StateCaption>
    </div>
  );
}

function GroupSpecimens() {
  const [checked, setChecked] = useState<[boolean, boolean]>([true, false]);
  const selected = checked.filter(Boolean).length;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <StateCaption label="Divided list · Disclosure state and count">
        <ListGroup aria-label="Sample folders">
          <li>
            <ListRow
              heading
              disclosure="open"
              count={2}
              title="Release work"
              onClick={() => {}}
            />
          </li>
          <li>
            <ListRow density="tree" level={1} title="Review notes" />
          </li>
          <li>
            <ListRow
              heading
              disclosure="closed"
              count={1}
              title="Archived"
              onClick={() => {}}
            />
          </li>
        </ListGroup>
      </StateCaption>
      <StateCaption label="Bordered list · CheckRow states">
        <CheckRow
          title="Select all"
          checked={
            selected === checked.length
              ? true
              : selected
                ? 'indeterminate'
                : false
          }
          onCheckedChange={value =>
            setChecked([value === true, value === true])
          }
          trailing={selected + ' of ' + checked.length + ' selected'}
        />
        <ListGroup variant="bordered" aria-label="Sample sessions">
          <li>
            <CheckRow
              title="Review notes"
              density="two-line"
              description="Inactive for 14 days"
              checked={checked[0]}
              onCheckedChange={value =>
                setChecked([value === true, checked[1]])
              }
            />
          </li>
          <li>
            <CheckRow
              title="Update checklist"
              checked={checked[1]}
              onCheckedChange={value =>
                setChecked([checked[0], value === true])
              }
            />
          </li>
          <li>
            <CheckRow
              title="Running session"
              disabled
              checked={false}
              onCheckedChange={() => {}}
            />
          </li>
        </ListGroup>
      </StateCaption>
    </div>
  );
}

export function NavigationSection() {
  return (
    <CatalogSection
      id="navigation"
      title="Navigation and lists"
      description="Selected state is always data-selected on the styled element, with the ARIA attribute that fits the role: aria-current for navigation, aria-selected for tabs and options, aria-pressed for toggles."
    >
      <Specimen
        title="ListGroup and CheckRow"
        source="list-group.tsx · check-row.tsx"
      >
        <GroupSpecimens />
      </Specimen>
      <Specimen title="Breadcrumb" source="shared/ui/breadcrumb.tsx">
        <Breadcrumb aria-label="Sample project path">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#catalog-navigation">
                Projects
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Button variant="quiet" size="inline">
                  Sample project
                </Button>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Open files</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <Breadcrumb aria-label="Sample settings path">
          <BreadcrumbList>
            <BreadcrumbItem className="text-muted-foreground">
              Settings
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage asChild>
                <h4>Appearance</h4>
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Specimen>
      <Specimen title="ListGroup" source="shared/ui/list-group.tsx">
        <div className="grid gap-3 md:grid-cols-2">
          <ListGroup as="div" role="group" aria-label="Sample items">
            <ListRow title="First item" density="compact" />
            <ListRow
              title="Second item"
              density="compact"
              dropIndicator="after"
            />
          </ListGroup>
          <ListGroup as="ol" aria-label="Sample ordered items">
            <ListRow title="Step one" density="compact" />
            <ListRow title="Step two" density="compact" />
          </ListGroup>
          <ListGroup variant="bordered" aria-label="Sample bordered items">
            <ListRow title="Bordered item" density="compact" />
          </ListGroup>
          <ListGroup as="nav" aria-label="Catalog navigation samples">
            <SectionLabel as="p">Catalog links</SectionLabel>
            <Button asChild size="inline" variant="link">
              <a href="#catalog-domain">Domain components</a>
            </Button>
          </ListGroup>
          <ListGroup as="section" aria-label="Sample controls">
            <SectionLabel as="h2">Sample group</SectionLabel>
            <CheckRow
              density="compact"
              title="Include reports"
              checked={false}
              onCheckedChange={() => undefined}
            />
          </ListGroup>
        </div>
      </Specimen>
      <Specimen
        title="DisclosureChevron"
        source="shared/ui/disclosure-chevron.tsx"
      >
        <SpecimenRow label="collapsed · expanded">
          <DisclosureChevron state="closed" />
          <DisclosureChevron state="open" />
        </SpecimenRow>
      </Specimen>
      <Specimen title="Tabs" source="shared/ui/tabs.tsx">
        <TabSpecimens />
      </Specimen>
      <Specimen title="NavList and NavItem" source="shared/ui/nav-list.tsx">
        <NavSpecimens />
      </Specimen>
      <Specimen title="ListRow" source="shared/ui/list-row.tsx">
        <RowSpecimens />
      </Specimen>
      <Specimen
        title="SectionLabel and Disclosure"
        source="section-label.tsx · disclosure.tsx"
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-control border bg-card p-1">
            <SectionLabel
              inset
              count={2}
              action={
                <IconButton label="Section actions" size={20}>
                  <MoreHorizontal />
                </IconButton>
              }
            >
              Pinned
            </SectionLabel>
            <ListRow
              leading={<Pin />}
              title="Sample pinned session"
              onClick={() => undefined}
            />
            <ListRow
              leading={<Pin />}
              title="Another pinned session"
              onClick={() => undefined}
            />
          </div>
          <div className="space-y-2">
            <SettingsSection title="Flat settings section">
              <SettingsRow
                title="Project folder"
                description={
                  <MiddleTruncatedText
                    className="max-w-48"
                    value="C:/Users/example/development/projects/nesvo/workspaces"
                  />
                }
              />
            </SettingsSection>
            <Disclosure title="Sample details" meta="3" defaultOpen>
              The disclosure body uses muted 12px text and indents under the
              chevron.
            </Disclosure>
            <Disclosure title="Muted disclosure" triggerTone="muted" meta="12">
              Hidden sample content.
            </Disclosure>
            <Disclosure
              mode="native"
              lazyContent
              defaultOpen
              title="Saved version"
              icon={<Pin />}
            >
              Content mounts while open.
            </Disclosure>
            <Disclosure
              mode="native"
              title="Native disclosure with description"
              description="A second muted line previews the collapsed content."
              meta="Pending"
            >
              Rendered with details and summary, so the content stays in the
              document and the open attribute is preserved.
            </Disclosure>
          </div>
        </div>
      </Specimen>
      <Specimen
        title="Inline content and helper text"
        source="icon-tile.tsx · inline-code.tsx · styles.css"
      >
        <div className="flex items-center gap-2">
          <IconTile>
            <Pin />
          </IconTile>
          <div>
            <SectionLabel emphasis as="h4">
              Release notes
            </SectionLabel>
            <p className="helper-text">
              Shared settings are in <InlineCode>profile.yml</InlineCode>.
            </p>
          </div>
        </div>
      </Specimen>
      <Specimen title="IssueList" source="shared/ui/issue-list.tsx">
        <IssueList
          label="Sample validation issues"
          issues={[
            {
              severity: 'error',
              field: 'action',
              message: 'Choose a supported action.',
              line: 3,
              choices: ['Hold', 'Notify'],
            },
            {
              severity: 'warning',
              message: 'This rule does not select a project.',
            },
          ]}
          onSelectLine={() => {}}
        />
      </Specimen>
    </CatalogSection>
  );
}
