import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';
import type { Provider } from './index';

export type ProviderGlyphProps = ComponentProps<'svg'> & {
  provider: Provider;
};

const CLAUDE_RAYS =
  'M12 12L12.9 1.4M12 12L17.3 5.2M12 12L21.6 8.6M12 12L20 13.9M12 12L19.5 19.8M12 12L13.7 20.6M12 12L8.4 21.3M12 12L5.2 16.9M12 12L1.4 12.6M12 12L4.5 7.8M12 12L7.3 3';

const CODEX_MARK =
  'M12 2.5 20.2 7.25v9.5L12 21.5l-8.2-4.75v-9.5L12 2.5Zm-4 6 3.5 3.5L8 15.5m5.5 0H16';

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
        <path d={CODEX_MARK} strokeWidth={1.85} />
      )}
    </svg>
  );
}
