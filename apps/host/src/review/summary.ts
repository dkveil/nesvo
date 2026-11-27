import {
  isSessionControlToolName,
  isStageToolName,
  sessionControlToolTitle,
} from '@nesvo/contracts';
import { createHash } from 'node:crypto';

type ControlReceipt = { tool: string; ok: boolean; status: unknown };
export type ControlReplies = Map<string, ControlReceipt>;

const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

const parse = (text: string): unknown => {
  const value = text.trim();
  if (!value.startsWith('{') && !value.startsWith('[')) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
};

function receipt(tool: unknown, value: unknown): ControlReceipt | undefined {
  const reply = record(value);
  if (typeof tool !== 'string' || typeof reply?.ok !== 'boolean')
    return undefined;
  const name = tool.replace(/^mcp__nesvo__/, '');
  const resolved = name === 'nesvo_delegate' ? 'session_delegate' : name;
  if (!isSessionControlToolName(resolved) && !isStageToolName(resolved))
    return undefined;
  return { tool: resolved, ok: reply.ok, status: reply.status };
}

function fingerprint(value: unknown): string {
  try {
    const ordered = JSON.stringify(value, (_, entry: unknown) => {
      const fields = record(entry);
      return fields
        ? Object.fromEntries(
            Object.keys(fields)
              .sort()
              .map(key => [key, fields[key]]),
          )
        : entry;
    });
    return createHash('sha256').update(ordered).digest('hex');
  } catch {
    return '';
  }
}

export function rememberControlReply(
  replies: ControlReplies,
  tool: string,
  text: string,
): void {
  if (replies.size >= 1000) return;
  const value = parse(text);
  const item = receipt(tool, value);
  if (!item) return;
  const key = fingerprint(value);
  if (key) replies.set(key, item);
}

function envelope(value: unknown): ControlReceipt | undefined {
  const entry = record(value);
  return entry &&
    (typeof entry.isError === 'boolean' || typeof entry.success === 'boolean')
    ? receipt(entry.tool, entry.result)
    : undefined;
}

function describe(receipts: ControlReceipt[]): string {
  const [first] = receipts;
  if (
    receipts.length === 1 &&
    (first?.tool === 'workflow_start' ||
      first?.tool === 'session_start_workflow') &&
    first.ok
  ) {
    if (first.status === 'pending')
      return 'Requested approval to start a child workflow.';
    if (first.status === 'started') return 'Started a child workflow.';
  }
  const names = [...new Set(receipts.map(item => item.tool))]
    .slice(0, 3)
    .map(tool => {
      if (tool === 'workflow_start' || tool === 'session_start_workflow')
        return 'start a child workflow';
      const title = sessionControlToolTitle(tool);
      return title.charAt(0).toLowerCase() + title.slice(1);
    });
  return (
    'This turn used session controls to ' +
    new Intl.ListFormat('en').format(names) +
    '.'
  );
}

export function savedResultSummary(
  text: string,
  replies?: ControlReplies,
): string {
  if (!text.includes('{') || (!replies?.size && !text.includes('"tool"')))
    return text;

  const removed: ControlReceipt[] = [];
  const withoutPayload = (candidate: string) => {
    const value = parse(candidate);
    if (value === undefined) return candidate;
    const items = (Array.isArray(value) ? value : [value]).map(envelope);
    if (items.length && items.every(item => item !== undefined)) {
      removed.push(...items);
      return '';
    }
    const copied = replies?.size ? replies.get(fingerprint(value)) : undefined;
    if (!copied) return candidate;
    removed.push(copied);
    return '';
  };
  const whole = withoutPayload(text);
  if (removed.length) return describe(removed);
  const remaining = whole
    .replace(
      /(^|\r?\n)(\x60{3,}|~{3,})(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n\2[ \t]*(?=\r?\n|$)/gi,
      (block: string, leading: string, _fence: string, content: string) =>
        withoutPayload(content) === content ? block : leading,
    )
    .split(/(\r?\n[ \t]*\r?\n)/)
    .map(withoutPayload)
    .join('')
    .replace(/^[ \t]*[{\[][^\r\n]*$/gm, withoutPayload)
    .replace(
      /\x60([{\[][^\x60\r\n]+)\x60/g,
      (inline: string, content: string) =>
        withoutPayload(content) === content ? inline : '',
    );
  return removed.length ? remaining.trim() || describe(removed) : text;
}
