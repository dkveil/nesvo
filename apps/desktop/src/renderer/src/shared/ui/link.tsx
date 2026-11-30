import type { ComponentProps, MouseEvent } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

type LinkProps = Omit<ComponentProps<'a'>, 'href'> & {
  href: string;
  onOpen?: (href: string) => void;
  external?: boolean;
  muted?: boolean;
};

export function Link({
  href,
  onOpen,
  external = false,
  muted = false,
  onClick,
  className,
  children,
  ...props
}: LinkProps) {
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || !onOpen) return;
    event.preventDefault();
    onOpen(href);
  };
  return (
    <a
      data-slot="link"
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      onClick={open}
      className={cn(
        'focus-ring inline-flex items-center gap-0.5 rounded-sm underline decoration-current/40 underline-offset-2 transition-colors duration-fast ease-out hover:decoration-current',
        muted
          ? 'text-muted-foreground hover:text-foreground'
          : 'text-foreground',
        className,
      )}
      {...props}
    >
      {children}
      {external && (
        <ArrowUpRight aria-hidden="true" className="size-3 shrink-0" />
      )}
    </a>
  );
}
