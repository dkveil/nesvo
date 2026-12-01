import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import {
  scenarioRegistry,
  scenarioSets,
} from '@/widgets/scenario-registry/registry';

const directory = new URL('../generated/', import.meta.url);
const setLabels = new Map(scenarioSets.map(set => [set.id, set.label]));
const files = new Map<string, string>();
const ids = new Set<string>();

for (const entry of scenarioRegistry) {
  const file = `${entry.set}-${entry.area}.stories.ts`;
  const key = entry.id.replace(/[^a-z0-9]/gi, '').toLowerCase();
  if (!key || ids.has(key))
    throw new Error(`Invalid or duplicate scenario ID: ${entry.id}`);
  ids.add(key);

  const title =
    entry.area === 'gaps'
      ? 'Additional'
      : `${setLabels.get(entry.set)}/${entry.areaTitle}`;
  const meta = `import { scenarioStory } from '../src/scenario-story';
export default { title: ${JSON.stringify(title)}, parameters: { layout: 'fullscreen' } };
`;
  const name = JSON.stringify(`${entry.id} · ${entry.name}`);
  const tags = 'blocked' in entry ? "tags: ['blocked']," : '';
  const story = `export const scenario_${key} = {
  ...scenarioStory(${JSON.stringify(entry.id)}),
  name: ${name},
  ${tags}
};
`;
  files.set(file, (files.get(file) ?? meta) + story);
}

await mkdir(directory, { recursive: true });
for (const file of await readdir(directory)) {
  if (file.endsWith('.stories.ts') && !files.has(file)) {
    await unlink(new URL(file, directory));
  }
}
for (const [file, contents] of files) {
  await writeFile(new URL(file, directory), contents);
}
