import { Text } from '@/shared/ui/text';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { PanelStrip } from '@/shared/ui/panel';
import { ListGroup } from '@/shared/ui/list-group';
import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { HiddenFeatureNotice } from '@/features/feature-visibility/hidden-feature-notice';
import { useFeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  SettingsWindowBody,
  SettingsWindowContent,
  SettingsWindowNav,
} from '@/shared/ui/settings-window';
import { EmptyState } from '@/shared/ui/empty-state';
import { IconButton } from '@/shared/ui/icon-button';
import { NavItem } from '@/shared/ui/nav-list';
import { SearchField } from '@/shared/ui/search-field';
import { SectionLabel } from '@/shared/ui/section-label';
import { SettingsDrawerHost } from './settings-drawer';
import { useSettingsDrawer } from './use-settings-drawer';
import {
  matchesSettingsPage,
  settingsPages,
  type SettingsPage,
} from './settings-pages';

export type { SettingsPage } from './settings-pages';
export { AboutSettings } from './about-settings';
export { AppearanceSettings } from './appearance-settings';
export { DataSettings } from './data-settings';
export { DefaultsSettings } from './defaults-settings';
export { FeaturesSettings } from './features-settings';
export { NotificationsSettings } from './notifications-settings';
export { SharingSettings } from './sharing-settings';
export { GeneralSettings } from './general-settings';
export { KeyboardShortcutsSettings } from './keyboard-shortcuts-settings';

type Props = {
  page: SettingsPage;
  onPageChange: (page: SettingsPage) => void;
  onOpenChange: (open: boolean) => void;
  fallbackFocus?: RefObject<HTMLElement | null>;
  multipleComputers?: boolean;
  children: (
    page: SettingsPage,
    onBusyChange: (busy: boolean) => void,
  ) => ReactNode;
};

export function Settings({
  page,
  onPageChange,
  onOpenChange,
  fallbackFocus,
  multipleComputers = false,
  children,
}: Props) {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [drawerElement, setDrawerElement] = useState<HTMLDivElement | null>(
    null,
  );
  const { activeDrawer, registerDrawer } = useSettingsDrawer();
  const [returnFocus] = useState(() =>
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const search = useRef<HTMLInputElement>(null);
  const isAreaVisible = useFeatureVisibility();
  const switchesComputers = (entry: (typeof settingsPages)[number]) =>
    entry.id === 'computers' && multipleComputers;
  const shownPages = settingsPages.filter(
    entry => isAreaVisible(entry.area) || switchesComputers(entry),
  );
  const visible = shownPages.filter(entry => matchesSettingsPage(entry, query));
  const groups = [...new Set(shownPages.map(entry => entry.group))];
  const searching = query.trim().length > 0 && !busy;
  const selectPage = (next: SettingsPage) => {
    setQuery('');
    onPageChange(next);
  };
  const current = settingsPages.find(entry => entry.id === page)!;
  return (
    <Dialog
      open
      onOpenChange={open => {
        if (!busy) onOpenChange(open);
      }}
    >
      <SettingsWindowContent
        ref={setDrawerElement}
        aria-describedby="settings-description"
        onCloseAutoFocus={event => {
          const target = returnFocus?.isConnected
            ? returnFocus
            : fallbackFocus?.current;
          if (!target?.isConnected) return;
          event.preventDefault();
          target.focus();
        }}
        onEscapeKeyDown={event => {
          if (activeDrawer.current) {
            event.preventDefault();
            activeDrawer.current.close();
          } else if (query && document.activeElement === search.current) {
            event.preventDefault();
            setQuery('');
          }
        }}
        onKeyDown={event => {
          if (
            event.key === '/' &&
            !(event.target instanceof HTMLInputElement) &&
            !(event.target instanceof HTMLTextAreaElement)
          ) {
            event.preventDefault();
            search.current?.focus();
          }
        }}
      >
        <DialogTitle visuallyHidden>Settings</DialogTitle>
        <DialogDescription id="settings-description" visuallyHidden>
          Nesvo settings for this desktop.
        </DialogDescription>
        <SettingsWindowNav
          label="Settings sections"
          search={
            <SearchField
              ref={search}
              aria-label="Search settings"
              placeholder="Search"
              shortcut="/"
              value={query}
              disabled={busy}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && visible[0] && !busy) {
                  event.preventDefault();
                  selectPage(visible[0].id);
                }
              }}
              containerClassName="mb-1.5"
            />
          }
        >
          {groups.map(group => (
            <div key={group || 'main'} className="flex shrink-0 flex-col">
              {group && (
                <SectionLabel inset as="p" className="mt-1">
                  {group}
                </SectionLabel>
              )}
              {shownPages
                .filter(entry => entry.group === group)
                .map(entry => (
                  <NavItem
                    key={entry.id}
                    icon={<entry.icon aria-hidden="true" />}
                    selected={!searching && entry.id === page}
                    disabled={busy && entry.id !== page}
                    onClick={() => selectPage(entry.id)}
                  >
                    {entry.label}
                  </NavItem>
                ))}
            </div>
          ))}
        </SettingsWindowNav>
        <div className="flex min-w-0 flex-1 flex-col">
          <PanelStrip
            as="header"
            className="flex h-10 items-center gap-2 py-0 pr-2 pl-4"
          >
            <Breadcrumb
              aria-label="Settings breadcrumb"
              className="min-w-0 flex-1"
            >
              <BreadcrumbList>
                <BreadcrumbItem>
                  <Text tone="muted">Settings</Text>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>
                    {searching ? 'Search results' : current.label}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <DialogClose asChild>
              <IconButton
                label="Close settings"
                tooltip={false}
                disabled={busy}
              >
                <X />
              </IconButton>
            </DialogClose>
          </PanelStrip>
          <SettingsWindowBody
            hidden={searching}
            key={page}
            label={current.label}
            wide={current.wide}
          >
            <SettingsDrawerHost
              element={drawerElement}
              register={registerDrawer}
            >
              <HiddenFeatureNotice
                areas={switchesComputers(current) ? [] : [current.area]}
                className="mb-4"
              />
              {children(page, setBusy)}
            </SettingsDrawerHost>
          </SettingsWindowBody>
          <SettingsWindowBody
            hidden={!searching}
            label="Settings search results"
          >
            {visible.length ? (
              <ListGroup
                as="nav"
                aria-label="Matching settings"
                className="flex flex-col gap-0.5"
              >
                {visible.map(entry => (
                  <NavItem
                    key={entry.id}
                    icon={<entry.icon aria-hidden="true" />}
                    trailing={<ChevronRight aria-hidden="true" />}
                    onClick={() => selectPage(entry.id)}
                  >
                    {entry.label}
                  </NavItem>
                ))}
              </ListGroup>
            ) : (
              <EmptyState
                size="sm"
                icon={Search}
                title="No matching settings"
                description="Try a page name or another keyword."
              />
            )}
          </SettingsWindowBody>
        </div>
      </SettingsWindowContent>
    </Dialog>
  );
}
