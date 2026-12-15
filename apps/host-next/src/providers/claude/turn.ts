import type { Executable } from '../executable.ts';
import { spawnProvider, terminate } from '../executable.ts';
import type {
  RunningTurn,
  TurnEvent,
  TurnInput,
  TurnOutcome,
} from '../adapter.ts';
import { captureStderr, readJsonLines } from '../process-io.ts';
import { errorText, safeMessage } from '../redact.ts';
import { turnArgs } from './args.ts';
import { createClaudeStream } from './stream.ts';

export const startClaudeTurn = (
  executable: Executable,
  environment: NodeJS.ProcessEnv,
  input: TurnInput,
  onEvent: (event: TurnEvent) => void,
): RunningTurn => {
  if (!input.threadId) throw new Error('Claude Code turns need a session id.');
  const child = spawnProvider(
    executable,
    turnArgs({
      threadId: input.threadId,
      resume: input.resume,
      model: input.model,
      effort: input.effort,
    }),
    { cwd: input.folder, environment },
  );
  const stderr = captureStderr(child);
  const stream = createClaudeStream(onEvent);
  let stopped = false;
  let invalid: string | null = null;
  let spawnError: string | null = null;
  readJsonLines(
    child,
    message => {
      try {
        stream.handle(message);
      } catch (error) {
        invalid ??= errorText(error);
      }
    },
    reason => {
      invalid ??= reason;
    },
  );
  child.once('error', error => {
    spawnError = errorText(error);
  });
  child.stdin.on('error', () => {});
  child.stdin.end(input.prompt);
  const done = new Promise<TurnOutcome>(resolve => {
    child.once('close', (code, signal) => {
      const { state } = stream;
      if (spawnError)
        return resolve({
          status: 'failed',
          cause: `Claude Code could not be started: ${spawnError}`,
        });
      if (invalid)
        return resolve({
          status: 'failed',
          cause: `Claude Code sent output Nesvo Next could not read: ${invalid}`,
        });
      if (state.providerFailure)
        return resolve({ status: 'failed', cause: state.providerFailure });
      if (stopped && state.success && state.hasText)
        return resolve({ status: 'completed' });
      if (stopped) return resolve({ status: 'stopped' });
      if (!state.resultSeen && state.initialized)
        return resolve({
          status: 'interrupted',
          cause: `Claude Code disconnected before the turn finished (${signal ?? `exit ${code}`}).`,
        });
      if (code !== 0) {
        const detail = safeMessage(stderr());
        return resolve({
          status: 'failed',
          cause: `Claude Code exited with code ${code}${detail ? `: ${detail}` : '.'}`,
        });
      }
      if (!state.success)
        return resolve({
          status: 'failed',
          cause: 'Claude Code did not complete the turn.',
        });
      if (!state.hasText)
        return resolve({
          status: 'failed',
          cause: 'Claude Code completed without an assistant response.',
        });
      resolve({ status: 'completed' });
    });
  });
  return {
    done,
    stop: async () => {
      stopped = true;
      await terminate(child);
    },
  };
};
