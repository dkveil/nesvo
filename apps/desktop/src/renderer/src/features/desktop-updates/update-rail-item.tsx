import { useId, useState } from 'react';
import { CircleArrowDown } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Heading } from '@/shared/ui/heading';
import { HelperText } from '@/shared/ui/helper-text';
import { IconButton } from '@/shared/ui/icon-button';
import { Indicator } from '@/shared/ui/indicator';
import { Link } from '@/shared/ui/link';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { Progress } from '@/shared/ui/progress';
import { StatusDot } from '@/shared/ui/status-dot';
import { StatusMessage } from '@/shared/ui/status-message';
import { Text } from '@/shared/ui/text';
import { useUpdateRail, type UpdateRailState } from './use-update-rail';

export function UpdateRailItem({
  status,
  error,
  onRestart,
  onOpenNotes,
}: UpdateRailState) {
  if (status?.phase === 'downloading') {
    return (
      <div className="flex h-6 w-8 items-center px-1">
        <Progress
          label="Downloading update"
          value={status.downloadPercent ?? null}
          indeterminate={status.downloadPercent === undefined}
          tone="info"
        />
      </div>
    );
  }
  if (status?.phase !== 'ready' || !status.availableVersion) return null;
  return (
    <ReadyUpdate
      version={status.availableVersion}
      error={error}
      onRestart={onRestart}
      onOpenNotes={onOpenNotes}
    />
  );
}

export function ConnectedUpdateRailItem() {
  return <UpdateRailItem {...useUpdateRail()} />;
}

function ReadyUpdate({
  version,
  error,
  onRestart,
  onOpenNotes,
}: {
  version: string;
  error: string;
  onRestart: () => void;
  onOpenNotes: (url: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const releaseUrl = `https://github.com/dkveil/nesvo/releases/tag/${encodeURIComponent(`v${version}`)}`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <IconButton
          label="Update ready"
          size={32}
          tone="sidebar"
          tooltipSide="right"
        >
          <Indicator indicator={<StatusDot tone="info" />}>
            <CircleArrowDown />
          </Indicator>
        </IconButton>
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="end"
        sideOffset={10}
        surface="solid"
        size="md"
        aria-labelledby={titleId}
        className="space-y-3"
      >
        <div className="space-y-1">
          <Heading id={titleId} level="page">
            Nesvo {version} is ready
          </Heading>
          <HelperText>Local sessions stop before restart.</HelperText>
        </div>
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
        <div className="flex items-center justify-between gap-2">
          <Text size="xs">
            <Link href={releaseUrl} onOpen={onOpenNotes}>
              What’s new
            </Link>
          </Text>
          <div className="flex items-center gap-1">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Later
            </Button>
            <Button onClick={onRestart}>Restart now</Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
