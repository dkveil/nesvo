import { useId, useRef, useState } from 'react';
import type { TurnQuestion } from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/status-message';
import { CorrectionForm } from '@/entities/review/decision-actions';
import { Text } from '@/shared/ui/text';

export function TurnQuestionReply({
  questions,
  enabled,
  onReply,
}: {
  questions: TurnQuestion;
  enabled: boolean;
  onReply: (text: string, messageId: string) => Promise<void>;
}) {
  const [answer, setAnswer] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const attempt = useRef<{ text: string; id: string } | null>(null);
  const disabled = !enabled || pending;
  const reply = async (text: string) => {
    if (disabled || !text.trim()) return;
    setPending(true);
    setError('');
    const submission =
      attempt.current?.text === text
        ? attempt.current
        : { text, id: crypto.randomUUID() };
    attempt.current = submission;
    try {
      await onReply(text, submission.id);
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setPending(false);
    }
  };
  const formId = useId();
  return (
    <div className="col-span-full min-w-0 space-y-1.5">
      {questions.map((question, index) => (
        <div key={index} className="space-y-1">
          <Text
            as="p"
            size="ui"
            className="line-clamp-2 break-words whitespace-pre-line"
            title={question.text}
          >
            {question.text}
          </Text>
          {question.options.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {question.options.map(option => (
                <Button
                  key={option}
                  variant="secondary"
                  size="sm"
                  disabled={disabled}
                  className="max-w-full"
                  onClick={() => {
                    if (questions.length === 1 && !question.multiple)
                      void reply(option);
                    else
                      setAnswer(current =>
                        current ? `${current}; ${option}` : option,
                      );
                  }}
                >
                  <span className="truncate">{option}</span>
                </Button>
              ))}
            </div>
          )}
        </div>
      ))}
      <div className="max-w-2xl">
        <CorrectionForm
          id={formId}
          label="Reply"
          placeholder="Write a reply"
          submitLabel="Send reply"
          maxLength={32000}
          value={answer}
          disabled={disabled}
          onChange={setAnswer}
          onSubmit={text => void reply(text)}
        />
      </div>
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
    </div>
  );
}
