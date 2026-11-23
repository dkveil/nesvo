import {
  configurationFileAreaSchema,
  type ConfigurationArea,
  type ConfigurationGrantArea,
} from '@nesvo/contracts';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { StatusMessage } from '@/shared/ui/status-message';
import {
  grantAreaLabels,
  verbLabels,
  type EditableGrant,
} from './configuration-device-grant-rules';

export function DeviceGrantsEditor({
  areas,
  grants,
  onChange,
  decisionsAvailable,
}: {
  areas: readonly ConfigurationArea[];
  grants: EditableGrant[];
  onChange: (grants: EditableGrant[]) => void;
  decisionsAvailable: boolean;
}) {
  const offered: ConfigurationGrantArea[] = [
    'all',
    ...(decisionsAvailable ? (['decisions'] as const) : []),
    ...areas,
  ];
  const update = (
    area: ConfigurationGrantArea,
    fn: (grant: EditableGrant) => EditableGrant,
  ) => onChange(grants.map(grant => (grant.area === area ? fn(grant) : grant)));
  return (
    <>
      {offered.map(area => {
        const grant = grants.find(item => item.area === area);
        const fileArea = configurationFileAreaSchema.safeParse(area).success;
        const verbs =
          area === 'decisions'
            ? (['read', 'apply'] as const)
            : (['read', 'propose', 'apply'] as const);
        return (
          <div key={area} className="space-y-1.5 rounded-control px-1 py-1">
            <label className="flex items-center gap-2 text-ui">
              <Checkbox
                checked={!!grant}
                onCheckedChange={checked =>
                  onChange(
                    checked
                      ? [
                          ...grants,
                          {
                            area,
                            global: true,
                            projects: [],
                            verbs: ['read'],
                            direct: false,
                          },
                        ]
                      : grants.filter(item => item.area !== area),
                  )
                }
              />
              {grantAreaLabels[area]}
            </label>
            {grant && (
              <div className="flex flex-wrap items-center gap-3 pl-5 text-xs">
                {verbs.map(verb => (
                  <label key={verb} className="flex items-center gap-1.5">
                    <Checkbox
                      checked={grant.verbs.includes(verb)}
                      onCheckedChange={checked =>
                        update(area, current => ({
                          ...current,
                          verbs: checked
                            ? [...current.verbs, verb]
                            : current.verbs.filter(item => item !== verb),
                          direct:
                            verb === 'apply' && !checked
                              ? false
                              : current.direct,
                        }))
                      }
                    />
                    {verbLabels[verb]}
                  </label>
                ))}
                {area !== 'decisions' && grant.verbs.includes('apply') && (
                  <label className="flex items-center gap-1.5">
                    <Checkbox
                      checked={!!grant.direct}
                      onCheckedChange={checked =>
                        update(area, current => ({
                          ...current,
                          direct: checked === true,
                        }))
                      }
                    />
                    Direct apply
                  </label>
                )}
                {fileArea && (
                  <label className="flex items-center gap-1.5">
                    <Checkbox
                      checked={grant.global}
                      onCheckedChange={checked =>
                        update(area, current => ({
                          ...current,
                          global: checked === true,
                        }))
                      }
                    />
                    Global
                  </label>
                )}
              </div>
            )}
            {grant && fileArea && (
              <Field
                id={'config-project-root-' + area}
                label="Project root"
                hint="Optional absolute path on this computer."
              >
                <Input
                  id={'config-project-root-' + area}
                  value={grant.projects[0] ?? ''}
                  onChange={event => {
                    const path = event.target.value;
                    update(area, current => ({
                      ...current,
                      projects: path ? [path] : [],
                    }));
                  }}
                />
              </Field>
            )}
          </div>
        );
      })}
      <StatusMessage>
        Without direct apply, changes from this device wait for your
        confirmation in Change history. Direct apply records a receipt and
        offers Undo.
      </StatusMessage>
    </>
  );
}
