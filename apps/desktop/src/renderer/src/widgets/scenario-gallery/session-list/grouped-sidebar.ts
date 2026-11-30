import type { Session } from '@/entities/session';
import type { ScenarioContext } from '../scenario';
import { buildGroup, buildHousekeeping } from '../fixtures/housekeeping';
import {
  finishedSession,
  runningSession,
  sidebarFactory,
} from './sidebar-sessions';

type GroupedSidebarOptions = {
  archivedCount?: number;
  error?: string;
};

export const groupedSidebar = (
  context: ScenarioContext,
  namespace: number,
  { archivedCount = 2, error = '' }: GroupedSidebarOptions = {},
) => {
  const factory = sidebarFactory(context, namespace);
  const frontend = buildGroup({
    clock: context.clock,
    id: factory.id(),
    name: 'Frontend',
  });
  const forms = buildGroup({
    clock: context.clock,
    id: factory.id(),
    name: 'Forms',
    parentId: frontend.id,
  });
  const validation = buildGroup({
    clock: context.clock,
    id: factory.id(),
    name: 'Validation',
    parentId: forms.id,
  });
  const backend = buildGroup({
    clock: context.clock,
    id: factory.id(),
    name: 'Backend',
    order: 1,
  });
  const archived: Session[] = Array.from(
    { length: archivedCount },
    (_, index) =>
      finishedSession(factory, `Archived cleanup ${index + 1}`, {
        archivedAt: context.clock.daysAgo(index + 1),
      }),
  );
  const sessions = [
    finishedSession(factory, 'Pinned release checklist', { pinned: true }),
    runningSession(factory, 'Login form validation', {
      groupId: forms.id,
      order: 0,
    }),
    finishedSession(factory, 'Password strength meter', {
      groupId: forms.id,
      order: 1,
    }),
    finishedSession(factory, 'Email blur rule', {
      groupId: validation.id,
    }),
    finishedSession(factory, 'Router cleanup', { groupId: frontend.id }),
    finishedSession(factory, 'Billing webhooks', { groupId: backend.id }),
    finishedSession(factory, 'Explain the build script'),
    finishedSession(factory, 'Draft release notes'),
    ...archived,
  ];
  return {
    factory,
    sessions,
    groups: { frontend, forms, validation, backend },
    housekeeping: buildHousekeeping({
      groups: { local: [frontend, forms, validation, backend] },
      error,
    }),
  };
};
