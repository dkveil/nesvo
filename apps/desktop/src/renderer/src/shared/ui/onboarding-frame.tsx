import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export function OnboardingFrame({
  className,
  ...props
}: ComponentProps<'main'>) {
  return (
    <main
      data-slot="onboarding-frame"
      className={cn(
        'relative flex h-dvh bg-background font-onboarding text-foreground',
        className,
      )}
      {...props}
    />
  );
}

export function OnboardingColumn({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      data-slot="onboarding-column"
      className={cn(
        'mx-auto my-auto flex max-h-[min(46rem,calc(100dvh-2.5rem))] min-h-0 w-full max-w-3xl flex-col',
        className,
      )}
      {...props}
    />
  );
}

export function OnboardingStep({
  className,
  ...props
}: Omit<ComponentProps<'section'>, 'tabIndex'>) {
  return (
    <section
      data-slot="onboarding-step"
      tabIndex={-1}
      className={cn(
        'mx-auto w-full max-w-3xl space-y-4 px-10 outline-none',
        className,
      )}
      {...props}
    />
  );
}
