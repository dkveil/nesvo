import { useState, type ReactNode } from 'react';
import { Button } from '@/shared/ui/button';

type DialogHarnessProps = {
  render: (close: () => void) => ReactNode;
};

export const DialogHarness = ({ render }: DialogHarnessProps) => {
  const [open, setOpen] = useState(true);
  return open ? (
    render(() => setOpen(false))
  ) : (
    <div className="p-4">
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Reopen
      </Button>
    </div>
  );
};
