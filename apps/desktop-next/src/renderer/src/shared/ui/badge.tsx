import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import { toneText, type Tone } from '@/shared/lib/tone';

const softTones: Record<Tone, string> = {
  neutral: 'bg-highlight',
  info: 'bg-info-foreground/12',
  success: 'bg-success-foreground/12',
  warning: 'bg-warning-foreground/14',
  error: 'bg-error-foreground/12',
};

type BadgeProps = ComponentProps<'span'> & { tone?: Tone };

export function Badge({ tone = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      data-tone={tone}
      className={cn(
        'inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 text-2xs font-medium whitespace-nowrap [&>svg]:size-3 [&>svg]:shrink-0',
        softTones[tone],
        tone === 'neutral' ? 'text-secondary-foreground' : toneText[tone],
        className,
      )}
      {...props}
    />
  );
}
