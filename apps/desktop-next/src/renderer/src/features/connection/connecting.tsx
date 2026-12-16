import { Spinner } from '@/shared/ui/spinner';
import { Text } from '@/shared/ui/text';
import { TopBar } from '@/shared/ui/top-bar';

export function Connecting() {
  return (
    <main className="flex h-full flex-col">
      <TopBar controlsInset />
      <div className="flex flex-1 items-center justify-center gap-2 pb-(--shell-topbar-height)">
        <Spinner />
        <Text size="ui" tone="muted">
          Connecting to the host…
        </Text>
      </div>
    </main>
  );
}
