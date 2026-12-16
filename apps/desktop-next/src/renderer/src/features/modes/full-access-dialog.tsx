import { FULL_ACCESS_WARNING } from '@nesvo/contracts-next';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import type { ModeSelection } from './use-mode-selection';

const COPY = {
  enable: {
    title: 'Allow Full access on this computer?',
    description:
      'Full access is off by default. Turning it on lets you choose it for a session after a separate confirmation. You can turn it off again, which stops sessions running in Full access.',
    action: 'Allow Full access',
  },
  confirm: {
    title: 'Use Full access in this session?',
    description: `${FULL_ACCESS_WARNING} It applies from the next message.`,
    action: 'Use Full access',
  },
} as const;

export function FullAccessDialog({ selection }: { selection: ModeSelection }) {
  const copy = selection.step ? COPY[selection.step] : null;
  return (
    <AlertDialog
      open={Boolean(copy)}
      onOpenChange={open => {
        if (!open) selection.cancel();
      }}
    >
      {copy ? (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.title}</AlertDialogTitle>
            <AlertDialogDescription>{copy.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel />
            <Button
              size="lg"
              variant="destructive"
              onClick={
                selection.step === 'enable'
                  ? selection.enable
                  : selection.confirm
              }
            >
              {copy.action}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      ) : null}
    </AlertDialog>
  );
}
