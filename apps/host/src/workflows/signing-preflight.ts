import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { needsGitSigning } from '../providers/claude-bash-rule';
import type { StepExecution } from './runner';
import { runOwnedProcess } from './steps/process';

async function signingReady(execution: StepExecution): Promise<boolean> {
  const { directory } = execution.run;
  const { signal, environment } = execution;
  const env = Object.fromEntries(
    Object.entries(environment).filter(
      ([name]) =>
        !/^GIT_|^NESVO_/i.test(name) ||
        [
          'GIT_CONFIG_NOSYSTEM',
          'GIT_CONFIG_GLOBAL',
          'GIT_CONFIG_SYSTEM',
        ].includes(name),
    ),
  );
  env.GIT_TERMINAL_PROMPT = '0';
  const run = async (command: string, args: string[], cwd: string) => {
    const result = await runOwnedProcess({
      command,
      args,
      cwd,
      env,
      signal,
      timeoutMs: 10_000,
      maxOutputBytes: 2048,
    });
    return {
      ok: result.code === 0 && !result.timedOut,
      code: result.code,
      text: result.stdout.trim(),
    };
  };
  const configured = environment.NESVO_SIGNING_PROBE_ARGV;
  if (configured !== undefined) {
    const args: unknown = JSON.parse(configured);
    if (
      !Array.isArray(args) ||
      !args.length ||
      args.length > 64 ||
      !args.every(value => typeof value === 'string') ||
      !(typeof args[0] === 'string' && isAbsolute(args[0]))
    )
      throw new Error('Invalid signing probe arguments.');
    return (await run(args[0], args.slice(1), directory)).ok;
  }
  const config = (name: string) =>
    run('git', ['config', '--get', name], directory);
  const enabled = await run(
    'git',
    ['config', '--bool', '--get', 'commit.gpgsign'],
    directory,
  );
  if (!enabled.ok && enabled.code !== 1) return false;
  if (
    enabled.text !== 'true' &&
    !execution.definition.needs.includes('git-signing') &&
    !/(?:\s-S\S*|--gpg-sign(?:=|\s|$))/.test(execution.definition.body)
  )
    return true;
  const temporary = await mkdtemp(join(tmpdir(), 'nesvo-signing-'));
  try {
    if (
      !(await run('git', ['init', '--bare', '--template=', '.'], temporary)).ok
    )
      return false;
    const tree = await run(
      'git',
      ['hash-object', '-w', '-t', 'tree', '--stdin'],
      temporary,
    );
    if (!tree.ok || !/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(tree.text))
      return false;
    const args: string[] = [];
    for (const name of [
      'user.name',
      'user.email',
      'user.signingkey',
      'gpg.format',
    ]) {
      const value = await config(name);
      if (value.ok) args.push('-c', name + '=' + value.text);
      else if (value.code !== 1) return false;
    }
    return (
      await run(
        'git',
        [
          ...args,
          'commit-tree',
          '-S',
          tree.text,
          '-m',
          'Signing readiness check',
        ],
        temporary,
      )
    ).ok;
  } finally {
    await rm(temporary, { recursive: true, force: true, maxRetries: 3 });
  }
}

export class SigningPreflight {
  private waiters = 0;
  private episode: string | null = null;

  constructor(
    private readonly notify: (
      execution: StepExecution,
      episode: string,
    ) => void,
  ) {}

  async wait(execution: StepExecution): Promise<void> {
    const { definition, signal } = execution;
    if (
      !definition.needs.includes('git-signing') &&
      !(
        ['command', 'action'].includes(definition.type) &&
        needsGitSigning(definition.body)
      )
    )
      return;
    let waiting = false;
    const setting = Number(
      execution.environment.NESVO_SIGNING_RETRY_SECONDS ?? 15,
    );
    const interval = Number.isFinite(setting)
      ? Math.max(1, Math.min(3600, setting))
      : 15;
    try {
      while (!signal.aborted) {
        if (await signingReady(execution).catch(() => false)) return;
        signal.throwIfAborted();
        if (!waiting) {
          waiting = true;
          this.waiters++;
          execution.setSigningBlocked?.(true);
          if (!this.episode) {
            this.episode = randomUUID();
            this.notify(execution, this.episode);
          }
        }
        await delay(interval * 1000, undefined, { signal });
      }
      signal.throwIfAborted();
    } finally {
      if (waiting) {
        if (--this.waiters === 0) this.episode = null;
        execution.setSigningBlocked?.(false);
      }
    }
  }
}
