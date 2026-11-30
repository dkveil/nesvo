import {
  featureArea,
  showExperimentalAreas,
  type FeatureAreaId,
} from '@nesvo/contracts';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/status-message';
import {
  saveExperimentalFeatures,
  useExperimentalFeatures,
} from './experimental-features-store';
import { useFeatureVisibility } from './use-feature-visibility';

type HiddenFeatureNoticeProps = {
  areas: readonly (FeatureAreaId | undefined)[];
  className?: string;
};

export function HiddenFeatureNotice({
  areas,
  className,
}: HiddenFeatureNoticeProps) {
  const setting = useExperimentalFeatures();
  const visible = useFeatureVisibility();
  const hidden = [...new Set(areas)].filter(
    (area): area is FeatureAreaId =>
      !!area && featureArea(area).status === 'experimental' && !visible(area),
  );
  if (!hidden.length) return null;
  return (
    <StatusMessage
      variant="notice"
      data-hidden-feature-notice=""
      className={className}
      actions={
        <Button
          type="button"
          size="xs"
          variant="quiet"
          onClick={() =>
            void saveExperimentalFeatures(
              showExperimentalAreas(setting, hidden),
            )
          }
        >
          Show {hidden.length === 1 ? 'this feature' : 'these features'}
        </Button>
      }
    >
      From hidden experimental features:{' '}
      {hidden.map(area => featureArea(area).label).join('; ')}.
    </StatusMessage>
  );
}
