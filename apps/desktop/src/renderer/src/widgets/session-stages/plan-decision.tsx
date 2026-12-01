import { useState } from 'react';
import { isWritableSessionMode, type SessionMode } from '@nesvo/contracts';
import { modeLabel, type Session } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { Composer, ComposerInput, ComposerToolbar } from '@/shared/ui/composer';
import { SelectField } from '@/shared/ui/select-field';
import { StatusMessage } from '@/shared/ui/status-message';
import { stageKey, type StageActions } from './use-stage-decisions';
import {
  DecisionActions,
  CorrectionForm,
} from '@/entities/review/decision-actions';

type Props = {
  session: Session;
  actions: StageActions;
  compact?: boolean;
};

type Panel = 'approve' | 'correct' | null;

const TEXT_LIMIT = 4000;

export function PlanDecision({ session, actions, compact = false }: Props) {
  const plan = session.plan;
  const [panel, setPanel] = useState<Panel>(null);
  const [mode, setMode] = useState<SessionMode | null>(null);
  const [resolutions, setResolutions] = useState('');
  const [correction, setCorrection] = useState('');
  if (!plan || plan.status !== 'plan-ready') return null;
  const key = stageKey(session, plan.id);
  const deciding = !!actions.pending[key];
  const enabled = actions.isEnabled(session) && !deciding;
  const writable = actions.modesFor(session).filter(isWritableSessionMode);
  const options = writable.includes(plan.targetMode)
    ? writable
    : [plan.targetMode, ...writable];
  const chosen = mode ?? plan.targetMode;
  const toggle = (next: Exclude<Panel, null>) =>
    setPanel(current => (current === next ? null : next));
  const approveForm = (
    <form
      aria-label="Approve plan"
      onSubmit={event => {
        event.preventDefault();
        if (!enabled) return;
        actions.onPlan(session, {
          decision: 'accept',
          mode: chosen,
          ...(resolutions.trim() ? { text: resolutions.trim() } : {}),
        });
      }}
    >
      <Composer variant="compact">
        <ComposerInput
          aria-label="Resolutions"
          placeholder="Resolutions for the open points (optional)"
          maxLength={TEXT_LIMIT}
          value={resolutions}
          disabled={!enabled}
          onChange={event => setResolutions(event.target.value)}
        />
        <ComposerToolbar
          start={
            <SelectField
              value={chosen}
              disabled={!enabled}
              onValueChange={value => setMode(value as SessionMode)}
              variant="ghost"
              aria-label="Mode after approval"
              className="w-auto"
              fullWidth={false}
              options={options.map(option => ({
                value: option,
                label: modeLabel(session.provider, option),
              }))}
            />
          }
          end={
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={!enabled}
            >
              Approve and run
            </Button>
          }
        />
      </Composer>
    </form>
  );
  return (
    <DecisionActions
      inline={compact}
      form={
        panel === 'approve' ? (
          approveForm
        ) : panel === 'correct' ? (
          <CorrectionForm
            id={`${key}-correction`}
            label="Correction"
            placeholder="What should the plan change?"
            help="Plans again without changing files."
            submitLabel="Send correction"
            maxLength={TEXT_LIMIT}
            value={correction}
            disabled={!enabled}
            onChange={setCorrection}
            onSubmit={text =>
              actions.onPlan(session, { decision: 'correct', text })
            }
          />
        ) : undefined
      }
      status={
        <>
          {deciding && (
            <StatusMessage tone="loading">Sending decision…</StatusMessage>
          )}
          {actions.errors[key] && (
            <StatusMessage tone="error">{actions.errors[key]}</StatusMessage>
          )}
        </>
      }
    >
      <Button
        type="button"
        variant={compact ? 'secondary' : 'default'}
        disabled={!enabled}
        aria-expanded={panel === 'approve'}
        onClick={() => toggle('approve')}
      >
        Approve
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={!enabled}
        aria-expanded={panel === 'correct'}
        onClick={() => toggle('correct')}
      >
        Correct
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={!enabled}
        onClick={() => actions.onPlan(session, { decision: 'decline' })}
      >
        Reject
      </Button>
    </DecisionActions>
  );
}
