import { Button } from '@/shared/ui/button';

type AutomationBusyProps = {
  label: string;
  stopping: boolean;
  canStop: boolean;
  onStop: () => void;
};

export function AutomationBusy({
  label,
  stopping,
  canStop,
  onStop,
}: AutomationBusyProps) {
  return (
    <>
      {label} is running ·{' '}
      <Button
        type="button"
        variant="link"
        size="inline"
        disabled={!canStop}
        onClick={onStop}
      >
        {stopping ? 'Stopping…' : 'Stop'}
      </Button>
    </>
  );
}
