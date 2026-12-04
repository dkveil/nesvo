import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

type TextSize = '2xs' | 'xs' | 'ui';
type TextTone =
  | 'default'
  | 'muted'
  | 'subtle'
  | 'meta'
  | 'info'
  | 'success'
  | 'warning'
  | 'error';
type TextWeight = 'normal' | 'medium' | 'semibold';

type TextProps = Omit<ComponentProps<'span'>, 'ref'> & {
  as?: 'span' | 'p' | 'div' | 'strong';
  size?: TextSize;
  tone?: TextTone;
  weight?: TextWeight;
  mono?: boolean;
  tabular?: boolean;
  relaxed?: boolean;
  breakAnywhere?: boolean;
  shimmer?: boolean;
};

const sizes: Record<TextSize, string> = {
  '2xs': 'text-2xs',
  xs: 'text-xs',
  ui: 'text-ui',
};

const tones: Record<TextTone, string> = {
  default: 'text-foreground',
  muted: 'text-muted-foreground',
  subtle: 'text-subtle-foreground',
  meta: 'text-meta-foreground',
  info: 'text-info-foreground',
  success: 'text-success-foreground',
  warning: 'text-warning-foreground',
  error: 'text-error-foreground',
};

const weights: Record<TextWeight, string> = {
  normal: 'font-normal',
  medium: 'font-medium',
  semibold: 'font-semibold',
};

export function Text({
  as: Element = 'span',
  size,
  tone,
  weight,
  mono = false,
  tabular = false,
  relaxed = false,
  breakAnywhere = false,
  shimmer = false,
  className,
  ...props
}: TextProps) {
  return (
    <Element
      data-slot="text"
      data-animate={shimmer ? 'true' : undefined}
      className={cn(
        size && sizes[size],
        tone && tones[tone],
        weight && weights[weight],
        Element === 'strong' && !weight && 'font-semibold',
        mono && 'font-mono',
        tabular && 'tabular-nums',
        relaxed && (size === 'xs' ? 'leading-5' : 'leading-relaxed'),
        breakAnywhere && '[overflow-wrap:anywhere]',
        shimmer && 'activity-shimmer',
        className,
      )}
      {...props}
    />
  );
}
