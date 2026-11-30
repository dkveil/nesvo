import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';
import { InlineCode } from '@/shared/ui/inline-code';
import { StatusMessage } from '@/shared/ui/status-message';
import {
  isBlockedScenario,
  type Scenario,
  type ScenarioContext,
  type ScenarioFrame,
} from './scenario';

const DEFAULT_FRAME_HEIGHT_PX = 640;
const VIEWPORT_RESERVED_REM = 14;

const frameHeight = (height: number) =>
  `min(${height}px, calc(100vh - ${VIEWPORT_RESERVED_REM}rem))`;

const frameWidths: Record<ScenarioFrame, string> = {
  sidebar: 'w-64',
  rail: 'w-fit',
  chat: 'w-full max-w-3xl',
  panel: 'w-full max-w-md',
  wide: 'w-full',
};

type ScenarioStageProps = {
  scenario: Scenario;
  context: ScenarioContext;
  stacked?: boolean;
};

const ScenarioBody = ({ scenario, context, stacked }: ScenarioStageProps) => {
  const root = useRef<HTMLDivElement>(null);
  const [overlayOpen, setOverlayOpen] = useState(!stacked);
  const rendered = useMemo(
    () => (isBlockedScenario(scenario) ? null : scenario.render(context)),
    [scenario, context],
  );
  useEffect(() => {
    const element = root.current;
    if (!element || !scenario.play || (scenario.overlay && !overlayOpen))
      return;
    const frame = window.requestAnimationFrame(() => {
      void scenario.play?.(element);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [scenario, overlayOpen]);
  if (isBlockedScenario(scenario))
    return (
      <StatusMessage
        variant="notice"
        tone="warning"
        title="Blocked by host coupling"
        data-scenario-blocked={scenario.id}
      >
        {scenario.blocked}
      </StatusMessage>
    );
  if (scenario.overlay && !overlayOpen)
    return (
      <Button variant="outline" size="sm" onClick={() => setOverlayOpen(true)}>
        Open {scenario.name}
      </Button>
    );
  const frame = scenario.frame ?? 'chat';
  return (
    <div
      ref={root}
      data-scenario-frame={scenario.id}
      className={cn(
        'relative flex min-h-0 flex-col overflow-hidden border bg-background',
        frameWidths[frame],
      )}
      style={
        frame === 'rail' && !scenario.height
          ? undefined
          : { height: frameHeight(scenario.height ?? DEFAULT_FRAME_HEIGHT_PX) }
      }
    >
      {rendered}
    </div>
  );
};

export const ScenarioStage = ({
  scenario,
  context,
  stacked = false,
}: ScenarioStageProps) => (
  <section
    aria-label={`${scenario.id} ${scenario.name}`}
    data-scenario-stage={scenario.id}
    className="min-w-0 space-y-2"
  >
    <header className="flex min-w-0 items-center gap-2">
      <InlineCode className="shrink-0 text-muted-foreground">
        {scenario.id}
      </InlineCode>
      <h3 className="truncate text-ui font-medium">{scenario.name}</h3>
    </header>
    <ScenarioBody
      key={scenario.id}
      scenario={scenario}
      context={context}
      stacked={stacked}
    />
  </section>
);
