import type { ConfigurationGrantArea } from '@nesvo/contracts';
import { SectionLabel } from '@/shared/ui/section-label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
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
      <span className="truncate text-ui">{grantAreaLabels[area]}</span>
      <Select
        value={level}
        onValueChange={value =>
          onChange(withLevel(grants, area, value as AccessLevel))
        }
      >
        <SelectTrigger
          variant="ghost"
          aria-label={`Access to ${grantAreaLabels[area]}`}
          className="shrink-0"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {Object.entries(labels).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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
              <SectionLabel className="px-0">{group.title}</SectionLabel>
              <p className="text-2xs text-subtle-foreground">{group.hint}</p>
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
