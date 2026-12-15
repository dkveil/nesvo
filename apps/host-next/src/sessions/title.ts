import { MAX_TITLE_LENGTH } from '@nesvo/contracts-next';

export const deriveTitle = (text: string): string => {
  const firstLine =
    text
      .split(/\r?\n/)
      .map(line => line.replace(/\s+/g, ' ').trim())
      .find(Boolean) ?? '';
  return firstLine.slice(0, MAX_TITLE_LENGTH).trim() || 'New session';
};
