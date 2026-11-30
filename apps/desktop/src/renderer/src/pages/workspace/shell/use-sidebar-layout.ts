import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type TransitionEvent,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import { readSidebarOpen, saveSidebarOpen } from '../sidebar-preference';
import {
  clampSidebarWidth,
  readSidebarWidth,
  saveSidebarWidth,
} from '../sidebar-width';

export function useSidebarLayout() {
  const [sidebar, setSidebar] = useState(() => ({
    open: readSidebarOpen(),
    moving: false,
  }));
  const sidebarOpen = sidebar.open;
  const isMac = document.documentElement.dataset.platform === 'mac';
  const [fullScreen, setFullScreen] = useState(false);
  useEffect(() => {
    if (isMac) return window.nesvo.onFullScreenChanged(setFullScreen);
  }, [isMac]);
  const macWindowed = isMac && !fullScreen;
  const sidebarShown = sidebar.open || sidebar.moving;
  const [sidebarWidth, setSidebarWidth] = useState(readSidebarWidth);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const visibleSidebarWidth = clampSidebarWidth(sidebarWidth, viewportWidth);
  const sidebarToggle = useRef<HTMLButtonElement | null>(null);
  const navigationToggle = useRef<HTMLButtonElement | null>(null);
  const headerActionsTrigger = useRef<HTMLButtonElement>(null);
  return {
    sidebar,
    setSidebar,
    sidebarOpen,
    macWindowed,
    sidebarShown,
    sidebarWidth,
    setSidebarWidth,
    viewportWidth,
    setViewportWidth,
    visibleSidebarWidth,
    sidebarToggle,
    navigationToggle,
    headerActionsTrigger,
  };
}

type UseSidebarLayoutEffectsInput = {
  sidebarOpen: boolean;
  sidebarWidth: number;
  setViewportWidth: Dispatch<SetStateAction<number>>;
  setSidebar: Dispatch<SetStateAction<{ open: boolean; moving: boolean }>>;
  sidebarToggle: RefObject<HTMLButtonElement | null>;
};

export function useSidebarLayoutEffects({
  sidebarOpen,
  sidebarWidth,
  setViewportWidth,
  setSidebar,
  sidebarToggle,
}: UseSidebarLayoutEffectsInput) {
  useEffect(() => {
    saveSidebarOpen(sidebarOpen);
  }, [sidebarOpen]);
  useEffect(() => {
    saveSidebarWidth(sidebarWidth);
  }, [sidebarWidth]);
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [setViewportWidth]);
  const setSidebarOpen = useCallback(
    (open: boolean) => {
      const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      setSidebar(current =>
        current.open === open ? current : { open, moving: !reducedMotion },
      );
    },
    [setSidebar],
  );
  const settleSidebar = (event: TransitionEvent<HTMLDivElement>) => {
    if (
      event.target === event.currentTarget &&
      event.propertyName === '--sidebar-extent'
    )
      setSidebar(current => ({ ...current, moving: false }));
  };
  const toggleSidebar = useCallback(
    (open: boolean) => {
      setSidebarOpen(open);
      requestAnimationFrame(() => sidebarToggle.current?.focus());
    },
    [setSidebarOpen, sidebarToggle],
  );
  return { setSidebarOpen, settleSidebar, toggleSidebar };
}
