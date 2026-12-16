import {
  PROVIDER_LABELS,
  type ModelOption,
  type ProviderId,
} from '@nesvo/contracts-next';
import { Folder } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

export const PROVIDER_DEFAULT_EFFORT = 'provider-default';

const PROVIDERS: ProviderId[] = ['claude', 'codex'];

const modelLabel = (model: ModelOption) =>
  model.isDefault ? `${model.label} (default)` : model.label;

export function SessionSetup({
  provider,
  onProviderChange,
  models,
  model,
  onModelChange,
  isLoading,
  selectedModel,
  effort,
  onEffortChange,
  folder,
  onFolderChange,
}: {
  provider: ProviderId;
  onProviderChange: (provider: ProviderId) => void;
  models: ModelOption[];
  model: string | null;
  onModelChange: (model: string) => void;
  isLoading: boolean;
  selectedModel: ModelOption | null;
  effort: string;
  onEffortChange: (effort: string) => void;
  folder: string;
  onFolderChange: (folder: string) => void;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1 px-2">
      <Select
        value={provider}
        onValueChange={value => onProviderChange(value as ProviderId)}
      >
        <SelectTrigger aria-label="Provider" className="shrink-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="start" header="Provider">
          {PROVIDERS.map(id => (
            <SelectItem key={id} value={id}>
              {PROVIDER_LABELS[id]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={model ?? undefined}
        onValueChange={onModelChange}
        disabled={!models.length}
      >
        <SelectTrigger aria-label="Model" className="max-w-60">
          <SelectValue placeholder={isLoading ? 'Loading…' : 'No models'} />
        </SelectTrigger>
        <SelectContent align="start" header="Model">
          {models.map(entry => (
            <SelectItem key={entry.id} value={entry.id}>
              {modelLabel(entry)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={effort}
        onValueChange={onEffortChange}
        disabled={!selectedModel?.efforts.length}
      >
        <SelectTrigger aria-label="Effort" className="max-w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="start" header="Effort">
          {selectedModel?.defaultEffort ? null : (
            <SelectItem value={PROVIDER_DEFAULT_EFFORT}>
              Provider default
            </SelectItem>
          )}
          {selectedModel?.efforts.map(entry => (
            <SelectItem key={entry.id} value={entry.id}>
              {entry.id === selectedModel.defaultEffort
                ? `${entry.label} (default)`
                : entry.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <label className="focus-ring-within ml-auto flex h-7 max-w-64 min-w-32 flex-1 items-center gap-1.5 rounded-control px-2 text-xs text-muted-foreground transition-colors duration-fast hover:bg-accent">
        <Folder aria-hidden="true" className="size-3.5 shrink-0" />
        <Input
          variant="ghost"
          aria-label="Folder"
          value={folder}
          onChange={event => onFolderChange(event.target.value)}
          placeholder="Folder path"
          spellCheck={false}
          title={folder || undefined}
          className="h-7 text-xs"
        />
      </label>
    </div>
  );
}
