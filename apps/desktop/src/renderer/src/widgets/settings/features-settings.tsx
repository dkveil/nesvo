import {
  featureAreas,
  isFeatureAreaVisible,
  type FeatureArea,
  type FeatureStatus,
} from '@nesvo/contracts';
import {
  saveExperimentalFeatures,
  useExperimentalFeatures,
} from '@/features/feature-visibility/experimental-features-store';
import { Badge } from '@/shared/ui/badge';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { Switch } from '@/shared/ui/switch';

const statusLabels: Record<FeatureStatus, string> = {
  core: 'Core',
  experimental: 'Experimental',
  verified: 'Verified',
  retired: 'Retired',
  dev: 'Development',
};

function areaDescription(area: FeatureArea) {
  if (area.accepted)
    return `Accepted on ${area.accepted.date} at ${area.accepted.commit.slice(0, 8)}.`;
  if (area.status === 'dev') return 'Shown in development builds only.';
  if (area.status === 'retired') return 'No longer available.';
  return undefined;
}

export function FeaturesSettings() {
  const setting = useExperimentalFeatures();
  const showAll = setting.mode === 'all';
  const toggleArea = (id: FeatureArea['id'], shown: boolean) => {
    if (setting.mode === 'all') return;
    void saveExperimentalFeatures({
      mode: 'selected',
      areas: shown
        ? [...new Set([...setting.areas, id])]
        : setting.areas.filter(area => area !== id),
    });
  };
  return (
    <div className="space-y-8">
      <SettingsSection
        title="Experimental features"
        description="Experimental areas stay hidden until you show them. Hidden areas keep running, and their Inbox items still arrive. Showing an area never changes permissions."
      >
        <SettingsRow
          title={
            <label htmlFor="settings-experimental-all">
              Show all experimental features
            </label>
          }
          description="Includes areas marked experimental in later versions."
        >
          <Switch
            id="settings-experimental-all"
            checked={showAll}
            onCheckedChange={checked =>
              void saveExperimentalFeatures(
                checked ? { mode: 'all' } : { mode: 'selected', areas: [] },
              )
            }
          />
        </SettingsRow>
        {featureAreas
          .filter(area => area.status === 'experimental')
          .map(area => {
            const switchId = `settings-feature-${area.id}`;
            return (
              <SettingsRow
                key={area.id}
                title={<label htmlFor={switchId}>{area.label}</label>}
              >
                <Switch
                  id={switchId}
                  aria-label={`Show ${area.label}`}
                  checked={isFeatureAreaVisible(area.id, setting, false)}
                  disabled={showAll}
                  onCheckedChange={checked => toggleArea(area.id, checked)}
                />
              </SettingsRow>
            );
          })}
      </SettingsSection>
      <SettingsSection
        title="Other feature areas"
        description="Always shown, except development areas outside development builds and retired areas."
      >
        {featureAreas
          .filter(area => area.status !== 'experimental')
          .map(area => (
            <SettingsRow
              key={area.id}
              title={area.label}
              description={areaDescription(area)}
            >
              <Badge appearance="outline" data-feature-status={area.status}>
                {statusLabels[area.status]}
              </Badge>
            </SettingsRow>
          ))}
      </SettingsSection>
    </div>
  );
}
