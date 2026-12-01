import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import type { StorybookConfig } from '@storybook/react-vite';
import { mergeConfig } from 'vite';

const renderer = fileURLToPath(
  new URL('../../desktop/src/renderer/src', import.meta.url),
);

export const framework = '@storybook/react-vite';
export const stories = [
  '../generated/*.stories.ts',
  '../src/**/*.stories.@(ts|tsx)',
];
export const addons = ['@storybook/addon-a11y', '@storybook/addon-themes'];
export const core = { disableTelemetry: true };

export const viteFinal: NonNullable<StorybookConfig['viteFinal']> = config =>
  mergeConfig(config, {
    resolve: { alias: { '@': renderer } },
    plugins: [tailwindcss()],
  });
