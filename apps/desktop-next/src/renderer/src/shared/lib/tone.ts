export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'error';

export const toneText: Record<Tone, string> = {
  success: 'text-success-foreground',
  error: 'text-error-foreground',
  warning: 'text-warning-foreground',
  info: 'text-info-foreground',
  neutral: 'text-muted-foreground',
};
