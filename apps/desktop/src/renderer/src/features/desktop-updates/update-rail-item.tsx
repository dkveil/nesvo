import { HelperText } from '@/shared/ui/helper-text';
import { useId, useState } from 'react';
import { CircleArrowDown } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { IconButton } from '@/shared/ui/icon-button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { Progress } from '@/shared/ui/progress';
import { StatusDot } from '@/shared/ui/status-dot';
import { StatusMessage } from '@/shared/ui/status-message';
import { useDesktopUpdates } from './use-desktop-updates';

export function UpdateRailItem() {
  const api = window.nesvo.updates;
  const { status, error, run } = useDesktopUpdates(api);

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
      onRestart={() => run(api.restart)}
      onOpenNotes={url => run(() => window.nesvo.openExternal(url))}
    />
  );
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
          className="relative"
        >
          <CircleArrowDown />
          <StatusDot
            tone="info"
            className="absolute top-1.5 right-1.5 size-1.5"
          />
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
          <h2 id={titleId} className="text-title font-medium">
            Nesvo {version} is ready
          </h2>
          <HelperText>Local sessions stop before restart.</HelperText>
        </div>
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
        <div className="flex items-center justify-between gap-2">
          <Button variant="link" size="inline" className="text-xs" asChild>
            <a
              href={releaseUrl}
              onClick={event => {
                event.preventDefault();
                onOpenNotes(releaseUrl);
              }}
            >
              What’s new
            </a>
          </Button>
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
