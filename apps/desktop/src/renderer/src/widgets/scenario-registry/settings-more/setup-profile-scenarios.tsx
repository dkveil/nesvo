import type {
  Computer,
  DesktopApi,
  SetupProfileReview,
} from '@nesvo/contracts';
import { SetupProfileSettings } from '@/widgets/settings/setup-profile-settings';
import type { Scenario } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { typeInto, waitFor } from '../scenario-play';
import { SettingsHarness } from './settings-harness';
import { configurationError, clickButton, settingsApi } from './settings-play';
import {
  buildProfileReview,
  managedRouting,
  PROFILE_PATH,
  profileDeclarations,
  profileFiles,
} from './setup-fixtures';

type ProfileApi = DesktopApi['setupProfile'];

const answer =
  (review: SetupProfileReview): ProfileApi =>
  async input =>
    input.action === 'inspect-fragment'
      ? {
          ok: true,
          review,
          fragment: {
            layer: input.layer,
            path: profileFiles.machine.path,
            text: 'inbox:\n  defaultRoute: both\nrecipes:\n  - id: web-app\n    name: Web app\n    repository: github.com/acme/web-app\n',
          },
        }
      : { ok: true, review };

type ProfileOptions = {
  review?: SetupProfileReview;
  setupProfile?: ProfileApi;
  computer?: Computer;
  onboarding?: boolean;
  saveOnly?: boolean;
};

const profile = ({
  review,
  setupProfile,
  computer = localComputer(),
  onboarding,
  saveOnly,
}: ProfileOptions) => (
  <SettingsHarness
    label="Your setup"
    api={settingsApi({
      setupProfile:
        setupProfile ??
        (review ? answer(review) : () => new Promise<never>(() => undefined)),
    })}
  >
    <SetupProfileSettings
      computer={computer}
      onboarding={onboarding}
      saveOnly={saveOnly}
    />
  </SettingsHarness>
);

const currentReview = (overrides: Partial<SetupProfileReview> = {}) =>
  buildProfileReview({
    files: [profileFiles.entry, profileFiles.machine],
    declarations: [...profileDeclarations],
    routing: managedRouting,
    ...overrides,
  });

const candidateReview = (overrides: Partial<SetupProfileReview> = {}) =>
  buildProfileReview({
    status: 'candidate',
    activePath: null,
    files: [profileFiles.entry],
    ...overrides,
  });

