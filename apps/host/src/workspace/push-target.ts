import { spawnSync } from 'node:child_process';
import type { GitPush } from '../providers/claude-bash-rule';
import { terminalEnvironment } from '../environment/source';

export const gitRead = (directory: string, args: string[]): string | null => {
  const result = spawnSync('git', args, {
    cwd: directory,
    encoding: 'utf8',
    timeout: 5_000,
    windowsHide: true,
    env: {
      ...terminalEnvironment.childEnvironment(),
      GIT_TERMINAL_PROMPT: '0',
      GIT_OPTIONAL_LOCKS: '0',
    },
  });
  return result.status === 0 ? result.stdout.trim() : null;
};

const BRANCH_PREFIX = 'refs/heads/';
const ALWAYS_PROTECTED = ['main', 'master'];
const remoteName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const branchOf = (ref: string): string | null =>
  ref.startsWith(BRANCH_PREFIX)
    ? ref.slice(BRANCH_PREFIX.length)
    : ref.startsWith('heads/')
      ? ref.slice('heads/'.length)
      : /^(?:refs|remotes|tags)\//.test(ref)
        ? null
        : ref;

export type ProtectedBranches = Map<string, { head: string; urls: string }>;

const remoteUrls = (directory: string, remote: string): string =>
  gitRead(directory, ['remote', 'get-url', '--push', '--all', remote]) ?? '';

export const protectedBranches = (directory: string): ProtectedBranches => {
  const remotes = gitRead(directory, ['remote'])?.split(/\r?\n/) ?? [];
  return new Map(
    remotes
      .filter(remote => remoteName.test(remote))
      .flatMap(remote => {
        const head = gitRead(directory, [
          'symbolic-ref',
          '--short',
          '-q',
          `refs/remotes/${remote}/HEAD`,
        ]);
        return head?.startsWith(remote + '/')
          ? [
              [
                remote,
                {
                  head: head.slice(remote.length + 1).toLowerCase(),
                  urls: remoteUrls(directory, remote),
                },
              ] as const,
            ]
          : [];
      }),
  );
};

type PushShape = Pick<
  GitPush,
  'remote' | 'refspecs' | 'relocated' | 'all' | 'unverifiable'
>;

export const pushDestinations = (
  directory: string,
  push: PushShape,
): (string | null)[] => {
  if (push.relocated || push.all || push.unverifiable) return [null];
  if (gitRead(directory, ['config', '--get-regexp', '^remote\\..*\\.push$']))
    return [null];
  const current = () =>
    gitRead(directory, ['symbolic-ref', '--short', '-q', 'HEAD']) || null;
  if (push.refspecs.length)
    return push.refspecs.map(refspec => {
      const [source, destination] = refspec.replace(/^\+/, '').split(':');
      const name = destination ?? source!;
      if (name === 'HEAD') return destination ? null : current();
      return branchOf(name);
    });
  const branch = current();
  if (!branch) return [null];
  const mode =
    gitRead(directory, ['config', '--get', 'push.default']) || 'simple';
  if (mode === 'simple' || mode === 'current') return [branch];
  if (mode === 'upstream' || mode === 'tracking') {
    const merge = gitRead(directory, [
      'config',
      '--get',
      `branch.${branch}.merge`,
    ]);
    return [merge ? branchOf(merge) : null];
  }
  return [null];
};

export const pushRemote = (
  directory: string,
  push: PushShape,
): string | null => {
  if (push.remote) return remoteName.test(push.remote) ? push.remote : null;
  const branch = gitRead(directory, ['symbolic-ref', '--short', '-q', 'HEAD']);
  return (
    (branch &&
      gitRead(directory, ['config', '--get', `branch.${branch}.pushRemote`])) ||
    gitRead(directory, ['config', '--get', 'remote.pushDefault']) ||
    (branch &&
      gitRead(directory, ['config', '--get', `branch.${branch}.remote`])) ||
    'origin'
  );
};

export const pushesProtectedBranch = (
  directory: string,
  push: PushShape,
  known: ProtectedBranches,
): boolean => {
  const remote = pushRemote(directory, push);
  const recorded =
    remote && remoteName.test(remote) ? known.get(remote) : undefined;
  if (
    !recorded ||
    !recorded.urls ||
    remoteUrls(directory, remote!) !== recorded.urls
  )
    return true;
  const names = [
    ...[...known.values()].map(item => item.head),
    ...ALWAYS_PROTECTED,
  ];
  return pushDestinations(directory, push).some(
    destination => !destination || names.includes(destination.toLowerCase()),
  );
};
