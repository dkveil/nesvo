import { useState, type ReactNode } from 'react';

export const ScopedPreload = ({
  preload,
  children,
}: {
  preload: object;
  children: ReactNode;
}) => {
  const [ready, setReady] = useState(false);
  const [mount] = useState(() => (element: HTMLDivElement | null) => {
    if (!element) return;
    const previous = Object.getOwnPropertyDescriptor(window, 'nesvo');
    Object.defineProperty(window, 'nesvo', {
      configurable: true,
      value: preload,
    });
    setReady(true);
    return () => {
      if (previous) Object.defineProperty(window, 'nesvo', previous);
      else Reflect.deleteProperty(window, 'nesvo');
    };
  });
  return (
    <div ref={mount} className="contents">
      {ready && children}
    </div>
  );
};
