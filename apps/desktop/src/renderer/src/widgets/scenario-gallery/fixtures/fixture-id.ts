const ID_PREFIX = '5ce0';

export const fixtureId = (namespace: number, index: number) =>
  `${ID_PREFIX}${String(namespace).padStart(4, '0')}-0000-4000-8000-${String(index).padStart(12, '0')}`;

export const FIXTURE_HASH = 'a'.repeat(64);
export const FIXTURE_COMMIT = '3f9c2e1b7d4a6f8e0c5b9a1d2e3f4a5b6c7d8e9f';

export const createIdSequence = (namespace: number) => {
  let next = 0;
  return () => fixtureId(namespace, ++next);
};
