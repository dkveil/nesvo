import type { SessionMode } from '@nesvo/contracts';
import {
  directoryLabel,
  modeLabel,
  modeLabels,
  providers,
} from '@/entities/session';
import type { HostedInboxItem } from './use-inbox-items';

export type LaunchRequest = {
  workflow: string;
  title: string;
  agent: string;
  mode: string;
  folder: string;
  folderName: string;
  worktree: boolean;
  prompt: string;
};

const SUBJECT = /^Start (?:child )?workflow (.+?)(?:: (.+))?$/su;
const HOST_SEPARATOR = / · /u;
const FOLDER = /^Folder · (.+)$/su;

export const launchRequest = (
  item: Pick<HostedInboxItem, 'binding' | 'subject' | 'presentation'>,
): LaunchRequest | null => {
  if (item.binding !== 'workflow-launch') return null;
  const subject = SUBJECT.exec(item.subject);
  const [access = '', location = '', ...prompt] =
    item.presentation.text.split('\n');
  const [provider = '', model = '', mode = '', isolation] =
    access.split(HOST_SEPARATOR);
  const folder = FOLDER.exec(location)?.[1];
  if (!subject || !folder) return null;
  const known = providers.find(name => name === provider);
  return {
    workflow: subject[1]!,
    title: subject[2] ?? subject[1]!,
    agent: [provider, model].filter(Boolean).join(', '),
    mode:
      known && mode in modeLabels
        ? modeLabel(known, mode as SessionMode)
        : mode,
    folder,
    folderName: directoryLabel(folder),
    worktree: isolation === 'Git worktree',
    prompt: prompt.join('\n').trim(),
  };
};

export const launchSentence = (launch: LaunchRequest) =>
  [
    `${launch.workflow} in ${launch.folderName}`,
    launch.mode,
    launch.worktree && 'new worktree',
  ]
    .filter(Boolean)
    .join(', ');
