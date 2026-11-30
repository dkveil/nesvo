import { useCallback } from 'react';
import { isFeatureAreaVisible, type FeatureAreaId } from '@nesvo/contracts';
import { useExperimentalFeatures } from './experimental-features-store';

export type FeatureVisibility = (area: FeatureAreaId | undefined) => boolean;

export function useFeatureVisibility(): FeatureVisibility {
  const setting = useExperimentalFeatures();
  return useCallback(
    area => !area || isFeatureAreaVisible(area, setting, import.meta.env.DEV),
    [setting],
  );
}
