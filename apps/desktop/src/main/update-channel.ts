export const releaseChannel = (version: string) =>
  version.split('+', 1)[0]?.includes('-') ? 'preview' : 'stable';
