import type { Provider, SessionMode } from '@nesvo/contracts';
import { directoryLabel, modeLabel, modeLabels } from '@/entities/session';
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
const FOLDER_PREFIX = 'Folder · ';
const PROVIDERS: Provider[] = ['Claude Code', 'Codex'];

export const launchRequest = (
  item: Pick<HostedInboxItem, 'binding' | 'subject' | 'presentation'>,
): LaunchRequest | null => {
  if (item.binding !== 'workflow-launch') return null;
  const subject = SUBJECT.exec(item.subject);
  const [access = '', location = '', ...prompt] =
    item.presentation.text.split('\n');
  const [provider = '', model = '', mode = '', isolation] = access.split(' · ');
  if (!subject || !location.startsWith(FOLDER_PREFIX)) return null;
  const folder = location.slice(FOLDER_PREFIX.length);
  const known = PROVIDERS.find(name => name === provider);
  return {
    workflow: subject[1]!,
    title: subject[2] ?? subject[1]!,
    agent: [provider, model].filter(Boolean).join(' · '),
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
    .join(' · ');
