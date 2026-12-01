import type { FormEvent, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';
import { Composer, ComposerInput, ComposerToolbar } from '@/shared/ui/composer';

type DecisionActionsProps = {
  inline?: boolean;
  children: ReactNode;
  form?: ReactNode;
  status?: ReactNode;
  className?: string;
};

export function DecisionActions({
  inline = false,
  children,
  form,
  status,
  className,
}: DecisionActionsProps) {
  return (
    <div
      data-slot="decision-actions"
      className={cn(inline ? 'contents' : 'space-y-2', className)}
    >
      <div
        data-inbox-actions={inline ? '' : undefined}
        className="flex flex-wrap items-center gap-2"
      >
        {children}
      </div>
      {form && (
        <div className={cn(inline && 'col-span-full w-full max-w-2xl pt-1.5')}>
          {form}
        </div>
      )}
      {status && (
        <div className={cn('space-y-1', inline && 'col-span-full')}>
          {status}
        </div>
      )}
    </div>
  );
}

type CorrectionFormProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (text: string) => void;
  label?: string;
  placeholder?: string;
  help?: ReactNode;
  submitLabel?: string;
  disabled?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  onCancel?: () => void;
};

export function CorrectionForm({
  id,
  value,
  onChange,
  onSubmit,
  label = 'Feedback',
  placeholder = 'What needs to change?',
  help,
  submitLabel = 'Send feedback',
  disabled = false,
  maxLength = 8000,
  autoFocus = false,
  onCancel,
}: CorrectionFormProps) {
  const text = value.trim();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!disabled && text) onSubmit(text);
  };
  return (
    <form id={id} data-slot="correction-form" onSubmit={submit}>
      <Composer variant="compact">
        <ComposerInput
          id={`${id}-input`}
          aria-label={label}
          value={value}
          onChange={event => onChange(event.target.value)}
          maxLength={maxLength}
          required
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-describedby={help ? `${id}-help` : undefined}
        />
        <ComposerToolbar
          start={help && <span id={`${id}-help`}>{help}</span>}
          end={
            <>
              {onCancel && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onCancel}
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={disabled || !text}
              >
                {submitLabel}
              </Button>
            </>
          }
        />
      </Composer>
    </form>
  );
}
