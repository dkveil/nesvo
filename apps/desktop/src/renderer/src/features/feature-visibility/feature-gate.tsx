import type { ReactNode } from 'react';
import type { FeatureAreaId } from '@nesvo/contracts';
import { useFeatureVisibility } from './use-feature-visibility';

type FeatureGateProps = {
  area: FeatureAreaId;
  children: ReactNode;
};

export function FeatureGate({ area, children }: FeatureGateProps) {
  return useFeatureVisibility()(area) ? children : null;
}
