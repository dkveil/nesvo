import type { SessionMode } from '@nesvo/contracts';
import { isComposing } from '@/shared/lib/keyboard-shortcuts';

export function isModeCycleShortcut(event: KeyboardEvent) {
  return (
    event.key === 'Tab' &&
    event.shiftKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !isComposing(event)
  );
}

export function cycleMode(modes: SessionMode[], current: SessionMode) {
  const index = modes.indexOf(current);
  return modes[(index + 1) % modes.length] ?? current;
}
