import type { DesktopApi } from '@nesvo/contracts';
import { Onboarding } from '@/widgets/onboarding';
import { PreloadHarness } from './preload-harness';

const noop = () => undefined;

type OnboardingHarnessProps = {
  api: DesktopApi;
};

export const OnboardingHarness = ({ api }: OnboardingHarnessProps) => (
  <PreloadHarness api={api}>
    <Onboarding onStartSession={noop} onClose={noop} />
  </PreloadHarness>
);
