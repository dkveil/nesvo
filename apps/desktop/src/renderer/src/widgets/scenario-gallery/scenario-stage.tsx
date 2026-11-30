import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { InlineCode } from '@/shared/ui/inline-code';
import { Panel } from '@/shared/ui/panel';
import { SectionLabel } from '@/shared/ui/section-label';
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
  sidebar: '16rem',
  rail: 'fit-content',
  chat: 'min(100%, 48rem)',
  panel: 'min(100%, 28rem)',
  wide: '100%',
};

type ScenarioStageProps = {
  scenario: Scenario;
  context: ScenarioContext;
  stacked?: boolean;
};

const ScenarioBody = ({ scenario, context, stacked }: ScenarioStageProps) => {
  const root = useRef<HTMLElement>(null);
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
        title="Not rendered"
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
    <Panel
      ref={root}
      aria-label={`${scenario.id} preview`}
      data-scenario-frame={scenario.id}
      className="relative overflow-hidden"
      style={{
        width: frameWidths[frame],
        height:
          frame === 'rail' && !scenario.height
            ? undefined
            : frameHeight(scenario.height ?? DEFAULT_FRAME_HEIGHT_PX),
      }}
    >
      {rendered}
    </Panel>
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
    data-scenario-name={scenario.name}
    className="min-w-0 space-y-2"
  >
    <SectionLabel as="h3" emphasis>
      <InlineCode>{scenario.id}</InlineCode> {scenario.name}
    </SectionLabel>
    <ScenarioBody
      key={scenario.id}
      scenario={scenario}
      context={context}
      stacked={stacked}
    />
  </section>
);
