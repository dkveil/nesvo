import { useState, type ComponentProps, type ReactNode } from 'react';
import { WrapText } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { CopyButton } from '@/shared/ui/copy-button';
import { IconButton } from '@/shared/ui/icon-button';

type CodeBlockProps = Omit<ComponentProps<'pre'>, 'children'> & {
  code: string;
  children?: ReactNode;
  label?: string;
  language?: string;
  copyable?: boolean;
  wrap?: boolean;
  wrapToggle?: boolean;
  maxHeightClassName?: string | null;
  variant?: 'panel' | 'flat';
};

export function CodeBlock({
  code,
  children,
  label,
  language,
  copyable = true,
  wrap: initialWrap = false,
  wrapToggle = false,
  maxHeightClassName = 'max-h-80',
  variant = 'panel',
  className,
  ...props
}: CodeBlockProps) {
  const [wrap, setWrap] = useState(initialWrap);
  const figure = language != null;
  const heading = label ?? (figure ? language || 'text' : undefined);
  const copyButton = copyable && (
    <CopyButton
      text={code}
      label="Copy code"
      className={cn(!heading && 'absolute top-1.5 right-1.5')}
    />
  );
  return (
    <div
      data-slot="code-block"
      role={figure ? 'figure' : undefined}
      aria-label={
        figure ? (language ? `Code: ${language}` : 'Code') : undefined
      }
      className={cn(
        'group/code relative min-w-0 overflow-hidden bg-code-background',
        variant === 'panel' ? 'rounded-surface border' : 'rounded-control',
      )}
    >
      {heading && (
        <div
          className={cn(
            'flex h-8 items-center justify-between gap-2 pr-1 pl-3',
            variant === 'panel' && !figure && 'border-b',
          )}
        >
          <span
            className={cn(
              'truncate text-2xs text-muted-foreground',
              variant === 'panel' ? 'font-mono' : 'font-medium',
            )}
          >
            {heading}
          </span>
          <span className="flex items-center gap-0.5">
            {copyButton}
            {wrapToggle && (
              <IconButton
                label="Wrap code lines"
                size={24}
                pressed={wrap}
                onClick={() => setWrap(value => !value)}
              >
                <WrapText />
              </IconButton>
            )}
          </span>
        </div>
      )}
      <pre
        className={cn(
          'overflow-x-auto px-3 py-2 font-mono text-xs leading-5 text-foreground',
          figure && 'pt-0 pb-3',
          wrap
            ? 'whitespace-pre-wrap [overflow-wrap:anywhere]'
            : 'whitespace-pre [overflow-wrap:normal]',
          maxHeightClassName ?? 'overflow-y-hidden pb-3',
          maxHeightClassName && 'overflow-y-auto',
          className,
        )}
        {...props}
      >
        {children ?? <code>{code}</code>}
      </pre>
      {!heading && copyButton}
    </div>
  );
}
