export type ZoomDirection = -1 | 0 | 1;

export function interfaceZoomShortcut(
  input: Electron.Input,
): ZoomDirection | undefined {
  if (input.type !== 'keyDown' || input.alt || input.isComposing) return;
  const primary =
    process.platform === 'darwin'
      ? input.meta && !input.control
      : input.control && !input.meta;
  if (!primary) return;

  if (input.key === '=' || input.key === '+' || input.code === 'NumpadAdd')
    return 1;
  if (input.key === '-' || input.code === 'NumpadSubtract') return -1;
  if (input.key === '0' && !input.shift) return 0;
}
