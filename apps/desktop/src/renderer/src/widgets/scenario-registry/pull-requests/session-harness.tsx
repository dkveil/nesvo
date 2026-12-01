import { useState } from 'react';
import { defaultExperimentalFeatures } from '@nesvo/contracts';
import { SessionPullRequest } from '@/features/session-pull-request';
import { Heading } from '@/shared/ui/heading';
import { Toolbar } from '@/shared/ui/panel';
import { fixtureId } from '../fixtures/fixture-id';
import { createSessionFactory } from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import type { ScenarioContext } from '../scenario';
import { details, reference } from './fixtures';
import { fail, nothing, pending } from './play';
import { ScopedPreload } from './scoped-preload';
export type ChipMode =
  | 'linked'
  | 'merged'
  | 'offline'
  | 'feature-off'
  | 'find'
  | 'found'
  | 'missing'
  | 'pending'
  | 'error';

const profilePreload = (enabled: boolean) => ({
  configuration: {
    profile: async () => ({
      experimentalFeatures: enabled
        ? { mode: 'selected', areas: ['pull-requests'] }
        : defaultExperimentalFeatures,
    }),
  },
  subscribe: () => nothing,
});

export const ChipHarness = ({
  context,
  mode,
}: {
  context: ScenarioContext;
  mode: ChipMode;
}) => {
  const [session, setSession] = useState(() =>
    createSessionFactory(context.clock, 8818).session({
      hostId: fixtureId(8820, mode === 'merged' ? 2 : 1),
      pullRequest: mode === 'linked' || mode === 'merged' ? reference : null,
    }),
  );
  const [api] = useState(() =>
    stubApi({
      readPullRequest: async () =>
        details(context.clock, {
          state: mode === 'merged' ? 'merged' : 'open',
        }),
      findSessionPullRequest: () => {
        if (mode === 'pending') return pending();
        if (mode === 'error')
          return fail('GitHub CLI could not identify the session branch.');
        return Promise.resolve(mode === 'found' ? reference : null);
      },
    }),
  );
  return (
    <ScopedPreload preload={profilePreload(mode !== 'feature-off')}>
      <Toolbar label="Session header" className="justify-between">
        <Heading level="section">{session.title}</Heading>
        <SessionPullRequest
          session={session}
          api={api}
          triggerSize={24}
          unavailableReason={
            mode === 'offline' ? 'The computer is offline.' : ''
          }
          onOpen={nothing}
          onLinked={setSession}
          onFinishAfterMerge={nothing}
        />
      </Toolbar>
    </ScopedPreload>
  );
};
