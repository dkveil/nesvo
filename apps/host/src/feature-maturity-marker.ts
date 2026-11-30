import {
  experimentalFeatureMarker,
  featureAreaOfConfigurationArea,
  featureAreaOfExternalTool,
  featureAreaOfRuntimeOperation,
  featureAreas,
  type ConfigurationCommand,
  type FeatureAreaId,
} from '@nesvo/contracts';

export function configurationCommandFeatureArea(
  command: ConfigurationCommand,
): FeatureAreaId | undefined {
  switch (command.operation) {
    case 'runtime':
      return featureAreaOfRuntimeOperation[command.command.kind];
    case 'list':
      return featureAreaOfConfigurationArea[command.input.area];
    case 'get':
      return featureAreaOfConfigurationArea[command.target.area];
    case 'propose':
    case 'apply':
      return featureAreaOfConfigurationArea[command.mutation.target.area];
    default:
      return undefined;
  }
}

export const externalToolFeatureArea = (name: string) =>
  featureAreaOfExternalTool[name];

export function withExperimentalMarker<T>(value: T, area?: FeatureAreaId) {
  const marker = experimentalFeatureMarker(area);
  return marker && value && typeof value === 'object' && !Array.isArray(value)
    ? { ...value, experimental: marker }
    : value;
}

export function experimentalMarkerLine(area?: FeatureAreaId) {
  const marker = experimentalFeatureMarker(area);
  return marker ? `Experimental feature area: ${marker.label}\n` : '';
}

export const featureAreaListing = () => ({
  ok: true as const,
  kind: 'feature-areas' as const,
  areas: featureAreas,
  setting: { area: 'settings', key: 'experimental-features' } as const,
});
