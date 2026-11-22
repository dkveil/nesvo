import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import type { Provider } from './index';

export type ProviderGlyphProps = ComponentProps<'svg'> & {
  provider: Provider;
};

const CLAUDE_RAYS =
  'M12 12L12.9 1.4M12 12L17.3 5.2M12 12L21.6 8.6M12 12L20 13.9M12 12L19.5 19.8M12 12L13.7 20.6M12 12L8.4 21.3M12 12L5.2 16.9M12 12L1.4 12.6M12 12L4.5 7.8M12 12L7.3 3';

const CODEX_CLOUD =
  'M6.4 19a4.7 4.7 0 0 1-1-9.3 6.8 6.8 0 0 1 12.9-1.4A5.4 5.4 0 0 1 17.5 19Z';

const CODEX_PROMPT = 'm8 11 2.8 2.4L8 15.8m5.5 0H17';

export function ProviderGlyph({
  provider,
  className,
  ...props
}: ProviderGlyphProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      data-slot="provider-glyph"
      data-provider={provider}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('size-3.5 shrink-0 text-foreground/85', className)}
      {...props}
    >
      {provider === 'Claude Code' ? (
        <path d={CLAUDE_RAYS} strokeWidth={2.4} />
      ) : (
        <path d={`${CODEX_CLOUD} ${CODEX_PROMPT}`} strokeWidth={1.85} />
      )}
    </svg>
  );
}
