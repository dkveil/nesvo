import { withThemeByClassName } from '@storybook/addon-themes';
import type { Preview } from '@storybook/react-vite';
import '@fontsource-variable/inter';
import '@fontsource-variable/geist';
import {
  createPreloadRecorder,
  installScenarioPreload,
} from '@/widgets/scenario-registry/fixtures/preload-recorder';
import { ScenarioProviders } from '@/widgets/scenario-registry/scenario-providers';
import './preview.css';

installScenarioPreload(createPreloadRecorder());

export const decorators: Preview['decorators'] = [
  withThemeByClassName({
    themes: { dark: 'dark', light: '' },
    defaultTheme: 'dark',
    parentSelector: 'html',
  }),
  Story => (
    <ScenarioProviders>
      <Story />
    </ScenarioProviders>
  ),
];

export const parameters: Preview['parameters'] = {
  options: {
    storySort: { order: ['Session list', 'Chat', 'Additional', 'Catalog'] },
  },
};
