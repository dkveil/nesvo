import type { ComponentProps } from 'react';
import { Check, Copy } from 'lucide-react';
import { useCopyFeedback } from '@/shared/lib/use-copy-feedback';
import { IconButton } from '@/shared/ui/icon-button';

type CopyButtonProps = Omit<
  ComponentProps<typeof IconButton>,
  | 'label'
  | 'onClick'
  | 'children'
  | 'size'
  | 'tone'
  | 'shape'
  | 'surface'
  | 'tooltipSide'
> & {
  text: string | (() => string);
  label?: string;
};

export function CopyButton({
  text,
  label = 'Copy',
  ...props
}: CopyButtonProps) {
  const { copied, copy } = useCopyFeedback();
  return (
    <IconButton
      {...props}
      size={24}
      label={copied ? 'Copied' : label}
      onClick={() => copy(typeof text === 'function' ? text() : text)}
    >
      {copied ? <Check className="text-success-foreground" /> : <Copy />}
    </IconButton>
  );
}
