import { ListGroup } from '@/shared/ui/list-group';
import { HelperText } from '@/shared/ui/helper-text';
import { Label } from './label';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { SectionLabel } from '@/shared/ui/section-label';

type SectionProps = {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  stackAction?: boolean;
  description?: ReactNode;
  className?: string;
};

export function SettingsSection({
  title,
  children,
  action,
  stackAction = false,
  description,
  className,
}: SectionProps) {
  return (
    <section aria-label={title} className="space-y-1">
      <SectionLabel
        as="h2"
        action={action}
        className={cn(
          stackAction &&
            'h-auto flex-col items-start gap-1.5 [&>div]:max-w-full',
        )}
      >
        {title}
      </SectionLabel>
      {description && <HelperText>{description}</HelperText>}
      <SettingsRows className={className}>{children}</SettingsRows>
    </section>
  );
}

export function SettingsRows({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <ListGroup
      as="div"
      data-slot="settings-section-rows"
      className={cn(
        '[&>[data-slot=list-row]]:-mx-2 [&>[data-slot=skeleton-list]]:-mx-2',
        className,
      )}
    >
      {children}
    </ListGroup>
  );
}

type RowProps = {
  title: ReactNode;
  htmlFor?: string;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export function SettingsRow({
  title,
  htmlFor,
  description,
  children,
  className,
}: RowProps) {
  return (
    <div
      data-slot="settings-row"
      className={cn(
        'grid min-h-12 grid-cols-[minmax(0,1fr)_auto] content-center items-center gap-x-6 gap-y-0.5 py-2.5',
        className,
      )}
    >
      <div
        className={cn(
          'col-start-1 row-start-1 flex min-h-7 min-w-0 items-center text-ui font-medium [overflow-wrap:anywhere]',
          !children && 'col-span-2',
        )}
      >
        {htmlFor ? (
          <Label htmlFor={htmlFor} className="block text-ui leading-5">
            {title}
          </Label>
        ) : (
          title
        )}
      </div>
      {children && (
        <div className="col-start-2 row-start-1 flex min-w-0 items-center justify-end gap-1.5">
          {children}
        </div>
      )}
      {description && (
        <div
          className={cn(
            'row-start-2 min-w-0 text-xs leading-4 text-subtle-foreground [overflow-wrap:anywhere]',
            children ? 'col-start-1' : 'col-span-2',
          )}
        >
          {description}
        </div>
      )}
    </div>
  );
}
