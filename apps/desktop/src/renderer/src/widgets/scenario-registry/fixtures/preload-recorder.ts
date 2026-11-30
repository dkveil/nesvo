type PreloadRecorder = {
  preload: unknown;
  take: () => string[];
};

export const createPreloadRecorder = (): PreloadRecorder => {
  const touched = new Set<string>();
  const node = (path: string): unknown =>
    new Proxy(() => undefined, {
      get: (_target, property) => {
        if (typeof property === 'symbol') return undefined;
        if (property === 'then') return node(path);
        const next = path ? `${path}.${property}` : property;
        touched.add(next);
        return node(next);
      },
      apply: () => node(path),
    });
  return {
    preload: node(''),
    take: () => {
      const paths = [...touched].sort();
      touched.clear();
      return paths;
    },
  };
};

export const installScenarioPreload = (recorder: PreloadRecorder) => {
  if (!('nesvo' in window))
    Object.defineProperty(window, 'nesvo', {
      configurable: true,
      value: recorder.preload,
    });
};
