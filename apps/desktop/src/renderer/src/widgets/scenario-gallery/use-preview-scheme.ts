import { useEffect, useState } from 'react';

export type PreviewScheme = 'dark' | 'light';

const appliedScheme = (): PreviewScheme =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light';

export const usePreviewScheme = () => {
  const [initial] = useState(appliedScheme);
  const [scheme, setScheme] = useState<PreviewScheme>(initial);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', scheme === 'dark');
  }, [scheme]);
  useEffect(
    () => () => {
      document.documentElement.classList.toggle('dark', initial === 'dark');
    },
    [initial],
  );
  return [scheme, setScheme] as const;
};
