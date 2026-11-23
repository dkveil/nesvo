import { useEffect, useRef, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import {
  defaultInterfaceZoom,
  interfaceZoomSchema,
  interfaceZoomSteps,
  type ColorScheme,
  type DesktopApi,
  type InterfaceZoom,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import {
  SegmentedControl,
  type SegmentedOption,
} from '@/shared/ui/segmented-control';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { Button } from '@/shared/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

type Props = {
  api: Pick<
    DesktopApi,
    | 'colorScheme'
    | 'setColorScheme'
    | 'onInterfaceZoomChanged'
    | 'setInterfaceZoom'
  >;
};

const schemeDescriptions: Record<ColorScheme, string> = {
  system: 'Follow the system appearance',
  light: 'Always use the light appearance',
  dark: 'Always use the dark appearance',
};

const schemeOptions: SegmentedOption<ColorScheme>[] = [
  { value: 'system', label: 'System', icon: <Monitor /> },
  { value: 'light', label: 'Light', icon: <Sun /> },
  { value: 'dark', label: 'Dark', icon: <Moon /> },
];

function InterfaceSizeRow({ api }: Props) {
  const [zoom, setZoom] = useState<InterfaceZoom>();
  const [error, setError] = useState('');
  useEffect(() => api.onInterfaceZoomChanged(setZoom), [api]);
  const choose = async (next: InterfaceZoom) => {
    setError('');
    try {
      await api.setInterfaceZoom(next);
    } catch (failure) {
      setError(`Could not change the interface size. ${errorDetail(failure)}`);
    }
  };
  return (
    <SettingsRow
      title="Interface size"
      description={error && <StatusMessage tone="error">{error}</StatusMessage>}
    >
      <Select
        value={zoom === undefined ? '' : String(zoom)}
        disabled={zoom === undefined}
        onValueChange={value =>
          void choose(interfaceZoomSchema.parse(Number(value)))
        }
      >
        <SelectTrigger
          aria-label="Interface size"
          size="md"
          className="tabular-nums"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" align="end">
          {interfaceZoomSteps.map(step => (
            <SelectItem key={step} value={String(step)}>
              {step}%
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="ghost"
        size="md"
        aria-label="Reset interface size"
        disabled={zoom === undefined || zoom === defaultInterfaceZoom}
        onClick={() => void choose(defaultInterfaceZoom)}
      >
        Reset
      </Button>
    </SettingsRow>
  );
}

export function AppearanceSettings({ api }: Props) {
  const [scheme, setScheme] = useState<ColorScheme | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(0);
  const confirmed = useRef<ColorScheme | null>(null);
  useEffect(() => {
    let active = true;
    api
      .colorScheme()
      .then(value => {
        if (!active) return;
        confirmed.current ??= value;
        setScheme(previous => previous ?? value);
      })
      .catch((failure: unknown) => {
        if (active)
          setError(
            `Could not read the color scheme. ${errorDetail(failure)} Choose one to set it.`,
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const unsubscribe = window.nesvo.subscribe(event => {
      if (
        event.type !== 'configuration-changed' ||
        event.hostId !== 'local' ||
        event.change.target.area !== 'appearance'
      )
        return;
      void window.nesvo.configuration
        .profile({ action: 'read' })
        .then(profile => {
          if (active && profile.colorScheme) {
            confirmed.current = profile.colorScheme;
            setScheme(profile.colorScheme);
          }
        })
        .catch(() => undefined);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [api]);
  const choose = async (next: ColorScheme) => {
    const attempt = ++request.current;
    setScheme(next);
    setError('');
    try {
      const saved = await api.setColorScheme(next);
      confirmed.current = saved;
      if (attempt === request.current) setScheme(saved);
    } catch (failure) {
      if (attempt !== request.current) return;
      setScheme(confirmed.current);
      setError(`Could not change the color scheme. ${errorDetail(failure)}`);
    }
  };
  return (
    <SettingsSection title="Display">
      <SettingsRow
        title="Theme"
        description={
          <>
            {scheme ? schemeDescriptions[scheme] : 'Choose how Nesvo looks.'}
            {error && <StatusMessage tone="error">{error}</StatusMessage>}
          </>
        }
      >
        <SegmentedControl
          label="Color scheme"
          size="md"
          value={scheme}
          options={schemeOptions}
          disabled={loading}
          onChange={next => void choose(next)}
        />
      </SettingsRow>
      <InterfaceSizeRow api={api} />
    </SettingsSection>
  );
}
