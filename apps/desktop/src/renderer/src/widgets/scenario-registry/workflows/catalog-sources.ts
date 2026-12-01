import type { DefinitionCatalog } from '@nesvo/contracts';

export type CatalogSource = () => Promise<DefinitionCatalog>;

export const loaded =
  (catalog: DefinitionCatalog): CatalogSource =>
  async () =>
    catalog;

export const pendingCatalog: CatalogSource = () =>
  new Promise<DefinitionCatalog>(() => undefined);

export const failingCatalog =
  (message: string): CatalogSource =>
  async () => {
    throw new Error(message);
  };
