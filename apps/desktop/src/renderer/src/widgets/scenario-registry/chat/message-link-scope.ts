import type { Session } from '@/entities/session';
import type { MessageLinkScope } from '@/widgets/conversation/message-link-context';

export const KNOWN_SESSION_ID = '5ce09999-0000-4000-8000-000000000001';
export const KNOWN_INBOX_ID = 'rule-review-before-push';

const noop = () => undefined;

export const messageLinkScope = (session: Session): MessageLinkScope => ({
  directory: session.directory,
  ports: new Set([5173]),
  hostId: session.hostId,
  hostName: session.hostId === 'local' ? 'Studio Mac' : 'build-vps',
  local: session.hostId === 'local',
  pullRequests: { readPullRequest: () => new Promise(() => undefined) },
  openPullRequest: noop,
  openFile: noop,
  fileExists: async path => path.startsWith('src/'),
  internalLink: (kind, id) =>
    kind === 'session' && id === KNOWN_SESSION_ID
      ? { label: 'Coordinate release checks', open: noop }
      : kind === 'inbox' && id === KNOWN_INBOX_ID
        ? { label: 'Review before push', open: noop }
        : null,
});
