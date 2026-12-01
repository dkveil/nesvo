import {
  parseDurationMs,
  workflowLimits,
  stepResultLimits,
  type Evidence,
  type StepResult,
} from '@nesvo/contracts';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { StepShell as StepShellChoice } from '@nesvo/contracts';
import { terminalEnvironment } from '../../environment/source';
import { filterResultText } from '../evidence';
import type { StepExecution, StepExecutor, StepOutcome } from '../runner';
import { NO_OUTPUTS, parseStepOutputs } from './outputs';
import {
  missingProgramHint,
  withheldNotice,
} from '../../environment/references';
import {
  OwnedProcessError,
  TailBuffer,
  runOwnedProcess,
  type OwnedProcessResult,
} from './process';

export { SECRET_NAME as SECRET_VARIABLE } from '../../environment/compose';
import { SECRET_NAME as SECRET_VARIABLE } from '../../environment/compose';
export const STEP_OUTPUT_BYTES = workflowLimits.evidenceBytesPerStep;

const DEFAULT_TIMEOUT_MS = 15 * 60_000;
const SUMMARY_TAIL_CHARS = 2_000;

export type ShellRun = {
  process: OwnedProcessResult | null;
  failure: string | null;
  log: string;
  secrets: string[];
  withheld: string[];
  evidence: Evidence[];
  finishedAt: string;
};

const envName = (value: string) =>
  value.toUpperCase().replace(/[^A-Z0-9]+/g, '_');

export function stepEnvironment(execution: StepExecution): {
  env: NodeJS.ProcessEnv;
  secrets: string[];
  withheld: string[];
} {
  const inherited = execution.environment;
  const allowed = new Set(
    execution.definition.needs
      .filter(need => need.startsWith('env:'))
      .map(need => need.slice('env:'.length)),
  );
  const restricted = execution.environmentTrust === 'restricted';
  const env: NodeJS.ProcessEnv = {};
  const secrets: string[] = [];
  const withheld: string[] = [];
  for (const [name, value] of Object.entries(inherited)) {
    if (value == null) continue;
    const listed = allowed.has(name);
    if (!listed && name.startsWith('NESVO_')) continue;
    if (SECRET_VARIABLE.test(name)) {
      if (restricted && !listed) {
        withheld.push(name);
        continue;
      }
      if (value) secrets.push(value);
    }
    env[name] = value;
  }
  for (const [step, outputs] of execution.outputs)
    for (const [key, value] of Object.entries(outputs)) {
      const name = `NESVO_OUTPUT_${envName(step)}_${envName(key)}`;
      env[name] ??= filterResultText(value, secrets);
    }
  return {
    env: {
      ...env,
      NESVO_RUN_ID: execution.run.id,
      NESVO_STEP_NAME: execution.step.name,
      NESVO_PHASE: execution.step.phase,
      ...(execution.step.iteration
        ? { NESVO_STEP_ITERATION: String(execution.step.iteration) }
        : {}),
      NESVO_SPEC_PATH: execution.run.specPath,
      NESVO_PROJECT_ROOT: execution.run.projectRoot,
      CI: '1',
      GIT_TERMINAL_PROMPT: '0',
    },
    secrets,
    withheld: withheld.sort(),
  };
}

export type StepShell = {
  command: string;
  args: string[];
  windowsVerbatimArguments: boolean;
  dispose: () => Promise<void>;
};

const windowsScript = (body: string) =>
  ['@echo off', 'chcp 65001 >nul', ...body.split(/\r?\n/), ''].join('\r\n');

const temporaryScript = async (name: string, content: string) => {
  const directory = await mkdtemp(join(tmpdir(), 'nesvo-step-'));
  const dispose = () => rm(directory, { recursive: true, force: true });
  const script = join(directory, name);
  try {
    await writeFile(script, content, { mode: 0o600 });
  } catch (error) {
    await dispose().catch(() => undefined);
    throw error;
  }
  return { script, dispose };
};

export const prepareShell = async (
  body: string,
  choice: StepShellChoice = terminalEnvironment.stepShell(),
): Promise<StepShell> => {
  if (process.platform !== 'win32')
    return {
      command: '/bin/sh',
      args: ['-c', body],
      windowsVerbatimArguments: false,
      dispose: () => Promise.resolve(),
    };
  if (choice === 'powershell') {
    const { script, dispose } = await temporaryScript(
      'step.ps1',
      [
        '\uFEFF' + body.replace(/\r?\n/g, '\r\n'),
        'if (-not $?) { if ($LASTEXITCODE) { exit $LASTEXITCODE } else { exit 1 } }',
        'exit 0',
        '',
      ].join('\r\n'),
    );
    const system = terminalEnvironment.pick(['SystemRoot']).SystemRoot;
    return {
      command: join(
        system ?? 'C:\\Windows',
        'System32',
        'WindowsPowerShell',
        'v1.0',
        'powershell.exe',
      ),
      args: [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        script,
      ],
      windowsVerbatimArguments: false,
      dispose,
    };
  }
  if (choice === 'git-bash') {
    const bash = terminalEnvironment.gitBashPath();
    if (!bash)
      throw new Error(
        'The step shell is Git Bash, but Git Bash was not found on this computer. Install Git for Windows or choose another step shell in Settings.',
      );
    const { script, dispose } = await temporaryScript('step.sh', body + '\n');
    return {
      command: bash,
      args: ['--noprofile', '--norc', script.replaceAll('\\', '/')],
      windowsVerbatimArguments: false,
      dispose,
    };
  }
  const { script, dispose } = await temporaryScript(
    'step.cmd',
    windowsScript(body),
  );
  return {
    command: process.env.ComSpec ?? 'cmd.exe',
    args: ['/d', '/s', '/c', `""${script}""`],
    windowsVerbatimArguments: true,
    dispose,
  };
};

