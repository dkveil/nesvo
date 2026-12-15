const LIMIT = 800;

export const safeMessage = (text: string): string => {
  const redacted = text
    .replace(/\bsk-[A-Za-z0-9_-]{8,}/g, '[redacted key]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[redacted email]')
    .trim();
  return redacted.length > LIMIT ? `${redacted.slice(0, LIMIT)}…` : redacted;
};

export const errorText = (error: unknown) =>
  safeMessage(error instanceof Error ? error.message : String(error));
