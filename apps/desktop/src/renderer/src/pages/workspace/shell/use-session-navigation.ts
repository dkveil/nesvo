import { useEffect, useRef, useState, type RefObject } from 'react';
import { entityKey } from '@/shared/lib/host-key';
import { readSidebarOpen } from '../sidebar-preference';
import {
  readSessionFilter,
  saveSessionFilter,
} from '../session-filter-preference';
import {
  focusSidebarSession,
  isSidebarSessionFocused,
  sidebarSection,
  sidebarSessionKeys,
} from '../sidebar-order';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import type { SessionFilterKeys, SessionFilter } from '@/entities/session';

type UseSessionFilterInput = {
  selectedKey: string;
};

export function useSessionFilter({ selectedKey }: UseSessionFilterInput) {
  const [sessionFilter, setSessionFilter] = useState(readSessionFilter);
  const lastSelection = useRef({ current: '', previous: '' });
  useEffect(() => {
    saveSessionFilter(sessionFilter);
  }, [sessionFilter]);
  useEffect(() => {
    const last = lastSelection.current;
    if (!selectedKey || selectedKey === last.current) return;
    lastSelection.current = { current: selectedKey, previous: last.current };
  }, [selectedKey]);
  return { sessionFilter, setSessionFilter, lastSelection };
}

type UseSessionNavigationInput = {
  store: WorkspaceStore;
  sessionFilter: SessionFilter;
  filterKeys: SessionFilterKeys;
  select: (id: string, targetId?: string) => void;
  selectedKey: string;
  browsing: boolean;
  creating: boolean;
  lastSelection: RefObject<{ current: string; previous: string }>;
  setSidebarOpen: (open: boolean) => void;
};

export function useSessionNavigation({
  store,
  sessionFilter,
  filterKeys,
  select,
  selectedKey,
  browsing,
  creating,
  lastSelection,
  setSidebarOpen,
}: UseSessionNavigationInput) {
  const sessionOrder = () => {
    const visible = sidebarSessionKeys();
    if (visible.length > 0) return visible;
    return store.sessions
      .filter(
        session =>
          !session.archivedAt &&
          !session.scheduledJobId &&
          (sessionFilter === 'all' ||
            filterKeys[sessionFilter].has(entityKey(session))),
      )
      .map(entityKey);
  };
  const goToSession = (key: string) => {
    const followFocus = isSidebarSessionFocused();
    select(key);
    if (followFocus)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => focusSidebarSession(key)),
      );
  };
  const stepSession = (direction: 1 | -1) => {
    const order = sessionOrder();
    const index = order.indexOf(selectedKey);
    const next =
      index === -1
        ? order[direction === 1 ? 0 : order.length - 1]
        : order[index + direction];
    if (next) goToSession(next);
  };
  const nextNeedsMe = () => {
    const needs = filterKeys['needs-me'];
    const visible = sidebarSessionKeys();
    const order = [
      ...visible,
      ...store.sessions.map(entityKey).filter(key => !visible.includes(key)),
    ].filter(key => needs.has(key));
    const next = order[(order.indexOf(selectedKey) + 1) % order.length];
    if (next && (next !== selectedKey || browsing || creating))
      goToSession(next);
  };
  const lastSession = () => {
    const key = lastSelection.current.previous;
    if (key && store.sessions.some(session => entityKey(session) === key))
      goToSession(key);
  };
  const isWide = () => window.matchMedia('(min-width: 768px)').matches;
  const jumpToSection = (index: number) => {
    const jump = () => {
      const target = sidebarSection(index);
      const key = target?.sessionKey;
      if (!key) {
        target?.heading?.focus();
        return;
      }
      select(key);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => focusSidebarSession(key)),
      );
    };
    if (readSidebarOpen() || !isWide()) {
      jump();
      return;
    }
    setSidebarOpen(true);
    requestAnimationFrame(() => requestAnimationFrame(jump));
  };
  return {
    goToSession,
    stepSession,
    nextNeedsMe,
    lastSession,
    isWide,
    jumpToSection,
  };
}
