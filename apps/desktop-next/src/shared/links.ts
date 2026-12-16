import { z } from 'zod';

export const MAX_LINK_LENGTH = 2048;

export const ExternalLink = z
  .string()
  .max(MAX_LINK_LENGTH)
  .refine(value => {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Only http and https links can be opened.');

export const isExternalLink = (value: string) =>
  ExternalLink.safeParse(value).success;