export type LocalInvocation = {
  executable: string;
  args: string[];
  cwd: string;
  batch: boolean;
  logFile: string;
  mode: string;
};

export async function runShellStep(
  execution: StepExecution,
  invocation?: LocalInvocation,
): Promise<ShellRun | null> {
  const { env, secrets, withheld } = stepEnvironment(execution);
  const combined = new TailBuffer(STEP_OUTPUT_BYTES);
  let result: OwnedProcessResult | null = null;
  let failure: string | null = null;
  let recording: Promise<void> = Promise.resolve();
  let shell: StepShell | null = null;
  try {
    if (invocation?.batch)
      shell = await prepareShell(
        ['"' + invocation.executable + '"', ...invocation.args].join(' '),
        'cmd',
      );
    else if (!invocation) shell = await prepareShell(execution.definition.body);
    if (invocation) env.NESVO_SESSION_MODE = invocation.mode;
    result = await runOwnedProcess({
      command: shell?.command ?? invocation!.executable,
      args: shell?.args ?? invocation!.args,
      windowsVerbatimArguments: shell?.windowsVerbatimArguments ?? false,
      cwd: invocation?.cwd ?? execution.run.directory,
      env,
      timeoutMs:
        parseDurationMs(execution.definition.timeout) ?? DEFAULT_TIMEOUT_MS,
      maxOutputBytes: STEP_OUTPUT_BYTES,
      signal: execution.signal,
      onSpawn: pid => {
        recording = execution.evidence
          .recordProcess(execution.step, pid, Date.now())
          .catch(() => undefined);
      },
      onStdout: chunk => combined.push(chunk),
      onStderr: chunk => combined.push(chunk),
    });
  } catch (error) {
    if (!execution.signal.aborted)
      failure =
        error instanceof OwnedProcessError
          ? error.message
          : 'The command could not start.';
  } finally {
    await recording;
    await execution.evidence.clearProcess(execution.step).catch(() => undefined);
    await shell?.dispose().catch(() => undefined);
  }
  if (execution.signal.aborted) return null;
  const log = filterResultText(combined.text(), secrets);
  const file = invocation?.logFile ?? `attempt-${execution.step.attempt}.log`;
  await execution.evidence.write(execution.step, file, log);
  return {
    process: result,
    failure: failure ? filterResultText(failure, secrets) : null,
    log,
    secrets,
    withheld,
    evidence: [{ kind: 'log', label: 'Output', path: file, text: null, url: null }],
    finishedAt: execution.now().toISOString(),
  };
}

export function outcomeSummary(
  run: ShellRun,
  timeout: string,
  extra: string[] = [],
): string {
  const head = run.failure
    ? run.failure
    : run.process?.timedOut
      ? `Timed out after ${timeout}; the process was stopped.`
      : run.process?.code != null
        ? `Exit code ${run.process.code}.`
        : `Ended by signal ${run.process?.signal ?? 'unknown'}.`;
  const tail = run.log.trimEnd().slice(-SUMMARY_TAIL_CHARS).trim();
  const withheld = withheldNotice(run.withheld);
  const missing = missingProgramHint(run.process?.code ?? null, run.log);
  const summary = [
    ...(withheld ? [withheld] : []),
    head,
    ...(missing ? [missing] : []),
    ...extra,
    ...(tail ? [`Last output:\n${tail}`] : []),
  ].join(
    '\n\n',
  );
  return summary.length > stepResultLimits.summary
    ? summary.slice(0, stepResultLimits.summary)
    : summary;
}

export const succeeded = (run: ShellRun) =>
  !run.failure && !run.process?.timedOut && run.process?.code === 0;

export function shellResult(
  execution: StepExecution,
  run: ShellRun,
  status: StepResult['status'],
  summary: string,
  outputs: Record<string, string> = {},
): StepResult {
  const startedAt = execution.step.startedAt ?? run.finishedAt;
  return {
    name: execution.step.name,
    type: execution.step.type,
    phase: execution.step.phase,
    status,
    summary,
    evidence: run.evidence,
    outputs,
    startedAt,
    finishedAt: run.finishedAt,
    durationMs: Math.max(0, Date.parse(run.finishedAt) - Date.parse(startedAt)),
    cost: { usd: null, inputTokens: null, outputTokens: null, provider: null },
    attempt: Math.max(execution.step.attempt, 1),
  };
}

export const commandExecutor: StepExecutor = async (
  execution,
): Promise<StepOutcome> => {
  const run = await runShellStep(execution);
  if (!run) return { kind: 'interrupted' };
  const parsed = run.process
    ? parseStepOutputs(run.process.stdout, run.secrets)
    : NO_OUTPUTS;
  return {
    kind: 'result',
    result: shellResult(
      execution,
      run,
      succeeded(run) ? 'pass' : 'fail',
      outcomeSummary(
        run,
        execution.definition.timeout,
        parsed.note ? [parsed.note] : [],
      ),
      parsed.outputs,
    ),
  };
};
