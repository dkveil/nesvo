import { randomUUID } from 'node:crypto';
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
import { usesHostPrompts, type ClaudeCapabilities } from './modes.ts';
import {
  ControlCancel,
  ControlRequest,
  controlError,
  parseToolPermission,
  permissionAnswer,
  permissionDenial,
} from './permission.ts';
import { createClaudeStream } from './stream.ts';

const NOT_PENDING =
  'This approval request is no longer active in this session.';

export const startClaudeTurn = (
  executable: Executable,
  environment: NodeJS.ProcessEnv,
  input: TurnInput,
  capabilities: ClaudeCapabilities | null,
  onEvent: (event: TurnEvent) => void,
): RunningTurn => {
  if (!input.threadId) throw new Error('Claude Code turns need a session id.');
  const hostPrompts =
    capabilities !== null && usesHostPrompts(input.mode, capabilities);
  const child = spawnProvider(
    executable,
    turnArgs({
      threadId: input.threadId,
      resume: input.resume,
      model: input.model,
      effort: input.effort,
      mode: input.mode,
      capabilities,
    }),
    { cwd: input.folder, environment },
  );
  const stderr = captureStderr(child);
  const stream = createClaudeStream(onEvent);
  const pending = new Map<string, Record<string, unknown>>();
  let stopped = false;
  let closed = false;
  let invalid: string | null = null;
  let spawnError: string | null = null;
  const writeFrame = (frame: unknown) => {
    if (closed || !child.stdin.writable)
      throw new Error('Claude Code closed its input.');
    child.stdin.write(`${JSON.stringify(frame)}\n`);
  };
  const reply = (frame: unknown) => {
    try {
      writeFrame(frame);
    } catch (error) {
      invalid ??= `Claude permission answer could not be delivered: ${errorText(error)}`;
    }
  };
  const closeInput = () => {
    if (closed) return;
    closed = true;
    pending.clear();
    child.stdin.end();
  };
  const control = (message: unknown) => {
    const cancel = ControlCancel.safeParse(message);
    if (cancel.success) {
      if (pending.delete(cancel.data.request_id))
        onEvent({
          type: 'approval-withdrawn',
          requestId: cancel.data.request_id,
        });
      return true;
    }
    const request = ControlRequest.safeParse(message);
    if (!request.success) return false;
    const requestId = request.data.request_id;
    if (request.data.request.subtype !== 'can_use_tool') {
      reply(controlError(requestId));
      return true;
    }
    if (pending.has(requestId)) {
      invalid ??= 'Claude repeated a permission request.';
      reply(permissionDenial(requestId, 'This request is already waiting.'));
      return true;
    }
    const parsed = parseToolPermission(requestId, request.data.request);
    if (parsed.status === 'deny') {
      reply(permissionDenial(requestId, parsed.message));
      return true;
    }
    pending.set(requestId, parsed.permission.input);
    onEvent({ type: 'approval', request: parsed.permission.approval });
    return true;
  };
  readJsonLines(
    child,
    message => {
      try {
        if (hostPrompts && control(message)) return;
        stream.handle(message);
        if (hostPrompts && stream.state.resultSeen) closeInput();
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
  if (hostPrompts) {
    writeFrame({
      type: 'control_request',
      request_id: randomUUID(),
      request: { subtype: 'initialize', hooks: {}, sdkMcpServers: [] },
    });
    writeFrame({
      type: 'user',
      message: { role: 'user', content: input.prompt },
      parent_tool_use_id: null,
    });
  } else {
    closed = true;
    child.stdin.end(input.prompt);
  }
  const done = new Promise<TurnOutcome>(resolve => {
    child.once('close', (code, signal) => {
      closed = true;
      pending.clear();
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
      pending.clear();
      await terminate(child);
    },
    decide: (requestId, decision) => {
      const input = pending.get(requestId);
      if (stopped || closed || !input) throw new Error(NOT_PENDING);
      writeFrame(permissionAnswer(requestId, decision, input));
      pending.delete(requestId);
    },
  };
};
