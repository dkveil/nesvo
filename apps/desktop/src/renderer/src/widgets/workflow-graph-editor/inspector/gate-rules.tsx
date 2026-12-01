import { HelperText } from '@/shared/ui/helper-text';
import { RelativeTime } from '@/shared/ui/relative-time';
import { ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';
import { ListGroup } from '@/shared/ui/list-group';
import { useEffect, useState } from 'react';
import type { ResolvedGateRule } from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { GateRuleUndo } from '@/features/gate-rules/gate-rule-undo';
import { RuleUsage } from '@/features/gate-rules/rule-usage';
import { formatDate } from '@/shared/lib/format-date';
import { Badge } from '@/shared/ui/badge';
import { Disclosure } from '@/shared/ui/disclosure';
import { StatusMessage } from '@/shared/ui/status-message';
import { InspectorGroup } from './group';

type Props = {
  directory: string;
  hostId: string;
  step: string;
  workflow: string;
  initial: ResolvedGateRule[];
};

export function InspectorGateRules({
  directory,
  hostId,
  step,
  workflow,
  initial,
}: Props) {
  const [rules, setRules] = useState<ResolvedGateRule[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    let revision = 0;
    const load = () => {
      const request = ++revision;
      void window.nesvo.workflows.listDefinitions(hostId, { directory }).then(
        catalog => {
          if (!active || request !== revision) return;
          setRules(catalog.gateRules ?? []);
          setError('');
        },
        reason => {
          if (active && request === revision) setError(errorDetail(reason));
        },
      );
    };
    const release = window.nesvo.subscribe(event => {
      if (
        ('hostId' in event &&
          event.hostId === hostId &&
          ((event.type === 'gate-rule-proposal-changed' &&
            event.proposal.status === 'accepted') ||
            (event.type === 'workflow-assistant-change' &&
              event.change.kind === 'gate-rule'))) ||
        (event.type === 'workflow-step-changed' &&
          event.step.hostId === hostId &&
          event.step.name === step &&
          !!event.step.deliveredRules?.length)
      )
        load();
    });
    load();
    return () => {
      active = false;
      release();
    };
  }, [directory, hostId, step]);
  const visible = (rules ?? initial).filter(
    rule =>
      rule.scope.steps?.includes(step) &&
      (!rule.scope.workflows || rule.scope.workflows.includes(workflow)),
  );
  return (
    <InspectorGroup
      title="Gate rules"
      summary={visible.length ? String(visible.length) : 'None'}
    >
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {!visible.length && <HelperText>No gate rules assigned.</HelperText>}
      {visible.length > 0 && (
        <ListGroup>
          {visible.map(rule => (
            <ListItem key={rule.id} className="space-y-1 py-2">
              <Text
                size="2xs"
                tone="muted"
                as="div"
                className="flex flex-wrap items-center gap-1.5"
              >
                <Text mono>{rule.id}</Text>
                <span>
                  {rule.kind === 'check' ? 'Check suggestion' : 'Instruction'}
                </span>
                <span>
                  {rule.source.scope === 'project' ? 'Project' : 'Global'}
                </span>
                {rule.status === 'retired' && <Badge size="xs">Retired</Badge>}
              </Text>
              <Text size="xs" relaxed breakAnywhere as="p">
                {rule.body.rule}
              </Text>
              <RuleUsage
                stacked
                metrics={rule.metrics}
                kind={rule.kind}
                since={rule.provenance.date}
              />
              <Disclosure mode="native" title="Source and check">
                <Text breakAnywhere as="p" className="whitespace-pre-wrap">
                  {rule.body.why}
                </Text>
                <Text breakAnywhere as="p" className="mt-1">
                  Check: {rule.body.check}
                </Text>
                {rule.provenance.quote && (
                  <Text breakAnywhere as="p" className="mt-1">
                    “{rule.provenance.quote}”
                  </Text>
                )}
                <Text size="2xs" as="p" className="mt-1">
                  {rule.provenance.step ? `${rule.provenance.step} · ` : ''}
                  <RelativeTime at={rule.provenance.date} hint={false}>
                    {formatDate(rule.provenance.date)}
                  </RelativeTime>
                </Text>
              </Disclosure>
              {rule.undo && <GateRuleUndo hostId={hostId} input={rule.undo} />}
            </ListItem>
          ))}
        </ListGroup>
      )}
    </InspectorGroup>
  );
}
