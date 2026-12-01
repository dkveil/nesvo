import { useState, type ComponentProps } from 'react';
import type { Review } from '@/entities/review';
import { ChildWorkDrawer } from '@/widgets/delegations/child-work-drawer';
import ReviewDiff from '@/widgets/review-diff';

const noop = () => undefined;

export const ChildWorkHarness = (
  props: Omit<ComponentProps<typeof ChildWorkDrawer>, 'onDiff'>,
) => {
  const [selected, setSelected] = useState<Review | null>(null);
  return selected ? (
    <ReviewDiff
      review={selected}
      onClose={() => setSelected(null)}
      onSelectPath={noop}
      onFiles={noop}
      agentComments={{
        title: props.child.title,
        preferred: true,
        blockedReason: 'Open the worker session to send feedback.',
        add: () => false,
      }}
    />
  ) : (
    <ChildWorkDrawer {...props} onDiff={setSelected} />
  );
};
