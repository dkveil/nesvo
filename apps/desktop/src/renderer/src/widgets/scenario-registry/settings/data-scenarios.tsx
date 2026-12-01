import { databaseBackupSchema, deleteLocalDataPhrase } from '@nesvo/contracts';
import type { Scenario, ScenarioContext } from '../scenario';
import {
  ALL_CAPABILITIES,
  localComputer,
  sshComputer,
} from '../fixtures/computers';
import {
  authoritySubmission,
  configurationFailure,
  toolPathRead,
} from './configuration-fixtures';
import {
  DataPage,
  FilesPage,
  PrivacyPage,
  type DataPageProps,
} from './data-pages';
import { pending, rejected, resolved } from './settings-api';
import {
  chooseOption,
  clickButton,
  clickButtonAt,
  fillField,
  scrollToText,
} from './settings-play';
import { toolPathDiagnostics } from './system-fixtures';

const backupOf = (context: ScenarioContext, path: string) =>
  databaseBackupSchema.parse({
    path,
    bytes: 18_874_368,
    createdAt: context.clock.minutesAgo(0),
  });

const LOCAL_BACKUP =
  '/Users/dev/Library/Application Support/Nesvo/backups/nesvo-2026-11-30T150000.sqlite';
const REMOTE_BACKUP =
  '/home/nesvo/.nesvo/backups/nesvo-2026-11-30T150000.sqlite';

const withoutCapability = (capability: string) =>
  ALL_CAPABILITIES.filter(item => item !== capability);

const backupScenario = (
  id: string,
  name: string,
  props: DataPageProps,
  play?: () => Promise<void>,
): Scenario => ({
  id,
  name,
  render: () => <DataPage {...props} />,
  play: async () => {
    await scrollToText('Backups');
    await play?.();
  },
});

const chooseResearch = () =>
  chooseOption('[aria-label="Topic history to delete"]', 'Clients / Research');

const confirmIn = (label: string) => clickButton(label, '[role="alertdialog"]');

const typeDeletePhrase = () =>
  fillField('#delete-local-data-confirmation', deleteLocalDataPhrase);

const showPath = () => clickButton('Show PATH');

