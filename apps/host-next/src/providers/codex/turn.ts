import { z } from 'zod';
import type {
  RunningTurn,
  TurnEvent,
  TurnInput,
  TurnOutcome,
} from '../adapter.ts';
import type { Executable } from '../executable.ts';
import { errorText, safeMessage } from '../redact.ts';
import {
  COMMAND_APPROVAL,
  FILE_APPROVAL,
  approvalRequestId,
  parseApproval,
} from './approvals.ts';
import {
  appliedPolicy,
  codexPolicy,
  threadPolicyParams,
  turnPolicyParams,
} from './policy.ts';
import {
  CodexDisconnectedError,
  initializePeer,
  openPeer,
  type Notification,
  type RpcId,
  type ServerRequest,
} from './rpc.ts';

const NOT_PENDING =
  'This approval request is no longer active in this session.';
const POLICY_NOT_APPLIED =
  'Codex did not apply the requested permission policy.';
const Resolved = z
  .object({ requestId: z.union([z.string(), z.number()]) })
  .loose();

const Item = z.object({ id: z.string(), type: z.string() }).loose();
const ItemParams = z
  .object({ item: Item, turnId: z.string().optional() })
  .loose();
const DeltaParams = z
  .object({
    itemId: z.string(),
    delta: z.string(),
    turnId: z.string().optional(),
  })
  .loose();
const TurnError = z
  .object({
    message: z.string().optional(),
    codexErrorInfo: z.unknown().optional(),
  })
  .loose()
  .nullable()
  .optional();
const Completed = z
  .object({
    turn: z
      .object({ id: z.string(), status: z.string(), error: TurnError })
      .loose(),
  })
  .loose();
const ErrorParams = z
  .object({ error: TurnError, willRetry: z.boolean().optional() })
  .loose();
const ThreadResponse = z
  .object({ thread: z.object({ id: z.string().min(1).max(200) }).loose() })
  .loose();
const TurnResponse = z
  .object({ turn: z.object({ id: z.string() }).loose() })
  .loose();

const TOOL_TYPES: Record<string, string> = {
  commandExecution: 'Command',
  fileChange: 'File change',
  webSearch: 'Web search',
  mcpToolCall: 'MCP tool',
  dynamicToolCall: 'Tool',
};

const category = (info: unknown): string | null => {
  if (typeof info === 'string') return info;
  if (typeof info === 'object' && info !== null)
    return Object.keys(info)[0] ?? null;
  return null;
};

const failureText = (error: z.infer<typeof TurnError>): string => {
  const kind = category(error?.codexErrorInfo);
  if (kind === 'unauthorized')
    return 'Codex needs you to sign in again. Run codex login, then send the message again.';
  if (kind === 'usageLimitExceeded')
    return 'Codex reached a usage limit. Try again after the limit resets.';
  if (kind === 'rateLimitExceeded')
    return 'Codex is rate limited. Try again in a moment.';
  const detail = error?.message ? safeMessage(error.message) : null;
  return detail
    ? `Codex reported an error: ${detail}`
    : 'Codex did not complete the turn.';
};

const commandText = (item: Record<string, unknown>) => {
  const command = item.command;
  if (typeof command === 'string') return command;
  if (Array.isArray(command))
    return command.filter(part => typeof part === 'string').join(' ');
  if (typeof item.query === 'string') return item.query;
  return '';
};

const toolStatus = (item: Record<string, unknown>, completed: boolean) => {
  if (item.status === 'failed' || item.status === 'declined')
    return 'failed' as const;
  if (typeof item.exitCode === 'number' && item.exitCode !== 0)
    return 'failed' as const;
  return completed ? ('completed' as const) : ('running' as const);
};

