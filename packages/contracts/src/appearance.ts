import { z } from 'zod';

export const colorSchemes = ['system', 'light', 'dark'] as const;
export const colorSchemeSchema = z.enum(colorSchemes);
export type ColorScheme = z.infer<typeof colorSchemeSchema>;
export const appliedColorSchemes = ['light', 'dark'] as const;
export const appliedColorSchemeSchema = z.enum(appliedColorSchemes);
export type AppliedColorScheme = z.infer<typeof appliedColorSchemeSchema>;

export const interfaceZoomSteps = [
  50, 67, 80, 90, 100, 110, 125, 150, 175, 200,
] as const;
export const interfaceZoomSchema = z.literal(interfaceZoomSteps);
export type InterfaceZoom = z.infer<typeof interfaceZoomSchema>;
export const defaultInterfaceZoom = 100 satisfies InterfaceZoom;
