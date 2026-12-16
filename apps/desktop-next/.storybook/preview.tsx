import type { Preview } from '@storybook/react-vite';
import '@fontsource-variable/inter';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { installFakePreload } from '@/storybook/fake-preload';
import './preview.css';

document.documentElement.classList.add('dark');

export const beforeEach: Preview['beforeEach'] = ({ parameters }) => {
  installFakePreload(parameters.nesvo);
};

export const decorators: Preview['decorators'] = [
  Story => (
    <TooltipProvider>
      <div className="h-dvh overflow-hidden bg-background text-foreground">
        <Story />
      </div>
    </TooltipProvider>
  ),
];

export const parameters: Preview['parameters'] = {
  layout: 'fullscreen',
  backgrounds: { disable: true },
  viewport: {
    options: {
      desktop: {
        name: 'Desktop 1280 x 800',
        styles: { width: '1280px', height: '800px' },
        type: 'desktop',
      },
    },
  },
  options: {
    storySort: {
      order: [
        'Session list',
        'New session',
        'Conversation',
        'Approvals',
        'Mode picker',
        'Full access dialogs',
        'Connection',
      ],
    },
  },
};

export const initialGlobals: Preview['initialGlobals'] = {
  viewport: { value: 'desktop', isRotated: false },
};
