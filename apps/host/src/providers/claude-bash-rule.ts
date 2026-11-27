import { classifyCommand } from '@nesvo/contracts';
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';

type Word = { raw: string; text: string };
type Part = { words: Word[]; separator: string; writes: Word[] };
type Analysis =
  | { command: string; prefix: string; script?: string; scripts: string[] }
  | { reason: string };
export type BashLifts = { forcePush?: boolean };
export type GitPush = {
  force: boolean;
  deletes: boolean;
  remote: string | null;
  refspecs: string[];
  all: boolean;
  unverifiable: boolean;
  relocated: boolean;
};

const lexeme =
  /[ \t]+|\r?\n|&&|\|\||>>|[;|<>]|(?:[^ \t\r\n;&|<>(){}'"\\\x60]+|'[^']*'|"(?:[^"\\]|\\.)*"|\\[ \t'"\\])+/gy;
const pieces = /'([^']*)'|"((?:[^"\\]|\\.)*)"|\\(.)|([^'"\\]+)/g;
const opaque = 'Nesvo cannot verify shell expansion or indirect execution.';
const external =
  'This call refers to a path outside the session folder or through a link.';
const escalation = 'This call can elevate privileges or change ownership.';
const destructive = 'This call can delete data or rewrite Git history.';
export const DESTRUCTIVE_CALL_REASON = destructive;
const transfer = 'This call can upload data or execute downloaded content.';
const managers = new Set(['bun', 'npm', 'pnpm', 'yarn']);
const shells = new Set([
  'bash',
  'sh',
  'zsh',
  'dash',
  'ksh',
  'fish',
  'cmd',
  'powershell',
  'pwsh',
]);
const receive = new Set(['curl', 'wget', 'invoke-webrequest', 'irm', 'iwr']);
const redirects = new Set(['>', '>>', '<']);
const boundaries = new Set([';', '\n', '&&', '||', '|']);

