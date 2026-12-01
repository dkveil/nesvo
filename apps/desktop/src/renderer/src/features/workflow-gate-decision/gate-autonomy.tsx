import { useEffect, useId, useState } from 'react';
import {
  autonomyLevelSchema,
  type AutonomyStatistics,
  type AutonomyLevel,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { SectionLabel } from '@/shared/ui/section-label';
import { StatusMessage } from '@/shared/ui/status-message';
import { useWorkflowGateHost } from './workflow-gate-host';
import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';

const levels: Record<AutonomyLevel, string> = {
  0: 'Always ask',
  1: 'Recommend',
  2: 'Narrow the decision',
  3: 'Observe',
  4: 'Decide within policy',
};

export function GateAutonomy({
  hostId,
  directory,
  workflow,
  gate,
}: {
  hostId: string;
  directory: string;
  workflow: string;
  gate: string;
}) {
  const host = useWorkflowGateHost();
  const id = useId();
  const [view, setView] = useState<AutonomyStatistics | null>(null);
  const [minimum, setMinimum] = useState('');
  const [windowDays, setWindowDays] = useState('');
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(false);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let active = true;
    void host
      .gateRules(
        { action: 'autonomy-read', target: { directory, workflow, gate } },
        hostId,
      )
      .then(overview => {
        if (!active || !overview.autonomy) return;
        const { autonomy } = overview;
        setView(autonomy);
        setMinimum(String(autonomy.settings.minimum));
        setWindowDays(String(autonomy.settings.windowDays));
      })
      .catch(error => {
        if (active) setFailure(errorDetail(error));
      });
    return () => {
      active = false;
    };
  }, [directory, gate, host, hostId, workflow]);
  if (!view)
    return failure ? (
      <StatusMessage tone="error">{failure}</StatusMessage>
    ) : null;
  const apply = async (level: AutonomyLevel, dismissProposal?: string) => {
    setBusy(true);
    setFailure('');
    try {
      const result = await host.gateRules(
        {
          action: 'autonomy-set',
          input: {
            target: { directory, workflow, gate },
            revision: view.settings.revision,
            level,
            minimum: Number(minimum),
            windowDays: Number(windowDays),
            confirmed: true,
            dismissProposal,
          },
        },
        hostId,
      );
      if (result.autonomy) {
        setView(result.autonomy);
        if (dismissProposal || level !== view.settings.level)
          setRequested(false);
      }
    } catch (error) {
      setFailure(errorDetail(error));
    } finally {
      setBusy(false);
    }
  };
  const { settings, agreements, observations, overrides } = view;
  const upgrade = autonomyLevelSchema.safeParse(settings.level + 1);
  const lower = autonomyLevelSchema.safeParse(settings.level - 1);
  const valid =
    Number.isInteger(Number(minimum)) &&
    Number(minimum) >= 1 &&
    Number(minimum) <= 100 &&
    Number.isInteger(Number(windowDays)) &&
    Number(windowDays) >= 1 &&
    Number(windowDays) <= 365;
  return (
    <section className="space-y-2.5 pb-3" aria-label="Gate autonomy">
      <SectionLabel inset>Gate autonomy</SectionLabel>
      <Text as="p" size="ui" weight="medium">
        {gate} · Level {settings.level} · {levels[settings.level]}
      </Text>
      <HelperText>
        {observations
          ? `${Math.round((100 * agreements) / observations)}% agreement (${agreements} of ${observations})`
          : 'No compared decisions yet'}
        {' · '}
        {overrides} overrides
      </HelperText>
      {requested && view.proposal !== null && (
        <Text as="p" size="ui">
          Proposed level {view.proposal} · {levels[view.proposal]}
        </Text>
      )}
      {requested && view.considerNarrowing && (
        <HelperText>
          This gate reviews many files. Consider focusing on the paths the
          recommendation is uncertain about.
        </HelperText>
      )}
      {settings.override && (
        <HelperText>Last override · {settings.override.reason}</HelperText>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <Field id={`${id}-minimum`} label="Minimum agreements">
          <Input
            id={`${id}-minimum`}
            value={minimum}
            onChange={event => setMinimum(event.target.value)}
            type="number"
            min={1}
            max={100}
          />
        </Field>
        <Field id={`${id}-days`} label="Window in days">
          <Input
            id={`${id}-days`}
            value={windowDays}
            onChange={event => setWindowDays(event.target.value)}
            type="number"
            min={1}
            max={365}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {upgrade.success && !requested && (
          <Button size="xs" variant="ghost" onClick={() => setRequested(true)}>
            Review level change
          </Button>
        )}
        {upgrade.success && requested && (
          <Button
            size="xs"
            variant="secondary"
            disabled={busy || !valid}
            onClick={() => void apply(upgrade.data)}
          >
            Accept level {upgrade.data}
          </Button>
        )}
        {requested && view.proposal !== null && view.evidence && (
          <Button
            size="xs"
            variant="ghost"
            disabled={busy || !valid}
            onClick={() => void apply(settings.level, view.evidence)}
          >
            Dismiss level suggestion
          </Button>
        )}
        {lower.success && (
          <Button
            size="xs"
            variant="ghost"
            disabled={busy || !valid}
            onClick={() => void apply(lower.data)}
          >
            Lower to {lower.data}
          </Button>
        )}
        <Button
          size="xs"
          variant="ghost"
          disabled={
            busy ||
            !valid ||
            (Number(minimum) === settings.minimum &&
              Number(windowDays) === settings.windowDays)
          }
          onClick={() => void apply(settings.level)}
        >
          Save thresholds
        </Button>
      </div>
      {failure && <StatusMessage tone="error">{failure}</StatusMessage>}
    </section>
  );
}
