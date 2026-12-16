import { useState } from 'react';
import { DEFAULT_SESSION_MODE, type SessionMode } from '@nesvo/contracts-next';
import { errorMessage } from '@/features/workspace/use-workspace';

export type FullAccessStep = 'enable' | 'confirm' | null;

type UseModeSelectionParams = {
  initial: SessionMode;
  offered: SessionMode[];
  isFullAccessGranted: boolean;
};

const nextCycledMode = (modes: SessionMode[], current: SessionMode) => {
  const cycle = modes.filter(mode => mode !== 'full-access');
  const index = cycle.findIndex(mode => mode === current);
  return cycle[(index + 1) % cycle.length] ?? DEFAULT_SESSION_MODE;
};

export const useModeSelection = ({
  initial,
  offered,
  isFullAccessGranted,
}: UseModeSelectionParams) => {
  const api = window.nesvoNext;
  const [choice, setChoice] = useState<SessionMode>(initial);
  const [isConfirmed, setConfirmed] = useState(false);
  const [step, setStep] = useState<FullAccessStep>(null);
  const [error, setError] = useState<string | null>(null);
  const modes = offered.includes(initial) ? offered : [...offered, initial];
  const mode = modes.includes(choice) ? choice : DEFAULT_SESSION_MODE;

  const choose = async (next: SessionMode) => {
    setError(null);
    if (next !== 'full-access') {
      setChoice(next);
      setConfirmed(false);
      return;
    }
    if (isFullAccessGranted) return setChoice(next);
    try {
      const { fullAccessEnabled } = await api.settings.get({});
      setStep(fullAccessEnabled ? 'confirm' : 'enable');
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  const enable = async () => {
    try {
      await api.settings.setFullAccess({ enabled: true });
      setStep('confirm');
    } catch (failure) {
      setError(errorMessage(failure));
      setStep(null);
    }
  };

  return {
    mode,
    modes,
    step,
    error,
    confirmFullAccess: mode === 'full-access' && isConfirmed,
    choose: (next: SessionMode) => void choose(next),
    cycle: () => void choose(nextCycledMode(modes, mode)),
    enable: () => void enable(),
    confirm: () => {
      setChoice('full-access');
      setConfirmed(true);
      setStep(null);
    },
    cancel: () => setStep(null),
    sent: () => setConfirmed(false),
  };
};

export type ModeSelection = ReturnType<typeof useModeSelection>;
