export const localCommands = [
  { name: 'clear', description: 'Start a fresh conversation in this folder' },
  { name: 'model', description: 'Choose the model for the next turn' },
  { name: 'compact', description: 'Compact the current conversation' },
] as const;

export type LocalCommand = (typeof localCommands)[number]['name'];

export const localCommandOf = (draft: string) =>
  localCommands.find(
    command => `/${command.name}` === draft.trim().toLowerCase(),
  )?.name;
