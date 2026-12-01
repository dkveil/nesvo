import type {
  SessionMessageWatcherInput,
  SessionMessageWatcherReply,
} from '@nesvo/contracts';
import type { Scenario } from '../scenario';
import { rejected, resolved } from './settings-api';
import {
  chooseMenuItem,
  chooseOption,
  clickButton,
  clickLabelled,
  fillField,
  openLabelledMenu,
  scrollToText,
} from './settings-play';
import { watcherInspection, watcherListing } from './watcher-fixtures';
import { WatcherPage, type WatcherAnswer } from './watcher-pages';

const watcherAnswer =
  (
    action: SessionMessageWatcherInput['action'],
    reply: () => Promise<SessionMessageWatcherReply>,
  ): WatcherAnswer =>
  input =>
    input.action === action ? reply() : undefined;

const openWatcherMenu = (name: string) =>
  openLabelledMenu(`More actions for ${name}`);

const fillWatcher = async () => {
  await clickButton('Add watcher');
  await fillField('[id$="-name"]', 'Ticket events');
  await fillField('[id$="-source"]', 'Ticket system');
  await fillField('[id$="-executable"]', '/usr/local/bin/node');
  await fillField(
    '[id$="-argv"]',
    '/Users/dev/projects/atlas-api/scripts/tickets.mjs\n--follow',
  );
  await chooseOption('[id$="-target"]', 'Sessions in Platform');
};

const reviewWatcher = async () => {
  await fillWatcher();
  await clickButton('Review');
};

const openDetails = async (name = 'Ticket events') => {
  await openWatcherMenu(name);
  await chooseMenuItem('Details');
};

export const watcherScenarios: Scenario[] = [
  {
    id: 'ST-201',
    name: 'Watchers, unavailable',
    render: context => <WatcherPage context={context} ready={false} />,
  },
  {
    id: 'ST-202',
    name: 'Watchers, loading',
    render: context => <WatcherPage context={context} listing={null} />,
  },
  {
    id: 'ST-203',
    name: 'Watchers, load error',
    render: context => (
      <WatcherPage
        context={context}
        answer={watcherAnswer('read', rejected('Watchers could not be read.'))}
      />
    ),
  },
  {
    id: 'ST-204',
    name: 'Watchers, none',
    render: context => (
      <WatcherPage
        context={context}
        listing={watcherListing(context, { watchers: false })}
      />
    ),
  },
  {
    id: 'ST-205',
    name: 'Watchers list with stop starting with the app',
    render: context => <WatcherPage context={context} />,
    play: () => openWatcherMenu('Ticket events'),
  },
  {
    id: 'ST-206a',
    name: 'Add watcher form, JSON events',
    render: context => <WatcherPage context={context} />,
    play: fillWatcher,
  },
  {
    id: 'ST-206b',
    name: 'Add watcher form, text lines',
    render: context => <WatcherPage context={context} />,
    play: async () => {
      await fillWatcher();
      await chooseOption('[id$="-format"]', 'Text lines');
    },
  },
  {
    id: 'ST-207',
    name: 'Add watcher incomplete form message',
    render: context => <WatcherPage context={context} />,
    play: async () => {
      await clickButton('Add watcher');
      await clickButton('Review');
    },
  },
  {
    id: 'ST-208',
    name: 'Watcher command review step',
    render: context => (
      <WatcherPage
        context={context}
        answer={watcherAnswer('inspect', resolved(watcherInspection()))}
      />
    ),
    play: reviewWatcher,
  },
  {
    id: 'ST-209',
    name: 'Watcher form error',
    render: context => (
      <WatcherPage
        context={context}
        answer={watcherAnswer(
          'inspect',
          rejected('/usr/local/bin/node is not allowed by the host policy.'),
        )}
      />
    ),
    play: reviewWatcher,
  },
  {
    id: 'ST-210',
    name: 'Watcher detail drawer',
    render: context => <WatcherPage context={context} />,
    play: () => openDetails(),
  },
  {
    id: 'ST-211',
    name: 'Autonomous wake rows',
    render: context => <WatcherPage context={context} />,
    play: async () => {
      await openDetails();
      await scrollToText('Autonomous wake');
    },
  },
  {
    id: 'ST-212',
    name: 'Watcher history',
    render: context => <WatcherPage context={context} />,
    play: async () => {
      await openDetails();
      await scrollToText('Restarted by Nesvo');
    },
  },
  {
    id: 'ST-213',
    name: 'Start with the app confirm',
    render: context => <WatcherPage context={context} />,
    play: async () => {
      await openWatcherMenu('Deploy log');
      await chooseMenuItem('Start with the app');
    },
  },
  {
    id: 'ST-214',
    name: 'Stop starting with the app confirm',
    render: context => <WatcherPage context={context} />,
    play: async () => {
      await openWatcherMenu('Ticket events');
      await chooseMenuItem('Stop starting with the app');
    },
  },
  {
    id: 'ST-215',
    name: 'Wake while it can write confirm',
    render: context => <WatcherPage context={context} />,
    play: async () => {
      await openDetails();
      await openLabelledMenu('Wake options for On-call notes');
      await chooseMenuItem('Wake while it can write');
    },
  },
  {
    id: 'ST-216',
    name: 'Revoke watcher confirm',
    render: context => <WatcherPage context={context} />,
    play: async () => {
      await openWatcherMenu('Pager alerts');
      await chooseMenuItem('Revoke…');
    },
  },
  {
    id: 'ST-217a',
    name: 'Watcher error inline in the list',
    render: context => (
      <WatcherPage
        context={context}
        answer={watcherAnswer(
          'start',
          rejected('Deploy log needs a new approval before it can start.'),
        )}
      />
    ),
    play: () => clickButton('Start'),
  },
  {
    id: 'ST-217b',
    name: 'Watcher error inline in the detail drawer',
    render: context => (
      <WatcherPage
        context={context}
        answer={watcherAnswer(
          'wake',
          rejected('Ticket triage was archived on Studio Mac.'),
        )}
      />
    ),
    play: async () => {
      await openDetails();
      await clickLabelled('Wake Ticket triage');
    },
  },
];
