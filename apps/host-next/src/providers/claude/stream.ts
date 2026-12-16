import { z } from 'zod';
import type { TurnEvent } from '../adapter.ts';
import { safeMessage } from '../redact.ts';
import { toolSummary } from '../tool-summary.ts';

const Frame = z
  .object({
    type: z.string(),
    parent_tool_use_id: z.string().nullable().optional(),
  })
  .loose();

const Block = z
  .object({
    type: z.string(),
    text: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    input: z.unknown().optional(),
    tool_use_id: z.string().optional(),
    is_error: z.boolean().optional(),
  })
  .loose();

const Init = z
  .object({
    subtype: z.literal('init'),
    session_id: z.string().min(1).max(200),
  })
  .loose();
const StreamEvent = z
  .object({ event: z.object({ type: z.string() }).loose() })
  .loose();
const MessageStart = z
  .object({ message: z.object({ id: z.string() }).loose() })
  .loose();
const BlockStart = z
  .object({ index: z.number(), content_block: Block })
  .loose();
const BlockDelta = z
  .object({
    index: z.number(),
    delta: z.object({ type: z.string(), text: z.string().optional() }).loose(),
  })
  .loose();
const Assistant = z
  .object({
    message: z
      .object({ id: z.string().optional(), content: z.array(Block).optional() })
      .loose(),
    error: z.unknown().optional(),
  })
  .loose();
const User = z
  .object({
    message: z
      .object({ content: z.union([z.string(), z.array(Block)]) })
      .loose(),
  })
  .loose();
const Result = z
  .object({
    subtype: z.string().optional(),
    is_error: z.boolean().optional(),
    result: z.string().optional(),
    errors: z.array(z.string()).optional(),
  })
  .loose();

const failureText = (category: string | null, message: string | null) => {
  if (
    category === 'authentication_failed' ||
    category === 'authentication_error'
  )
    return 'Claude Code needs you to sign in again. Run claude auth login, then send the message again.';
  if (category === 'rate_limit' || category === 'rate_limit_error')
    return 'Claude Code reached a usage limit. Try again after the limit resets.';
  const detail = message ? safeMessage(message) : null;
  return detail
    ? `Claude Code reported an error: ${detail}`
    : 'Claude Code reported an error.';
};

export const createClaudeStream = (emit: (event: TurnEvent) => void) => {
  const segments = new Map<string, Map<number, string>>();
  const tools = new Set<string>();
  let currentMessage: string | null = null;
  let anonymous = 0;
  const state = {
    initialized: false,
    resultSeen: false,
    success: false,
    hasText: false,
    providerFailure: null as string | null,
  };
  const publish = (segment: string) => {
    const text = [...(segments.get(segment)?.entries() ?? [])]
      .sort(([left], [right]) => left - right)
      .map(([, value]) => value)
      .join('');
    if (text.trim()) state.hasText = true;
    emit({ type: 'text', segment, text });
  };
  const setBlock = (segment: string, index: number, text: string) => {
    const blocks = segments.get(segment) ?? new Map<number, string>();
    blocks.set(index, text);
    segments.set(segment, blocks);
    publish(segment);
  };
  const tool = (
    id: string,
    name: string,
    input: unknown,
    status: 'running' | 'completed' | 'failed',
  ) => {
    tools.add(id);
    emit({ type: 'tool', id, name, summary: toolSummary(input), status });
  };
  const streamEvent = (raw: unknown) => {
    const parsed = StreamEvent.safeParse(raw);
    if (!parsed.success) return;
    const event = parsed.data.event;
    if (event.type === 'message_start') {
      const start = MessageStart.safeParse(event);
      currentMessage = start.success
        ? start.data.message.id
        : `message-${++anonymous}`;
    } else if (event.type === 'content_block_start') {
      const start = BlockStart.safeParse(event);
      if (
        start.success &&
        start.data.content_block.type === 'tool_use' &&
        start.data.content_block.id
      )
        tool(
          start.data.content_block.id,
          start.data.content_block.name ?? 'Tool',
          undefined,
          'running',
        );
    } else if (event.type === 'content_block_delta') {
      const delta = BlockDelta.safeParse(event);
      if (
        !delta.success ||
        delta.data.delta.type !== 'text_delta' ||
        !currentMessage
      )
        return;
      const existing =
        segments.get(currentMessage)?.get(delta.data.index) ?? '';
      setBlock(
        currentMessage,
        delta.data.index,
        existing + (delta.data.delta.text ?? ''),
      );
    }
  };
  const assistant = (raw: unknown) => {
    const parsed = Assistant.safeParse(raw);
    if (!parsed.success) return;
    const message = parsed.data.message;
    const segment = message.id ?? currentMessage ?? `message-${++anonymous}`;
    const content = message.content ?? [];
    const text = content
      .filter(block => block.type === 'text')
      .map(block => block.text ?? '')
      .join('');
    if (parsed.data.error !== undefined) {
      const category =
        typeof parsed.data.error === 'string' ? parsed.data.error : null;
      state.providerFailure = failureText(category, text || null);
      return;
    }
    if (text) {
      segments.set(segment, new Map([[0, text]]));
      publish(segment);
    }
    for (const block of content)
      if (block.type === 'tool_use' && block.id)
        tool(block.id, block.name ?? 'Tool', block.input, 'running');
  };
  const user = (raw: unknown) => {
    const parsed = User.safeParse(raw);
    if (!parsed.success || typeof parsed.data.message.content === 'string')
      return;
    for (const block of parsed.data.message.content)
      if (
        block.type === 'tool_result' &&
        block.tool_use_id &&
        tools.has(block.tool_use_id)
      )
        emit({
          type: 'tool',
          id: block.tool_use_id,
          name: '',
          summary: '',
          status: block.is_error ? 'failed' : 'completed',
        });
  };
  const result = (raw: unknown) => {
    const parsed = Result.parse(raw);
    state.resultSeen = true;
    state.success = parsed.is_error === false && parsed.subtype === 'success';
    if (!state.success && !state.providerFailure) {
      const message = parsed.result ?? parsed.errors?.join(' ') ?? null;
      state.providerFailure = failureText(
        parsed.subtype && parsed.subtype !== 'success' ? parsed.subtype : null,
        message,
      );
    }
    if (state.success && !state.hasText && parsed.result?.trim()) {
      setBlock(`result-${++anonymous}`, 0, parsed.result);
    }
  };
  const handle = (raw: unknown) => {
    const frame = Frame.safeParse(raw);
    if (!frame.success || frame.data.parent_tool_use_id) return;
    switch (frame.data.type) {
      case 'system': {
        const init = Init.safeParse(raw);
        if (init.success) {
          state.initialized = true;
          emit({ type: 'thread', threadId: init.data.session_id });
        }
        return;
      }
      case 'stream_event':
        return streamEvent(raw);
      case 'assistant':
        return assistant(raw);
      case 'user':
        return user(raw);
      case 'result':
        return result(raw);
      default:
        return;
    }
  };
  return { handle, state };
};
