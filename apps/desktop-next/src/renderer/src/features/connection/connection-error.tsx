import { Button } from '@/shared/ui/button';

export function ConnectionError({
  reason,
  onRetry,
}: {
  reason: string;
  onRetry: () => void;
}) {
  return (
    <main className="flex h-full items-center justify-center p-8">
      <section
        role="alert"
        aria-labelledby="connection-error-title"
        className="max-w-md space-y-3 text-center"
      >
        <h1 id="connection-error-title" className="text-base font-semibold">
          Can't connect to the Nesvo Next host
        </h1>
        <p className="text-sm text-muted-foreground">{reason}</p>
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </section>
    </main>
  );
}
