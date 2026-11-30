import { createContext } from 'react';
import type { DesktopApi } from '@nesvo/contracts';

export type SkillApi = Pick<DesktopApi, 'discoverSkills'> &
  Partial<Pick<DesktopApi, 'listClaudeCommands'>>;

export const desktopSkillApi: SkillApi = {
  discoverSkills: (...args) => window.nesvo.discoverSkills(...args),
  listClaudeCommands: (...args) => window.nesvo.listClaudeCommands(...args),
};

export const SkillApiContext = createContext<SkillApi>(desktopSkillApi);