export const dataScenarios: Scenario[] = [
  backupScenario('ST-73', 'Backups, computer not connected', {
    computers: [localComputer({ status: 'disconnected' })],
  }),
  backupScenario('ST-74', 'Backups, host lacks the backup capability', {
    computers: [
      localComputer({ capabilities: withoutCapability('database-backup') }),
    ],
  }),
  backupScenario('ST-75', 'Backups idle and ready', {}),
  backupScenario(
    'ST-76',
    'Backups running',
    { overrides: { backupDatabase: pending } },
    () => clickButton('Back up data now'),
  ),
  {
    id: 'ST-77',
    name: 'Backup done on local, with Show',
    render: context => (
      <DataPage
        overrides={{
          backupDatabase: resolved(backupOf(context, LOCAL_BACKUP)),
        }}
      />
    ),
    play: async () => {
      await scrollToText('Backups');
      await clickButton('Back up data now');
    },
  },
  {
    id: 'ST-78',
    name: 'Backup done on remote',
    render: context => (
      <DataPage
        computers={[localComputer(), sshComputer()]}
        overrides={{
          backupDatabase: resolved(backupOf(context, REMOTE_BACKUP)),
        }}
      />
    ),
    play: async () => {
      await scrollToText('Backups');
      await clickButtonAt('Back up data now', 1);
    },
  },
  backupScenario(
    'ST-79',
    'Backup error',
    {
      overrides: {
        backupDatabase: rejected(
          'Not enough disk space to write the backup: 120 MB free, 180 MB needed.',
        ),
      },
    },
    () => clickButton('Back up data now'),
  ),
  {
    id: 'ST-80',
    name: 'Backup could not be shown',
    render: context => (
      <DataPage
        overrides={{
          backupDatabase: resolved(backupOf(context, LOCAL_BACKUP)),
          showBackup: rejected('The file was moved.'),
        }}
      />
    ),
    play: async () => {
      await scrollToText('Backups');
      await clickButton('Back up data now');
      await clickButton('Show in folder');
    },
  },
  {
    id: 'ST-81',
    name: 'Export sessions row',
    render: () => <DataPage />,
    play: () => scrollToText('Export a session as Markdown'),
  },
  {
    id: 'ST-82',
    name: 'Privacy, retention unset',
    render: context => <PrivacyPage context={context} days={null} />,
  },
  {
    id: 'ST-83',
    name: 'Privacy, retention set, purge enabled',
    render: context => <PrivacyPage context={context} />,
  },
  {
    id: 'ST-84',
    name: 'Privacy, local host not connected',
    render: context => <PrivacyPage context={context} localConnected={false} />,
  },
  {
    id: 'ST-85',
    name: 'Privacy, invalid days value',
    render: context => <PrivacyPage context={context} />,
    play: () => fillField('[aria-label="Retention days"]', '5000'),
  },
  {
    id: 'ST-86',
    name: 'Privacy, topic history group chosen',
    render: context => <PrivacyPage context={context} />,
    play: chooseResearch,
  },
  {
    id: 'ST-87',
    name: 'Confirm purge expired transcripts',
    render: context => <PrivacyPage context={context} />,
    play: () => clickButton('Purge now'),
  },
  {
    id: 'ST-88',
    name: 'Confirm delete archived history in a group',
    render: context => <PrivacyPage context={context} />,
    play: async () => {
      await chooseResearch();
      await clickButton('Delete history');
    },
  },
  {
    id: 'ST-89',
    name: 'Confirm delete all Nesvo data, typed confirmation',
    render: context => <PrivacyPage context={context} />,
    play: async () => {
      await clickButton('Delete all data');
      await typeDeletePhrase();
    },
  },
  {
    id: 'ST-90',
    name: 'Deleting local data and closing',
    render: context => (
      <PrivacyPage
        context={context}
        overrides={{ deleteLocalData: async () => undefined }}
      />
    ),
    play: async () => {
      await clickButton('Delete all data');
      await typeDeletePhrase();
      await confirmIn('Delete all data');
    },
  },
  {
    id: 'ST-91',
    name: 'Privacy success message',
    render: context => (
      <PrivacyPage
        context={context}
        overrides={{
          purgeTranscripts: resolved({ days: 30, purgedSessions: 4 }),
        }}
      />
    ),
    play: async () => {
      await clickButton('Purge now');
      await confirmIn('Purge transcripts');
    },
  },
  {
    id: 'ST-92',
    name: 'Privacy error outside the dialog',
    render: context => (
      <PrivacyPage
        context={context}
        overrides={{
          listSessionGroups: rejected('Session groups could not be read.'),
        }}
      />
    ),
  },
  {
    id: 'ST-93',
    name: 'Privacy error inside the dialog',
    render: context => (
      <PrivacyPage
        context={context}
        overrides={{
          purgeTranscripts: rejected(
            'A session is still writing. Try again when it finishes.',
          ),
        }}
      />
    ),
    play: async () => {
      await clickButton('Purge now');
      await confirmIn('Purge transcripts');
    },
  },
  {
    id: 'ST-94',
    name: 'Minimum free space with a value',
    render: () => <FilesPage kind="disk" />,
  },
  {
    id: 'ST-95',
    name: 'Minimum free space, not connected hint',
    render: () => (
      <FilesPage
        kind="disk"
        computer={localComputer({ status: 'disconnected' })}
      />
    ),
  },
  {
    id: 'ST-96',
    name: 'Minimum free space error',
    render: () => (
      <FilesPage
        kind="disk"
        overrides={{
          configuration: {
            diskSpace: resolved(
              configurationFailure(
                'The host could not read its disk space setting.',
              ),
            ),
          },
        }}
      />
    ),
  },
  {
    id: 'ST-97',
    name: 'Effective PATH with an existing and a missing directory',
    render: context => (
      <FilesPage
        kind="path"
        overrides={{
          configuration: {
            toolPathDiagnostics: resolved(toolPathDiagnostics(context)),
          },
        }}
      />
    ),
    play: showPath,
  },
  {
    id: 'ST-98',
    name: 'PATH conflict warnings',
    render: context => (
      <FilesPage
        kind="path"
        overrides={{
          configuration: {
            toolPathDiagnostics: resolved(
              toolPathDiagnostics(context, {
                ignored: [
                  {
                    directory: 'tools/bin',
                    source: 'setting',
                    reason: 'Not an absolute path.',
                  },
                  {
                    directory: '/usr/local/bin',
                    source: 'profile',
                    reason: 'Already listed earlier in PATH.',
                  },
                ],
              }),
            ),
          },
        }}
      />
    ),
    play: showPath,
  },
  {
    id: 'ST-99',
    name: 'Tool path, login shell not used on this system',
    render: context => (
      <FilesPage
        kind="path"
        overrides={{
          configuration: {
            toolPathDiagnostics: resolved(
              toolPathDiagnostics(context, {
                delimiter: ';',
                loginShell: {
                  state: 'unsupported',
                  shell: null,
                  detail: null,
                  durationMs: null,
                },
              }),
            ),
          },
        }}
      />
    ),
    play: showPath,
  },
  {
    id: 'ST-100',
    name: 'Tool path, connect hint',
    render: () => (
      <FilesPage
        kind="path"
        computer={localComputer({ status: 'disconnected' })}
      />
    ),
  },
  {
    id: 'ST-101',
    name: 'Tool path, host update hint',
    render: () => (
      <FilesPage
        kind="path"
        computer={localComputer({
          capabilities: withoutCapability('tool-path'),
        })}
      />
    ),
  },
  {
    id: 'ST-102',
    name: 'Confirm adding PATH directories',
    render: context => (
      <FilesPage
        kind="path"
        overrides={{
          configuration: {
            toolPath: (input: { action: string }) =>
              Promise.resolve(
                input.action === 'read'
                  ? toolPathRead(['~/tools/bin'])
                  : authoritySubmission(
                      context.clock,
                      { area: 'settings', key: 'tool-path' },
                      '+ /opt/homebrew/bin',
                    ),
              ),
          },
        }}
      />
    ),
    play: async () => {
      await fillField('textarea', '~/tools/bin\n/opt/homebrew/bin');
      await clickButton('Save');
    },
  },
];
