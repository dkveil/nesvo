import { useState, type ComponentProps, type ReactNode } from 'react';
import { WrapText } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { CopyButton } from './copy-button';
import { IconButton } from './icon-button';

type CodeBlockProps = Omit<ComponentProps<'pre'>, 'children'> & {
  code: string;
  children?: ReactNode;
  language?: string;
  wrap?: boolean;
  wrapToggle?: boolean;
  maxHeightClassName?: string;
};

export function CodeBlock({
  code,
  children,
  language,
  wrap: initialWrap = false,
  wrapToggle = false,
  maxHeightClassName = 'max-h-80',
  className,
  ...props
}: CodeBlockProps) {
  const [wrap, setWrap] = useState(initialWrap);
  const figure = language != null;
  const copyButton = (
    <CopyButton
      text={code}
      label="Copy code"
      className={cn(!figure && 'absolute top-1.5 right-1.5')}
    />
  );
  return (
    <div
      data-slot="code-block"
      role={figure ? 'figure' : undefined}
      aria-label={
        figure ? (language ? `Code: ${language}` : 'Code') : undefined
      }
      className="group/code relative min-w-0 overflow-hidden rounded-surface border bg-code-background"
    >
      {figure ? (
        <div className="flex h-8 items-center justify-between gap-2 pr-1 pl-3">
          <span className="truncate font-mono text-2xs text-muted-foreground">
            {language || 'text'}
          </span>
          <span className="flex items-center gap-0.5">
            {copyButton}
            {wrapToggle ? (
              <IconButton
                label="Wrap code lines"
                size={24}
                pressed={wrap}
                onClick={() => setWrap(value => !value)}
              >
                <WrapText />
              </IconButton>
            ) : null}
          </span>
        </div>
      ) : null}
      <pre
        className={cn(
          'overflow-x-auto overflow-y-auto px-3 py-2 font-mono text-xs leading-5 text-foreground [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-xs',
          figure && 'pt-0 pb-3',
          !figure && 'pr-9',
          wrap
            ? 'whitespace-pre-wrap [overflow-wrap:anywhere]'
            : 'whitespace-pre [overflow-wrap:normal]',
          maxHeightClassName,
          className,
        )}
        {...props}
      >
        {children ?? <code>{code}</code>}
      </pre>
      {figure ? null : copyButton}
    </div>
  );
}
