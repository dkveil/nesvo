import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  colorSchemeSchema,
  defaultInterfaceZoom,
  interfaceZoomSchema,
  type ColorScheme,
  type InterfaceZoom,
} from '@nesvo/contracts';

const APPEARANCE_FILE = 'appearance.json';

type Appearance = { colorScheme: ColorScheme; interfaceZoom: InterfaceZoom };
const appearanceSchema = z.object({
  colorScheme: colorSchemeSchema.catch('system'),
  interfaceZoom: interfaceZoomSchema.catch(defaultInterfaceZoom),
});

export const readAppearance = (directory: string): Appearance => {
  const defaults: Appearance = {
    colorScheme: 'system',
    interfaceZoom: defaultInterfaceZoom,
  };
  try {
    const stored: unknown = JSON.parse(
      readFileSync(join(directory, APPEARANCE_FILE), 'utf8'),
    );
    return appearanceSchema.safeParse(stored).data ?? defaults;
  } catch {
    return defaults;
  }
};

export const saveAppearance = (
  directory: string,
  changes: Partial<Appearance>,
) => {
  const target = join(directory, APPEARANCE_FILE);
  const temporary = `${target}.tmp`;
  writeFileSync(
    temporary,
    JSON.stringify({ ...readAppearance(directory), ...changes }),
  );
  renameSync(temporary, target);
};
