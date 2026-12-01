import type { ComponentProps } from 'react';

type CardSectionProps = Omit<ComponentProps<'div'>, 'className'> & {
  as?: 'div' | 'section';
};

export function CardSection({
  as: Element = 'div',
  ...props
}: CardSectionProps) {
  return <Element className="px-1.5 py-1.5" {...props} />;
}
