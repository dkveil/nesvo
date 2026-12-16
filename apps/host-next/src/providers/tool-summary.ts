const KEYS = [
  'file_path',
  'path',
  'pattern',
  'command',
  'query',
  'url',
  'description',
];

export const toolSummary = (input: unknown): string => {
  if (typeof input !== 'object' || input === null) return '';
  const record = input as Record<string, unknown>;
  for (const key of KEYS) {
    const value = record[key];
    if (typeof value === 'string' && value.trim())
      return value.trim().replace(/\s+/g, ' ').slice(0, 200);
  }
  return '';
};