function parse(command: string): Part[] | null {
  if (
    !command.trim() ||
    command.length > 8192 ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(command)
  )
    return null;
  const parts: Part[] = [];
  let words: Word[] = [];
  let writes: Word[] = [];
  let redirect: string | null = null;
  let offset = 0;
  lexeme.lastIndex = 0;
  for (let match = lexeme.exec(command); match; match = lexeme.exec(command)) {
    offset = lexeme.lastIndex;
    const raw = match[0];
    if (/^[ \t]+$/.test(raw)) continue;
    const separator = raw === '\r\n' ? '\n' : raw;
    if (boundaries.has(separator)) {
      if (!words.length || redirect) return null;
      parts.push({ words, separator, writes });
      words = [];
      writes = [];
      continue;
    }
    if (redirects.has(raw)) {
      if (redirect || words.at(-1)?.raw.endsWith('=')) return null;
      redirect = raw;
      continue;
    }
    const unquoted = raw.replace(/'[^']*'/g, '');
    if (
      /[$%\x60!]|\*(?=[^"]*$)|^\s*[~#]|[\[\]?]/.test(unquoted) &&
      !/^https?:\/\/[^$%\x60!]+$/i.test(raw)
    )
      return null;
    const text = raw.replace(
      pieces,
      (_, single, double, escaped, unquotedWord) =>
        single ??
        double?.replace(/\\(["\\])/g, '$1') ??
        escaped ??
        unquotedWord,
    );
    const word = { raw, text };
    if (redirect) {
      writes.push(word);
      redirect = null;
    } else words.push(word);
  }
  if (offset !== command.length || redirect || !words.length) return null;
  return [...parts, { words, separator: '', writes }];
}

const binary = (value: string) =>
  basename(value.replaceAll('\\', '/'))
    .toLowerCase()
    .replace(/\.(?:exe|cmd|bat|ps1)$/i, '');

const pushFlags = new Set([
  '-u',
  '--set-upstream',
  '--tags',
  '--follow-tags',
  '--no-verify',
  '--verify',
  '--atomic',
  '--porcelain',
  '--quiet',
  '-q',
  '--verbose',
  '-v',
  '--progress',
  '--dry-run',
  '-n',
  '--thin',
  '--no-thin',
  '--no-recurse-submodules',
]);
const everyBranchFlags = new Set(['--all', '--branches']);
const deletePushFlags = new Set(['--delete', '--prune', '--mirror']);
const forcePushFlag =
  /^(?:--force|--force-if-includes|--force-with-lease(?:=[A-Za-z0-9._/:-]+)?)$/;
const branchRefspec =
  /^\+?[A-Za-z0-9][A-Za-z0-9._/-]*(?::[A-Za-z0-9][A-Za-z0-9._/-]*)?$/;
const deleteRefspec = /^\+?:/;
const executingGitOption = /^--(?:rece|upl|exe)[a-z-]*(?:=|$)|^[a-z0-9+.-]+::/i;

function gitCommand(args: string[]) {
  let index = 0;
  while (args[index]?.startsWith('-')) {
    const flag = args[index++]!;
    if (/^(?:-c|--config-env|--exec-path)/.test(flag)) return null;
    if (['-C', '--git-dir', '--work-tree', '--namespace'].includes(flag))
      index++;
  }
  return {
    command: args[index]?.toLowerCase(),
    flags: args.slice(index + 1),
  };
}

function pushOf(flags: string[]): Omit<GitPush, 'relocated'> {
  const push = {
    force: false,
    deletes: false,
    all: false,
    unverifiable: false,
    remote: null as string | null,
    refspecs: [] as string[],
  };
  const positional: string[] = [];
  for (const flag of flags) {
    if (!flag.startsWith('-')) positional.push(flag);
    else if (pushFlags.has(flag)) continue;
    else if (everyBranchFlags.has(flag)) push.all = true;
    else if (deletePushFlags.has(flag)) push.deletes = true;
    else if (forcePushFlag.test(flag)) push.force = true;
    else if (/^-[a-z]+$/.test(flag))
      for (const letter of flag.slice(1)) {
        if (letter === 'f') push.force = true;
        else if (letter === 'd') push.deletes = true;
        else if (!'uqvn'.includes(letter)) push.unverifiable = true;
      }
    else push.unverifiable = true;
  }
  const [remote = null, ...refspecs] = positional;
  for (const refspec of refspecs) {
    if (deleteRefspec.test(refspec)) push.deletes = true;
    else if (!branchRefspec.test(refspec)) push.unverifiable = true;
    else if (refspec.startsWith('+')) push.force = true;
  }
  return { ...push, remote, refspecs };
}

const prefixOf = (words: Word[]): string =>
  words
    .slice(
      0,
      managers.has(binary(words[0]!.text)) &&
        ['run', 'run-script', 'exec', 'dlx', 'x'].includes(words[1]?.text ?? '')
        ? 3
        : 2,
    )
    .map(word => word.raw)
    .join(' ');

export function commandParts(
  command: string,
): { text: string; prefix: string }[] {
  return (parse(command.trim()) ?? []).map(part => ({
    text: [
      ...part.words.map(word => word.raw),
      ...part.writes.flatMap(word => ['>', word.raw]),
    ].join(' '),
    prefix: prefixOf(part.words),
  }));
}

const verifiableGitCommands = new Set([
  'add',
  'apply',
  'blame',
  'branch',
  'cat-file',
  'checkout',
  'cherry-pick',
  'clean',
  'commit',
  'count-objects',
  'describe',
  'diff',
  'fetch',
  'for-each-ref',
  'format-patch',
  'grep',
  'log',
  'ls-files',
  'ls-remote',
  'ls-tree',
  'merge',
  'merge-base',
  'mv',
  'name-rev',
  'pull',
  'push',
  'range-diff',
  'remote',
  'restore',
  'rev-list',
  'rev-parse',
  'revert',
  'rm',
  'shortlog',
  'show',
  'show-ref',
  'stash',
  'status',
  'switch',
  'symbolic-ref',
  'tag',
  'worktree',
]);
const configReads = new Set([
  '--get',
  '--get-all',
  '--get-regexp',
  '--list',
  '-l',
]);

const remoteReads = new Set(['show', 'get-url']);

function gitArguments(words: Word[], depth = 0): string[] | null {
  const [first, ...rest] = words.map(word => word.text);
  if (!first || depth > 4) return null;
  const name = binary(first);
  if (name === 'git') return rest;
  if (!managers.has(name) || rest[0] !== 'exec') return null;
  const wrapped = words.slice(rest[1] === '--' ? 3 : 2);
  return gitArguments(wrapped, depth + 1);
}

export function unverifiableGit(command: string): boolean {
  return (parse(command.trim()) ?? []).some(part => {
    const args = gitArguments(part.words);
    if (!args) return false;
    const git = gitCommand(args);
    if (!git?.command) return true;
    if (git.command === 'config')
      return !git.flags.some(flag => configReads.has(flag));
    if (git.command === 'remote') {
      const [action, ...rest] = git.flags.filter(
        flag => flag !== '-v' && flag !== '--verbose',
      );
      return (
        !!action &&
        (!remoteReads.has(action) || rest.some(flag => flag.startsWith('-')))
      );
    }
    return !verifiableGitCommands.has(git.command);
  });
}

export function needsGitSigning(command: string): boolean {
  return (parse(command.trim()) ?? []).some(part => {
    const args = gitArguments(part.words);
    const operation = args && gitCommand(args)?.command;
    return operation === 'commit' || operation === 'push';
  });
}

export function workAutomationCommand(
  command: string,
  publication: boolean,
): string | null {
  const parts = parse(command.trim());
  if (!parts) return opaque;
  for (const part of parts) {
    if (part.writes.length)
      return 'Work automation commands cannot redirect output to another file.';
    const argv = part.words.map(word => word.text);
    const [name, ...args] = argv;
    if (name === 'git') {
      if (args[0]?.startsWith('-'))
        return 'Work automations require git followed directly by a supported subcommand.';
      const risk = gitRisk(args, {});
      if (risk) return risk;
      if (
        unverifiableGit(part.words.map(word => word.raw).join(' ')) ||
        classifyCommand(argv) === 'unclassified'
      )
        return 'Work automations cannot run an unverified Git command or change repository configuration.';
      if (args[0] === 'push' && pushOf(args.slice(1)).all)
        return 'Choose one destination branch.';
    } else if (name === 'gh') {
      if (classifyCommand(argv) === 'read') continue;
      if (
        (args[0] === 'pr' && ['comment', 'review'].includes(args[1] ?? '')) ||
        (args[0] === 'issue' && args[1] === 'comment')
      ) {
        if (
          args.some(
            flag =>
              flag === '--approve' ||
              flag === '-a' ||
              flag === '--request-changes' ||
              flag === '-r',
          )
        )
          return 'Work automations cannot submit a review decision for the operator.';
        if (!publication)
          return 'Publishing comments or reviews requires the separate publication grant.';
        continue;
      }
      return 'Work automations cannot merge pull requests or make unverified remote changes.';
    } else if (!['echo', 'printf', 'pwd', 'true', 'false'].includes(name ?? ''))
      return opaque;
  }
  return null;
}

export function gitPushes(command: string): GitPush[] {
  const pushes: GitPush[] = [];
  for (const part of parse(command.trim()) ?? []) {
    const args = gitArguments(part.words);
    const git = args && gitCommand(args);
    if (!args || git?.command !== 'push') continue;
    pushes.push({
      ...pushOf(git.flags),
      relocated: args.some(flag =>
        ['-C', '--git-dir', '--work-tree', '--namespace'].includes(flag),
      ),
    });
  }
  return pushes;
}

const wrapperShells = new Set(
  ['bash', 'sh', 'zsh', 'dash'].flatMap(name => [
    name,
    '/bin/' + name,
    '/usr/bin/' + name,
  ]),
);

export function wrappedShellScript(command: string): string | null {
  const parts = parse(command.trim());
  if (parts?.length !== 1 || parts[0]!.writes.length) return null;
  const [shell, flag, script, ...rest] = parts[0]!.words;
  return shell &&
    script &&
    !rest.length &&
    wrapperShells.has(shell.text) &&
    ['-c', '-lc'].includes(flag?.text ?? '')
    ? script.text
    : null;
}

function gitRisk(args: string[], lifts: BashLifts): string | null {
  const git = gitCommand(args);
  if (!git) return opaque;
  const { command, flags } = git;
  if (args.some(flag => executingGitOption.test(flag))) return opaque;
  if (command === 'push') {
    const push = pushOf(flags);
    if (push.unverifiable) return opaque;
    return push.deletes || (push.force && !lifts.forcePush)
      ? destructive
      : null;
  }
  if (
    [
      'reset',
      'rebase',
      'filter-branch',
      'filter-repo',
      'update-ref',
      'reflog',
    ].includes(command ?? '') ||
    (command === 'clean' &&
      !flags.some(flag => /^(?:--dry-run|-[dfnxX]*n[dfnxX]*)$/.test(flag))) ||
    (command === 'commit' && flags.includes('--amend')) ||
    (['branch', 'tag', 'checkout', 'switch', 'restore'].includes(
      command ?? '',
    ) &&
      flags.some(flag =>
        /^--(?:force|delete|discard-changes)$|^-[a-zA-Z]*[fDBd][a-zA-Z]*$/.test(
          flag,
        ),
      ))
  )
    return destructive;
  return null;
}

function commandRisk(
  name: string,
  args: string[],
  piped: boolean,
  lifts: BashLifts,
  depth = 0,
): string | null {
  if (depth > 4) return opaque;
  if (
    managers.has(name) &&
    args[0]?.startsWith('-') &&
    args.some(arg => !arg.startsWith('-'))
  )
    return opaque;
  if (
    name === 'npx' ||
    (managers.has(name) && ['dlx', 'x'].includes(args[0] ?? ''))
  )
    return transfer;
  if (managers.has(name) && args[0] === 'exec') {
    const command = args[1] === '--' ? args.slice(2) : args.slice(1);
    const executable = command[0];
    return executable && !executable.startsWith('-')
      ? commandRisk(
          binary(executable),
          command.slice(1),
          piped,
          lifts,
          depth + 1,
        )
      : opaque;
  }
  if (
    [
      'sudo',
      'doas',
      'su',
      'pkexec',
      'runas',
      'chown',
      'chgrp',
      'takeown',
    ].includes(name) ||
    (name === 'chmod' &&
      args.some(arg => /^(?:[2467][0-7]{3}|[ugoa]*\+s)$/.test(arg)))
  )
    return escalation;
  if (
    [
      'rm',
      'rmdir',
      'unlink',
      'shred',
      'del',
      'erase',
      'remove-item',
      'rd',
      'diskpart',
      'format',
      'mkfs',
      'dd',
    ].includes(name) ||
    name.startsWith('mkfs.') ||
    (name === 'find' && args.includes('-delete')) ||
    (name === 'rsync' && args.some(arg => arg.startsWith('--delete'))) ||
    (name === 'robocopy' &&
      args.some(arg => /^\/(?:mir|purge|move|mov)$/i.test(arg)))
  )
    return destructive;
  if (
    (shells.has(name) && piped) ||
    ['ftp', 'sftp', 'scp', 'ssh', 'nc', 'netcat', 'ncat'].includes(name) ||
    (name === 'rsync' &&
      args.some(arg => /^(?:[^/]+@)?[^/:]+:(?:[^\\/]|$)/.test(arg))) ||
    (receive.has(name) &&
      args.some(
        arg =>
          /^-[A-Za-z]*[dFTKuU]/.test(arg) ||
          /^(?:--(?:data|form|upload|post|body|input-file|config|user|proxy-user|oauth2-bearer)|-body|https?:\/\/[^/]+@)/i.test(
            arg,
          ),
      ))
  )
    return transfer;
  if (
    shells.has(name) ||
    [
      'eval',
      'exec',
      'source',
      '.',
      'xargs',
      'env',
      'command',
      'time',
      'nohup',
      'nice',
      'ionice',
      'timeout',
      'taskset',
      'setsid',
      'stdbuf',
      'busybox',
      'git-lfs',
    ].includes(name) ||
    (/^(?:node|bun|deno|ruby|perl|python\d*|php)$/.test(name) &&
      (args[0] === 'eval' ||
        args.some(arg =>
          /^(?:--(?:eval|print)(?:=|$)|-[ec]|-command\b|-encodedcommand\b)/i.test(
            arg,
          ),
        ))) ||
    (name === 'find' && args.some(arg => /^-(?:exec|ok)(?:dir)?$/.test(arg))) ||
    ['cd', 'pushd', 'popd'].includes(name) ||
    /^[_A-Za-z][_A-Za-z0-9]*=/.test(name)
  )
    return opaque;
  return name === 'git' ? gitRisk(args, lifts) : null;
}

const location = (argument: string) =>
  argument.startsWith('-') ? argument.split(/=(.*)/s, 2)[1] : argument;
const pathLike = (argument: string) =>
  /^(?:[A-Za-z]:|[./\\~])/.test(argument) ||
  (/[\\/]/.test(argument) && !/^(?:https?|ssh):\/\//i.test(argument));

function manifestScript(
  directory: string,
  name: string,
  file: (directory: string, path: string) => string | null,
): { value: string; directory: string } | { reason: string } | undefined {
  const manifest = file(directory, 'package.json');
  if (!manifest) return { reason: external };
  try {
    if (statSync(manifest).size > 1_000_000) return { reason: opaque };
    const scripts = JSON.parse(readFileSync(manifest, 'utf8'))?.scripts;
    const value =
      scripts && Object.hasOwn(scripts, name) ? scripts[name] : null;
    if (typeof value !== 'string') return undefined;
    const hooks = ['pre' + name, name, 'post' + name].flatMap(key =>
      typeof scripts[key] === 'string' ? [scripts[key] as string] : [],
    );
    return { value: hooks.join('\n'), directory };
  } catch (error) {
    return {
      reason:
        (error as NodeJS.ErrnoException).code === 'ENOENT'
          ? 'This package script could resolve outside the session folder.'
          : opaque,
    };
  }
}

export function analyzeClaudeBash(
  command: string,
  directory: string,
  file: (directory: string, path: string) => string | null,
  depth = 0,
  lifts: BashLifts = {},
): Analysis {
  const parts = parse(command.trim());
  if (!parts || depth > 4)
    return {
      reason: /(?:curl|wget)\b.*\|\s*(?:ba|z|da|k)?sh\b/i.test(command)
        ? transfer
        : opaque,
    };
  let script: string | undefined;
  const scripts: string[] = [];
  for (const [index, part] of parts.entries()) {
    const [first, ...rest] = part.words;
    const name = binary(first!.text);
    const args = rest.map(word => word.text);
    const risk = commandRisk(
      name,
      args,
      parts[index - 1]?.separator === '|',
      lifts,
    );
    if (risk) return { reason: risk };
    if (/[\\/]/.test(first!.text) && !file(directory, first!.text))
      return { reason: external };
    for (const { text } of part.writes) {
      if (!file(directory, text)) return { reason: external };
    }
    const pushed = name === 'git' ? gitCommand(args) : null;
    const refspecs =
      pushed?.command === 'push' ? pushOf(pushed.flags).refspecs : [];
    for (const argument of args) {
      if (refspecs.includes(argument) && branchRefspec.test(argument)) continue;
      const path = location(argument);
      if (
        path &&
        (pathLike(path) || /^[\w.-]+$/.test(path)) &&
        !file(directory, path)
      )
        return { reason: external };
      if (path && /^[^:\s]+:\/\/[^/]+@/.test(path)) return { reason: transfer };
    }
    if (!managers.has(name)) continue;
    if (
      args.some(arg =>
        /^(?:--(?:cwd|prefix|dir|filter|workspace)|-C)(?:=|$)/.test(arg),
      )
    )
      return { reason: opaque };
    const runner = args[0];
    if (runner && ['exec', 'dlx', 'x'].includes(runner)) continue;
    const scriptName =
      runner === 'run' || runner === 'run-script'
        ? args[1]
        : runner &&
            (name === 'yarn' ||
              name === 'pnpm' ||
              runner === 'test' ||
              runner === 'start')
          ? runner
          : null;
    if (!scriptName || scriptName.startsWith('-') || /[\\/]/.test(scriptName))
      continue;
    const definition = manifestScript(directory, scriptName, file);
    if (!definition) continue;
    if ('reason' in definition) return definition;
    const check = analyzeClaudeBash(
      definition.value,
      definition.directory,
      file,
      depth + 1,
      lifts,
    );
    if ('reason' in check) return check;
    scripts.push(definition.value, ...check.scripts);
    if (parts.length === 1) script = definition.value;
  }
  const prefix = prefixOf(parts[0]!.words);
  lexeme.lastIndex = 0;
  const normalized = Array.from(
    command.trim().matchAll(lexeme),
    match => match[0],
  )
    .filter(token => !/^[ \t]+$/.test(token))
    .map(token => (token === '\n' || token === '\r\n' ? ';' : token))
    .join(' ');
  return { command: normalized, prefix, script, scripts };
}
