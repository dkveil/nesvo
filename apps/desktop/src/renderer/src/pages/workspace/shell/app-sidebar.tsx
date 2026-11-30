import { Separator } from '@/shared/ui/separator';
import { AutonomyIndicator } from '@/features/computer-autonomy/autonomy-indicator';
import type { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { NavigationRail } from '@/widgets/navigation-rail';
import { SessionSidebar } from '@/widgets/session-sidebar';
import { BrandWordmark } from '@/shared/ui/brand-wordmark';
import { ProviderUsage } from '@/widgets/provider-rail';
import type { SettingsPage } from '@/widgets/settings';
import { cn } from '@/shared/lib/cn';
import { SidebarResizer } from '../sidebar-resizer';
import { clampSidebarWidth } from '../sidebar-width';
import type {
  Dispatch,
  SetStateAction,
  ReactElement,
  ComponentProps,
} from 'react';
import type { WorkspaceUsageProps } from '@/pages/workspace/model/types';

type AppSidebarProps = {
  multipleComputers: boolean;
  sidebarOpen: boolean;
  macWindowed: boolean;
  sidebarToggleButton: ReactElement;
  sidebarProps: ComponentProps<typeof SessionSidebar> & {
    automations: boolean;
    automationsAvailable: boolean;
  };
  costsView: boolean;
  openCosts: () => void;
  computerAutonomy: ReturnType<typeof useComputerAutonomy>;
  selectedHostId: string;
  setAccountSettingsHostId: Dispatch<SetStateAction<string | undefined>>;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  usageProps: WorkspaceUsageProps;
  sidebarShown: boolean;
  visibleSidebarWidth: number;
  readBranch:
    | ((
        hostId: string,
        directory: string,
      ) => Promise<
        | { kind: 'branch'; name: string }
        | { kind: 'detached'; sha: string }
        | { kind: 'none' }
      >)
    | undefined;
  setSidebarWidth: Dispatch<SetStateAction<number>>;
  viewportWidth: number;
};

export function AppSidebar({
  multipleComputers,
  sidebarOpen,
  macWindowed,
  sidebarToggleButton,
  sidebarProps,
  costsView,
  openCosts,
  computerAutonomy,
  selectedHostId,
  setAccountSettingsHostId,
  setSettingsPage,
  usageProps,
  sidebarShown,
  visibleSidebarWidth,
  readBranch,
  setSidebarWidth,
  viewportWidth,
}: AppSidebarProps) {
  return (
    <>
      {' '}
      <div className="hidden h-full shrink-0 md:flex">
        <NavigationRail
          sidebarOpen={sidebarOpen}
          sidebarToggle={macWindowed ? undefined : sidebarToggleButton}
          dragTopBar={!macWindowed || sidebarOpen}
          pendingActions={sidebarProps.pendingActions}
          inbox={sidebarProps.inbox}
          workflows={sidebarProps.workflows}
          automations={sidebarProps.automations}
          automationsAvailable={sidebarProps.automationsAvailable}
          hostName={sidebarProps.hostName}
          multipleComputers={multipleComputers}
          onCreate={sidebarProps.onCreate}
          onInbox={sidebarProps.onInbox}
          onWorkflows={sidebarProps.onWorkflows}
          onAutomations={sidebarProps.onAutomations}
          pullRequests={sidebarProps.pullRequests}
          onPullRequests={sidebarProps.onPullRequests}
          costs={costsView}
          onCosts={window.nesvo ? openCosts : undefined}
          onSettings={sidebarProps.onSettings}
          onComputers={sidebarProps.onComputers}
          autonomy={
            <AutonomyIndicator
              view={computerAutonomy.view(selectedHostId)}
              computerName={sidebarProps.hostName}
              onOpen={() => {
                setAccountSettingsHostId(selectedHostId);
                setSettingsPage('autonomy');
              }}
            />
          }
          usage={
            <ProviderUsage
              key={`${selectedHostId}/rail`}
              layout="column"
              popoverSide="top"
              {...usageProps}
            />
          }
        />
      </div>
      <aside
        aria-label="Sidebar"
        data-state={sidebarOpen ? 'expanded' : 'collapsed'}
        className={cn(
          'relative hidden w-(--sidebar-extent) shrink-0 bg-sidebar',
          sidebarShown && 'md:block',
        )}
      >
        {sidebarShown && (
          <>
            <div className="h-full overflow-hidden" inert={!sidebarOpen}>
              <div
                className="h-full"
                style={{ width: visibleSidebarWidth - 1 }}
              >
                <SessionSidebar
                  {...sidebarProps}
                  header={
                    macWindowed &&
                    sidebarOpen && (
                      <>
                        <BrandWordmark className="select-none" />
                        {sidebarToggleButton}
                      </>
                    )
                  }
                  navigation="rail"
                  readBranch={readBranch}
                />
              </div>
            </div>
            <Separator
              orientation="vertical"
              className="absolute inset-y-0 right-0 bg-sidebar-border"
            />
            {sidebarOpen && (
              <SidebarResizer
                width={visibleSidebarWidth}
                onResize={width =>
                  setSidebarWidth(clampSidebarWidth(width, viewportWidth))
                }
              />
            )}
          </>
        )}
      </aside>
      {!macWindowed && (
        <div className="pointer-events-none absolute top-0 left-(--rail-width) hidden h-(--shell-topbar-height) items-center pl-(--shell-brand-start) select-none md:flex">
          <BrandWordmark />
        </div>
      )}
    </>
  );
}
