import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { Tabs } from '@/shared/ui/tabs';
import { createFixtureClock } from './fixtures/fixture-clock';
import { chatScenarioSet } from './chat';
import { sessionListScenarioSet } from './session-list';
import type { Scenario, ScenarioArea, ScenarioGallerySet } from './scenario';
import { ScenarioNavigator } from './scenario-navigator';
import { ScenarioStage } from './scenario-stage';
import { usePreviewScheme } from './use-preview-scheme';

type Selection = { set: ScenarioGallerySet['id']; areaId: string; id: string };

const sets: ScenarioGallerySet[] = [sessionListScenarioSet, chatScenarioSet];

const setById = (id: ScenarioGallerySet['id']) =>
  sets.find(set => set.id === id) ?? sessionListScenarioSet;

const firstSelection = (set: ScenarioGallerySet): Selection => ({
  set: set.id,
  areaId: set.areas[0]?.id ?? '',
  id: set.areas[0]?.scenarios[0]?.id ?? '',
});

export default function ScenarioGallery() {
  const [scheme, setScheme] = usePreviewScheme();
  const [selection, setSelection] = useState<Selection>(() =>
    firstSelection(sessionListScenarioSet),
  );
  const [stacked, setStacked] = useState(false);
  const [context] = useState(() => ({
    clock: createFixtureClock(Date.now()),
  }));
  const set = setById(selection.set);
  const area =
    set.areas.find(item => item.id === selection.areaId) ?? set.areas[0];
  const scenario =
    area?.scenarios.find(item => item.id === selection.id) ??
    area?.scenarios[0];
  const select = (next: Scenario, nextArea: ScenarioArea) => {
    setStacked(false);
    setSelection({ set: set.id, areaId: nextArea.id, id: next.id });
  };
  const selectArea = (nextArea: ScenarioArea) => {
    setStacked(true);
    setSelection({
      set: set.id,
      areaId: nextArea.id,
      id: nextArea.scenarios[0]?.id ?? '',
    });
  };
  return (
    <div className="space-y-4" data-testid="scenario-gallery">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="text-title font-semibold tracking-tight">
              Scenarios
            </h1>
            <p className="helper-text">
              Production components with typed fixture data. Development builds
              only.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SegmentedControl
              label="Layout"
              size="md"
              value={stacked ? 'stacked' : 'single'}
              onChange={value => setStacked(value === 'stacked')}
              options={[
                { value: 'single', label: 'Single' },
                { value: 'stacked', label: 'Area' },
              ]}
            />
            <SegmentedControl
              label="Preview appearance"
              size="md"
              value={scheme}
              onChange={setScheme}
              options={[
                { value: 'dark', label: 'Dark', icon: <Moon /> },
                { value: 'light', label: 'Light', icon: <Sun /> },
              ]}
            />
          </div>
        </div>
        <Tabs
          label="Gallery"
          idPrefix="scenario-gallery"
          value={set.id}
          onChange={id => {
            setStacked(false);
            setSelection(firstSelection(setById(id)));
          }}
          options={sets.map(item => ({
            value: item.id,
            label: item.label,
            count: item.areas.reduce(
              (total, entry) => total + entry.scenarios.length,
              0,
            ),
          }))}
        />
      </header>
      <div className="grid grid-cols-[15rem_minmax(0,1fr)] items-start gap-4">
        <div className="sticky top-0 flex max-h-[calc(100vh-8rem)] min-h-0 flex-col">
          <ScenarioNavigator
            areas={set.areas}
            selectedId={stacked ? '' : (scenario?.id ?? '')}
            onSelect={select}
            onSelectArea={selectArea}
          />
        </div>
        <div className="min-w-0 space-y-8">
          {stacked && area
            ? area.scenarios.map(item => (
                <ScenarioStage
                  key={item.id}
                  scenario={item}
                  context={context}
                  stacked
                />
              ))
            : scenario && (
                <ScenarioStage
                  key={scenario.id}
                  scenario={scenario}
                  context={context}
                />
              )}
        </div>
      </div>
    </div>
  );
}
