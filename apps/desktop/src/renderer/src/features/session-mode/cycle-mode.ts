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
