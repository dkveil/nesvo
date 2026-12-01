import { OnboardingStep } from '@/shared/ui/onboarding-frame';
import { Text } from '@/shared/ui/text';
import { Heading } from '@/shared/ui/heading';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type Props = {
  step: string;
  heading?: { title: string; description: string };
  children: ReactNode;
};

export function OnboardingStepLayout({ step, heading, children }: Props) {
  return (
    <div className="flex min-h-0 overflow-y-auto">
      <OnboardingStep
        id="onboarding-step"
        aria-labelledby="onboarding-title"
        data-onboarding-step={step}
        className={cn(heading ? 'self-start pt-6 pb-5' : 'py-7')}
      >
        {heading && (
          <header className="space-y-1.5">
            <Heading as="h1" level="display" id="onboarding-title">
              {heading.title}
            </Heading>
            <Text as="p" size="ui" tone="muted">
              {heading.description}
            </Text>
          </header>
        )}
        {children}
      </OnboardingStep>
    </div>
  );
}
