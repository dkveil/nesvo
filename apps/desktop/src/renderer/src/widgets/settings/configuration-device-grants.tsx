import { Text } from '@/shared/ui/text';
import type { ConfigurationGrantArea } from '@nesvo/contracts';
import { SectionLabel } from '@/shared/ui/section-label';
import { SelectField } from '@/shared/ui/select-field';
import {
  accessLabels,
  decisionLabels,
  runtimeLabels,
  grantAreaLabels,
  grantGroups,
  levelOf,
  withLevel,
  type AccessLevel,
  type EditableGrant,
} from './configuration-device-grant-rules';

function AccessPicker({
  area,
  grants,
  onChange,
}: {
  area: ConfigurationGrantArea;
  grants: EditableGrant[];
  onChange: (grants: EditableGrant[]) => void;
}) {
  const labels =
    area === 'runtime'
      ? runtimeLabels
      : area === 'decisions'
        ? decisionLabels
        : accessLabels;
  const level = levelOf(grants.find(grant => grant.area === area));
  return (
    <div className="flex h-8 items-center justify-between gap-3">
      <Text size="ui" className="truncate">
        {grantAreaLabels[area]}
      </Text>
      <SelectField
        value={level}
        onValueChange={value =>
          onChange(withLevel(grants, area, value as AccessLevel))
        }
        variant="ghost"
        aria-label={`Access to ${grantAreaLabels[area]}`}
        align="end"
        className="shrink-0"
        fullWidth={false}
        options={Object.entries(labels).map(([value, label]) => ({
          value: value,
          label: label,
        }))}
      />
    </div>
  );
}

export function DeviceGrantsEditor({
  areas,
  grants,
  onChange,
  decisionsAvailable,
}: {
  areas: readonly ConfigurationGrantArea[];
  grants: EditableGrant[];
  onChange: (grants: EditableGrant[]) => void;
  decisionsAvailable: boolean;
}) {
  const all = grants.some(grant => grant.area === 'all');
  const offered = new Set<ConfigurationGrantArea>([
    ...areas,
    ...(decisionsAvailable ? (['decisions'] as const) : []),
  ]);
  return (
    <div className="space-y-3">
      <AccessPicker
        area="all"
        grants={grants}
        onChange={next =>
          onChange(
            next.some(grant => grant.area === 'all')
              ? next.filter(
                  grant => grant.area === 'all' || grant.area === 'runtime',
                )
              : next,
          )
        }
      />
      {decisionsAvailable && (
        <AccessPicker area="runtime" grants={grants} onChange={onChange} />
      )}
      {!all &&
        grantGroups.map(group => {
          const shown = group.areas.filter(area => offered.has(area));
          if (!shown.length) return null;
          return (
            <section key={group.title} className="space-y-1">
              <SectionLabel>{group.title}</SectionLabel>
              <Text as="p" size="2xs" tone="subtle">
                {group.hint}
              </Text>
              <div className="grid grid-cols-2 gap-x-6">
                {shown.map(area => (
                  <AccessPicker
                    key={area}
                    area={area}
                    grants={grants}
                    onChange={onChange}
                  />
                ))}
              </div>
            </section>
          );
        })}
    </div>
  );
}
