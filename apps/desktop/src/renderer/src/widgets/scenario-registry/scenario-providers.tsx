import type { ReactNode } from 'react';
import { TooltipProvider } from '@/shared/ui/tooltip';

export const ScenarioProviders = ({ children }: { children: ReactNode }) => (
  <TooltipProvider>{children}</TooltipProvider>
);
