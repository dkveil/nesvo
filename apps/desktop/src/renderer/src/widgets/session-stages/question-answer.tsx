import { useState } from 'react';
import type { StageQuestionRecord } from '@nesvo/contracts';
import type { Session } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/status-message';
import { Hint } from '@/shared/ui/tooltip';
import { stageKey, type StageActions } from './use-stage-decisions';
import {
  DecisionActions,
  CorrectionForm,
} from '@/entities/review/decision-actions';

type Props = {
  session: Session;
  record: StageQuestionRecord;
  actions: StageActions;
  compact?: boolean;
};

const TEXT_LIMIT = 4000;

export function QuestionAnswer({
  session,
  record,
  actions,
  compact = false,
}: Props) {
  const [text, setText] = useState('');
  const key = stageKey(session, record.id);
  const deciding = !!actions.pending[key];
  const enabled = actions.isEnabled(session) && !deciding;
  return (
    <DecisionActions
      inline={compact}
      form={
        <CorrectionForm
          id={`${key}-answer`}
          label="Answer"
          placeholder="Answer in your own words, or add a note to an option"
          help="The session continues with your answer."
          submitLabel="Send answer"
          maxLength={TEXT_LIMIT}
          value={text}
          disabled={!enabled}
          onChange={setText}
          onSubmit={answer => actions.onAnswer(session, { text: answer })}
        />
      }
      status={
        <>
          {deciding && (
            <StatusMessage tone="loading">Sending answer…</StatusMessage>
          )}
          {actions.errors[key] && (
            <StatusMessage tone="error">{actions.errors[key]}</StatusMessage>
          )}
        </>
      }
    >
      {record.question.options.map((option, index) => (
        <Hint key={option.label} label={option.consequences}>
          <Button
            type="button"
            variant={index === 0 ? 'secondary' : 'ghost'}
            disabled={!enabled}
            onClick={() =>
              actions.onAnswer(session, {
                option: option.label,
                ...(text.trim() ? { text: text.trim() } : {}),
              })
            }
          >
            {option.label}
          </Button>
        </Hint>
      ))}
    </DecisionActions>
  );
}
