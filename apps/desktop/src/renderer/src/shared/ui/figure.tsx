import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type FigureProps = Omit<ComponentProps<'figure'>, 'children'> & {
  caption?: ReactNode;
  captionHidden?: boolean;
  children: ReactNode;
};

export function Figure({
  caption,
  captionHidden = false,
  className,
  children,
  ...props
}: FigureProps) {
  return (
    <figure
      data-slot="figure"
      className={cn('flex min-w-0 flex-col gap-2', className)}
      {...props}
    >
      {caption && (
        <figcaption
          className={cn(
            captionHidden
              ? 'sr-only'
              : 'min-w-0 truncate text-ui font-medium text-foreground',
          )}
        >
          {caption}
        </figcaption>
      )}
      {children}
    </figure>
  );
}

type ImageProps = Omit<ComponentProps<'img'>, 'alt'> & {
  alt: string;
  framed?: boolean;
};

export function Image({ framed = false, className, ...props }: ImageProps) {
  return (
    <img
      data-slot="image"
      className={cn(
        'max-h-full max-w-full rounded-control object-contain',
        framed && 'border border-border bg-code-background',
        className,
      )}
      {...props}
    />
  );
}
