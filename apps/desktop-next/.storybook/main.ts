import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import type { StorybookConfig } from '@storybook/react-vite';
import { mergeConfig } from 'vite';

const renderer = fileURLToPath(new URL('../src/renderer/src', import.meta.url));

export const framework = '@storybook/react-vite';
export const stories = ['../src/renderer/src/storybook/stories/*.stories.tsx'];
export const addons = ['@storybook/addon-a11y'];
export const core = { disableTelemetry: true };

export const viteFinal: NonNullable<StorybookConfig['viteFinal']> = config =>
  mergeConfig(config, {
    resolve: { alias: { '@': renderer } },
    plugins: [tailwindcss()],
  });
