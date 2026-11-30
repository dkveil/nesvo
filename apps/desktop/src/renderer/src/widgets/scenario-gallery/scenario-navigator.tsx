import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { ListRow } from '@/shared/ui/list-row';
import { SearchField } from '@/shared/ui/search-field';
import { SectionLabel } from '@/shared/ui/section-label';
import { EmptyState } from '@/shared/ui/empty-state';
import {
  isBlockedScenario,
  type Scenario,
  type ScenarioArea,
} from './scenario';

type ScenarioNavigatorProps = {
  areas: ScenarioArea[];
  selectedId: string;
  onSelect: (scenario: Scenario, area: ScenarioArea) => void;
  onSelectArea: (area: ScenarioArea) => void;
};

const matchesQuery = (scenario: Scenario, query: string) =>
  `${scenario.id} ${scenario.name}`
    .toLocaleLowerCase()
    .includes(query.trim().toLocaleLowerCase());

export const ScenarioNavigator = ({
  areas,
  selectedId,
  onSelect,
  onSelectArea,
}: ScenarioNavigatorProps) => {
  const [query, setQuery] = useState('');
  const visible = areas
    .map(area => ({
      area,
      scenarios: area.scenarios.filter(scenario =>
        matchesQuery(scenario, query),
      ),
    }))
    .filter(({ scenarios }) => scenarios.length > 0);
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <SearchField
        variant="field"
        aria-label="Search situations"
        placeholder="Search situations"
        value={query}
        onChange={event => setQuery(event.target.value)}
        onClear={() => setQuery('')}
      />
      <nav
        aria-label="Situations"
        className="min-h-0 flex-1 space-y-3 overflow-y-auto"
      >
        {visible.map(({ area, scenarios }) => (
          <section key={area.id} aria-label={area.title}>
            <SectionLabel
              inset
              count={scenarios.length}
              action={
                <Button
                  variant="quiet"
                  size="xs"
                  aria-label={`Show all ${area.title}`}
                  data-scenario-area={area.id}
                  onClick={() => onSelectArea(area)}
                >
                  Show all
                </Button>
              }
            >
              {area.title}
            </SectionLabel>
            <ul className="flex flex-col gap-0.5">
              {scenarios.map(scenario => (
                <li key={scenario.id}>
                  <ListRow
                    density="two-line"
                    title={scenario.name}
                    description={
                      isBlockedScenario(scenario)
                        ? `${scenario.id} · Blocked by host coupling`
                        : scenario.id
                    }
                    selected={scenario.id === selectedId}
                    mainProps={{
                      'data-scenario': scenario.id,
                      'aria-current':
                        scenario.id === selectedId ? 'true' : undefined,
                    }}
                    onClick={() => onSelect(scenario, area)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
        {visible.length === 0 && (
          <EmptyState size="sm" title="No matching situations." />
        )}
      </nav>
    </div>
  );
};
