import type { ReactNode } from 'react';

export const ScenarioPadding = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col items-start gap-3 p-4">{children}</div>
);
