import { useState, type ReactNode } from 'react';
import { Disclosure } from '@/shared/ui/disclosure';

type Props = {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  invalid?: boolean;
  children: ReactNode;
};

export function InspectorGroup({
  title,
  summary,
  defaultOpen = false,
  invalid = false,
  children,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Disclosure
      title={title}
      meta={
        summary && (
          <span className="block max-w-48 truncate" title={summary}>
            {summary}
          </span>
        )
      }
      open={open || invalid}
      onOpenChange={setOpen}
      className="-mx-2"
      contentClassName="space-y-3 px-2 pt-2"
    >
      {children}
    </Disclosure>
  );
}
