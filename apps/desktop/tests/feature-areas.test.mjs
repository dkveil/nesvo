import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  featureArea,
  featureAreas,
  isFeatureAreaId,
} from '../../../packages/contracts/src/feature-maturity.ts';
import {
  featureFolderAreas,
  widgetAreas,
} from '../src/renderer/src/features/feature-visibility/surface-areas.ts';

const renderer = new URL('../src/renderer/src/', import.meta.url);

async function surfaceNames(layer) {
  const entries = await readdir(new URL(`${layer}/`, renderer), {
    withFileTypes: true,
  });
  return entries.map(entry =>
    entry.isDirectory() ? entry.name : entry.name.replace(/\.tsx?$/, ''),
  );
}

async function settingsPageAreas() {
  const source = await readFile(
    new URL('widgets/settings/settings-pages.ts', renderer),
    'utf8',
  );
  const ids = [...source.matchAll(/^\s+id: '([a-z-]+)'/gm)].map(
    match => match[1],
  );
  const pages = [
    ...source.matchAll(
      /^\s+id: '([a-z-]+)'(?: as const)?,\n\s+area: '([a-z-]+)'/gm,
    ),
  ].map(([, id, area]) => ({ id, area }));
  const declared = [
    ...source
      .match(/export type SettingsPage =([^;]+);/)[1]
      .matchAll(/'([a-z-]+)'/g),
  ].map(match => match[1]);
  return { ids, pages, declared };
}

test('every renderer widget and feature folder belongs to a registry area', async () => {
  for (const [layer, map] of [
    ['widgets', widgetAreas],
    ['features', featureFolderAreas],
  ]) {
    const names = await surfaceNames(layer);
    for (const name of names)
      assert.ok(
        Object.hasOwn(map, name),
        `${layer}/${name} belongs to no feature area; add it to surface-areas.ts`,
      );
    for (const [name, area] of Object.entries(map)) {
      assert.ok(names.includes(name), `${layer}/${name} no longer exists`);
      assert.ok(
        isFeatureAreaId(area),
        `${layer}/${name}: unknown area ${area}`,
      );
    }
  }
});

test('every Settings page belongs to a registry area', async () => {
  const { ids, pages, declared } = await settingsPageAreas();
  assert.deepEqual(
    pages.map(page => page.id),
    ids,
    'Each Settings page entry names its area right after its id',
  );
  assert.deepEqual([...ids].sort(), [...declared].sort());
  for (const page of pages)
    assert.ok(isFeatureAreaId(page.area), `${page.id}: unknown area`);
});

test('every active area has a surface and statuses follow the promotion rule', async () => {
  const { pages } = await settingsPageAreas();
  const used = new Set([
    ...Object.values(widgetAreas),
    ...Object.values(featureFolderAreas),
    ...pages.map(page => page.area),
  ]);
  assert.equal(
    new Set(featureAreas.map(area => area.id)).size,
    featureAreas.length,
  );
  for (const area of featureAreas) {
    assert.match(area.id, /^[a-z][a-z0-9-]*$/);
    if (area.status !== 'retired')
      assert.ok(used.has(area.id), `${area.id} has no renderer surface`);
    assert.equal(
      area.status === 'verified',
      !!area.accepted,
      `${area.id}: only verified areas record an acceptance`,
    );
  }
});

test('owner-chosen core surfaces stay in core areas', async () => {
  const { pages } = await settingsPageAreas();
  const pageArea = id => pages.find(page => page.id === id)?.area;
  assert.equal(pageArea('devices'), 'basic-settings');
  assert.equal(pageArea('data'), 'basic-settings');
  assert.equal(pageArea('sharing'), 'privacy-sharing');
  assert.equal(featureArea(widgetAreas['provider-rail']).status, 'core');
  assert.equal(featureArea(widgetAreas.costs).status, 'experimental');
  assert.equal(featureArea('workflows').label, 'Workflows');
});