export const setupProfileScenarios: Scenario[] = [
  {
    id: 'ST-218',
    name: 'Your setup: no connected computer',
    width: 'chat',
    render: () =>
      profile({ computer: localComputer({ status: 'disconnected' }) }),
  },
  {
    id: 'ST-219',
    name: 'Your setup: profile skipped during onboarding',
    width: 'chat',
    render: () => profile({ review: candidateReview(), onboarding: true }),
    play: () => clickButton('Skip profile'),
  },
  {
    id: 'ST-220',
    name: 'Your setup: checking profile',
    width: 'chat',
    render: () => profile({}),
  },
  {
    id: 'ST-221',
    name: 'Your setup: no profile found',
    width: 'chat',
    render: () =>
      profile({
        review: buildProfileReview({
          status: 'absent',
          revision: null,
          activePath: null,
        }),
      }),
  },
  {
    id: 'ST-222',
    name: 'Your setup: profile ready to review',
    width: 'chat',
    render: () => profile({ review: candidateReview() }),
  },
  {
    id: 'ST-223',
    name: 'Your setup: active profile with revision and routing',
    width: 'chat',
    render: () => profile({ review: currentReview() }),
  },
  {
    id: 'ST-224',
    name: 'Your setup: profile contains errors',
    width: 'chat',
    render: () =>
      profile({
        review: buildProfileReview({
          status: 'invalid',
          revision: null,
          files: [profileFiles.entry],
          issues: [
            {
              file: PROFILE_PATH,
              field: 'recipes[0].setup[1].executable',
              line: 18,
              reason: 'Use a direct executable without a shell.',
            },
            {
              file: PROFILE_PATH,
              field: '',
              reason: 'The file is not valid YAML near line 42.',
            },
          ],
        }),
      }),
  },
  {
    id: 'ST-225',
    name: 'Your setup: unsupported profile version',
    width: 'chat',
    render: () =>
      profile({
        review: buildProfileReview({
          status: 'unsupported',
          revision: null,
          issues: [
            {
              file: PROFILE_PATH,
              field: 'version',
              reason: 'Profile version 3 needs a newer Nesvo host.',
            },
          ],
        }),
      }),
  },
  {
    id: 'ST-226',
    name: 'Your setup: profile warnings',
    width: 'chat',
    render: () =>
      profile({
        review: currentReview({
          warnings: [
            {
              file: PROFILE_PATH,
              field: 'limits[0].threshold',
              reason:
                'A 100% threshold never holds work. Lower it to stop before the limit.',
            },
            {
              file: profileFiles.machine.path,
              field: 'github.account',
              reason: 'The GitHub account is not signed in on this computer.',
            },
          ],
        }),
      }),
  },
  {
    id: 'ST-227',
    name: 'Your setup: retained repository denials awaiting the Inbox',
    width: 'chat',
    render: () =>
      profile({
        review: currentReview({
          heldRepositoryDenials: [
            'github.com/acme-legacy/*',
            'gitlab.com/ops/*',
          ],
        }),
      }),
    play: () => clickButton('Review release'),
  },
  {
    id: 'ST-228',
    name: 'Your setup: default Inbox route managed by the profile',
    width: 'chat',
    render: () =>
      profile({
        review: buildProfileReview({
          routing: {
            ...managedRouting,
            desired: 'parent',
            effective: 'parent',
          },
        }),
      }),
  },
  {
    id: 'ST-229',
    name: 'Your setup: profile files awaiting local review',
    width: 'chat',
    render: () =>
      profile({
        review: currentReview({
          files: [
            profileFiles.entry,
            profileFiles.machine,
            profileFiles.shared,
          ],
        }),
      }),
  },
  {
    id: 'ST-230',
    name: 'Your setup: profile settings values row',
    width: 'chat',
    render: () =>
      profile({ review: currentReview({ files: [profileFiles.machine] }) }),
  },
  {
    id: 'ST-231',
    name: 'Your setup: open another profile',
    width: 'chat',
    render: () => profile({ review: currentReview() }),
    play: async () => {
      await clickButton('Open another profile');
      typeInto(
        await waitFor(() => document.querySelector('input')),
        '/Users/sam/work/team-profile.yaml',
      );
    },
  },
  {
    id: 'ST-232',
    name: 'Your setup: review profile changes drawer with no changes',
    width: 'wide',
    render: () => profile({ review: candidateReview() }),
    play: () => clickButton('Load profile'),
  },
  {
    id: 'ST-233',
    name: 'Your setup: profile sources drawer',
    width: 'wide',
    render: () =>
      profile({
        review: currentReview({
          files: [
            profileFiles.entry,
            profileFiles.machine,
            profileFiles.shared,
          ],
        }),
      }),
    play: () => clickButton('Review sources'),
  },
  {
    id: 'ST-234',
    name: 'Your setup: edit profile values drawer',
    width: 'wide',
    render: () => profile({ review: currentReview() }),
    play: () => clickButton('Edit profile values'),
  },
  {
    id: 'ST-235',
    name: 'Your setup: edit Inbox route drawer with the shared layer',
    width: 'wide',
    render: () =>
      profile({
        review: currentReview({
          files: [
            profileFiles.entry,
            profileFiles.machine,
            profileFiles.shared,
          ],
        }),
      }),
    play: () => clickButton('Edit profile setting'),
  },
  {
    id: 'ST-236',
    name: 'Your setup: save as profile dialog',
    width: 'chat',
    overlay: true,
    render: () => profile({ review: currentReview() }),
    play: () => clickButton('Save as profile'),
  },
  {
    id: 'ST-237',
    name: 'Your setup: profile error',
    width: 'chat',
    render: () =>
      profile({
        setupProfile: async () =>
          configurationError(
            'The profile file could not be read: permission denied.',
            'unavailable',
          ),
      }),
  },
  {
    id: 'ST-238',
    name: 'Your setup: save-only variant at the end of onboarding',
    width: 'chat',
    render: () =>
      profile({ review: currentReview(), onboarding: true, saveOnly: true }),
  },
];
