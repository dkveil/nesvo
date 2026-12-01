import type { ComponentProps, ReactNode } from 'react';
import { SquarePen } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { shortcutKeys } from '@/shared/lib/keyboard-shortcuts';
import { Badge } from '@/shared/ui/badge';
import { IconButton } from '@/shared/ui/icon-button';
import { Indicator } from '@/shared/ui/indicator';
import { NavRail } from '@/shared/ui/nav-list';
import { TopBar } from '@/shared/ui/top-bar';
import { Hint } from '@/shared/ui/tooltip';
import type { NavigationDestination } from './navigation-destinations';

type Props = {
  sidebarOpen: boolean;
  sidebarToggle?: ReactNode;
  dragTopBar: boolean;
  destinations: NavigationDestination[];
  onCreate: () => void;
  update?: ReactNode;
  usage?: ReactNode;
  autonomy?: ReactNode;
};

type RailButtonProps = Omit<
  ComponentProps<typeof IconButton>,
  'size' | 'tone' | 'current' | 'marker' | 'tooltipSide'
> & { active?: boolean };

function RailButton({ active = false, ...props }: RailButtonProps) {
  return (
    <IconButton
      size={32}
      tone="sidebar"
      tooltipSide="right"
      current={active}
      marker
      {...props}
    />
  );
}

function RailDestination({
  destination,
}: {
  destination: NavigationDestination;
}) {
  const { label, icon, selected, count, countLabel, shortcut, hint } =
    destination;
  const button = (
    <RailButton
      label={label}
      shortcut={shortcut}
      tooltip={!hint}
      active={selected}
      onClick={destination.onSelect}
    >
      {icon}
    </RailButton>
  );
  const marked = count ? (
    <Indicator indicator={<Badge count={count} aria-label={countLabel} />}>
      {button}
    </Indicator>
  ) : (
    button
  );
  return hint ? (
    <Hint label={hint} side="right">
      {marked}
    </Hint>
  ) : (
    marked
  );
}

export function NavigationRail({
  sidebarOpen,
  sidebarToggle,
  dragTopBar,
  destinations,
  onCreate,
  update,
  usage,
  autonomy,
}: Props) {
  const placed = (placement: NavigationDestination['placement']) =>
    destinations
      .filter(destination => destination.placement === placement)
      .map(destination => (
        <RailDestination key={destination.id} destination={destination} />
      ));
  return (
    <NavRail label="Primary" className="pb-2">
      <TopBar centered drag={dragTopBar}>
        {sidebarToggle}
      </TopBar>
      <div className="flex flex-col items-center gap-1">
        <div
          inert={sidebarOpen}
          aria-hidden={sidebarOpen}
          className={cn(
            'grid transition-[grid-template-rows,margin,opacity] duration-slow ease-out',
            sidebarOpen ? '-mb-1 grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr]',
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <RailButton
              label="New session"
              shortcut={shortcutKeys('newSession')}
              onClick={onCreate}
            >
              <SquarePen />
            </RailButton>
          </div>
        </div>
        {placed('primary')}
      </div>
      <div className="min-h-0 flex-1" />
      <div className="flex flex-col items-center gap-1">
        {update}
        {autonomy}
        {usage}
        {placed('footer')}
      </div>
    </NavRail>
  );
}