export const startCodexTurn = (
  executable: Executable,
  environment: NodeJS.ProcessEnv,
  input: TurnInput,
  onEvent: (event: TurnEvent) => void,
): RunningTurn => {
  const texts = new Map<string, string>();
  const items = new Map<string, Record<string, unknown>>();
  const pending = new Map<string, RpcId>();
  const seen = new Set<string>();
  const policy = codexPolicy(input.mode, input.folder);
  let threadId: string | null = null;
  let turnId: string | null = null;
  let stopped = false;
  let failure: string | null = null;
  let finish: (outcome: TurnOutcome) => void = () => {};
  const done = new Promise<TurnOutcome>(resolve => {
    finish = resolve;
  });
  const text = (segment: string, value: string) => {
    texts.set(segment, value);
    onEvent({ type: 'text', segment, text: value });
  };
  const handle = ({ method, params }: Notification) => {
    if (method === 'item/agentMessage/delta') {
      const delta = DeltaParams.safeParse(params);
      if (delta.success)
        text(
          delta.data.itemId,
          (texts.get(delta.data.itemId) ?? '') + delta.data.delta,
        );
    } else if (method === 'item/started' || method === 'item/completed') {
      const parsed = ItemParams.safeParse(params);
      if (!parsed.success) return;
      const item = parsed.data.item;
      items.set(item.id, item);
      if (
        item.type === 'agentMessage' &&
        method === 'item/completed' &&
        typeof item.text === 'string'
      )
        text(item.id, item.text);
      const name = TOOL_TYPES[item.type];
      if (name)
        onEvent({
          type: 'tool',
          id: item.id,
          name,
          summary: commandText(item).slice(0, 200),
          status: toolStatus(item, method === 'item/completed'),
        });
    } else if (method === 'error') {
      const parsed = ErrorParams.safeParse(params);
      if (parsed.success && parsed.data.willRetry !== true)
        failure ??= failureText(parsed.data.error);
    } else if (method === 'serverRequest/resolved') {
      const parsed = Resolved.safeParse(params);
      if (!parsed.success) return;
      const requestId = approvalRequestId(parsed.data.requestId);
      if (pending.delete(requestId))
        onEvent({ type: 'approval-withdrawn', requestId });
    } else if (method === 'turn/completed') {
      const parsed = Completed.safeParse(params);
      if (!parsed.success || (turnId && parsed.data.turn.id !== turnId)) return;
      pending.clear();
      const status = parsed.data.turn.status;
      if (status === 'completed') {
        const hasText = [...texts.values()].some(value => value.trim());
        finish(
          hasText
            ? { status: 'completed' }
            : {
                status: 'failed',
                cause: 'Codex completed without an assistant response.',
              },
        );
      } else if (status === 'interrupted') {
        finish(
          stopped
            ? { status: 'stopped' }
            : { status: 'interrupted', cause: 'Codex interrupted the turn.' },
        );
      } else
        finish({
          status: 'failed',
          cause: failure ?? failureText(parsed.data.turn.error),
        });
    }
  };
  const request = (message: ServerRequest) => {
    if (message.method !== COMMAND_APPROVAL && message.method !== FILE_APPROVAL)
      return false;
    const requestId = approvalRequestId(message.id);
    const parsed = seen.has(requestId)
      ? ({
          status: 'decline',
          failure: 'Codex repeated an approval request.',
        } as const)
      : parseApproval(message, {
          mode: input.mode,
          folder: input.folder,
          threadId,
          turnId,
          items,
        });
    seen.add(requestId);
    if (parsed.status === 'decline') {
      peer.respond(message.id, { decision: 'decline' });
      failure ??= parsed.failure;
      finish({ status: 'failed', cause: parsed.failure });
      return true;
    }
    pending.set(requestId, message.id);
    onEvent({ type: 'approval', request: parsed.approval });
    return true;
  };
  const peer = openPeer(executable, environment, input.folder, handle, request);
  void peer.closed.then(({ code, signal }) => {
    if (stopped) return finish({ status: 'stopped' });
    finish(
      failure
        ? { status: 'failed', cause: failure }
        : {
            status: 'interrupted',
            cause: new CodexDisconnectedError(code, signal).message,
          },
    );
  });
  const run = async () => {
    await initializePeer(peer);
    const response =
      input.resume && input.threadId
        ? await peer.request('thread/resume', {
            threadId: input.threadId,
            cwd: input.folder,
            ...threadPolicyParams(policy),
          })
        : await peer.request('thread/start', {
            ...(input.model === 'default' ? {} : { model: input.model }),
            cwd: input.folder,
            ...threadPolicyParams(policy),
          });
    const thread = ThreadResponse.parse(response);
    if (!appliedPolicy(response, policy)) throw new Error(POLICY_NOT_APPLIED);
    threadId = thread.thread.id;
    onEvent({ type: 'thread', threadId });
    if (stopped) return;
    const turn = TurnResponse.parse(
      await peer.request('turn/start', {
        threadId,
        input: [{ type: 'text', text: input.prompt, text_elements: [] }],
        cwd: input.folder,
        ...turnPolicyParams(policy),
        ...(input.model === 'default' ? {} : { model: input.model }),
        ...(input.effort ? { effort: input.effort } : {}),
      }),
    );
    turnId = turn.turn.id;
  };
  void run().catch(error => {
    if (stopped) return;
    finish({
      status: 'failed',
      cause: `Codex could not start the turn: ${errorText(error)}`,
    });
  });
  void done.then(() => peer.close());
  return {
    done,
    stop: async () => {
      stopped = true;
      pending.clear();
      if (threadId && turnId)
        await Promise.race([
          peer
            .request('turn/interrupt', { threadId, turnId }, 2000)
            .catch(() => undefined),
          new Promise(resolve => setTimeout(resolve, 2000)),
        ]);
      finish({ status: 'stopped' });
      await peer.close();
    },
    decide: (requestId, decision) => {
      const rpcId = pending.get(requestId);
      if (stopped || rpcId === undefined) throw new Error(NOT_PENDING);
      peer.respond(rpcId, {
        decision: decision === 'allow' ? 'accept' : 'decline',
      });
      pending.delete(requestId);
    },
  };
};
