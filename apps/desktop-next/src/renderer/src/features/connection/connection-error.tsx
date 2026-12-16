import { CircleX } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Heading } from '@/shared/ui/heading';
import { HelperText } from '@/shared/ui/helper-text';
import { TopBar } from '@/shared/ui/top-bar';

export function ConnectionError({
  reason,
  onRetry,
}: {
  reason: string;
  onRetry: () => void;
}) {
  return (
    <main className="flex h-full flex-col">
      <TopBar controlsInset />
      <div className="flex flex-1 items-center justify-center px-5 pb-(--shell-topbar-height)">
        <section
          role="alert"
          aria-labelledby="connection-error-title"
          className="flex max-w-md flex-col items-center gap-3 text-center"
        >
          <CircleX
            aria-hidden="true"
            className="size-5 text-error-foreground"
          />
          <div className="space-y-1">
            <Heading as="h1" level="page" id="connection-error-title">
              Can't connect to the Nesvo Next host
            </Heading>
            <HelperText breakAnywhere>{reason}</HelperText>
          </div>
          <Button variant="outline" onClick={onRetry}>
            Retry
          </Button>
        </section>
      </div>
    </main>
  );
}
