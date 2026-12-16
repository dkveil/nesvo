import {
  MAX_APPROVAL_DETAIL_LENGTH,
  type ApprovalDecision,
} from '@nesvo/contracts-next';
import { z } from 'zod';
import type { ApprovalRequest } from '../adapter.ts';
import { displayText } from '../display-text.ts';
import { toolSummary } from '../tool-summary.ts';

export const OPERATOR_DENIED = 'The operator denied this action.';
export const UNREADABLE_REQUEST =
  'Nesvo could not read this permission request, so it was denied.';
export const TOO_LARGE_REQUEST =
  'This request is too large to review in Nesvo, so it was denied.';
export const QUESTION_NOT_RECORDED =
  'This question could not be recorded. Use a closing question in your response if you still need an answer.';
export const PLAN_TOOL_WITHHELD =
  'Plan mode tools are not available in this permission mode.';
export const UNSUPPORTED_CONTROL = 'Nesvo Next does not support this request.';

export const ControlRequest = z
  .object({
    type: z.literal('control_request'),
    request_id: z.string().min(1).max(200),
    request: z.object({ subtype: z.string() }).loose(),
  })
  .loose();

export const ControlCancel = z
  .object({
    type: z.literal('control_cancel_request'),
    request_id: z.string().min(1).max(200),
  })
  .loose();

const CanUseTool = z
  .object({
    subtype: z.literal('can_use_tool'),
    tool_name: z.string().min(1).max(200),
    input: z.record(z.string(), z.unknown()),
    tool_use_id: z.string().max(200).optional(),
    decision_reason: z.string().max(4000).optional(),
    blocked_path: z.string().max(4096).optional(),
  })
  .loose();

export type ToolPermission = {
  toolName: string;
  input: Record<string, unknown>;
  approval: ApprovalRequest;
};

const FILE_TITLES: Record<string, string> = {
  Edit: 'Edit file',
  MultiEdit: 'Edit file',
  Write: 'Write file',
  NotebookEdit: 'Edit notebook',
};

const text = (value: unknown) => (typeof value === 'string' ? value : '');

const json = (input: Record<string, unknown>) => JSON.stringify(input, null, 2);

const onlyKeys = (input: Record<string, unknown>, keys: string[]) =>
  Object.keys(input).every(key => keys.includes(key));

const presentation = (toolName: string, input: Record<string, unknown>) => {
  if (toolName === 'Bash') {
    const command = text(input.command).trim();
    return {
      kind: 'command' as const,
      title: 'Run command',
      subject: command || toolName,
      body:
        command && onlyKeys(input, ['command', 'description'])
          ? command
          : json(input),
    };
  }
  const fileTitle = FILE_TITLES[toolName];
  if (fileTitle) {
    const path = text(input.file_path) || text(input.notebook_path);
    const body =
      toolName === 'Write' && onlyKeys(input, ['file_path', 'content'])
        ? `${path}\n\n${text(input.content)}`
        : toolName === 'Edit' &&
            onlyKeys(input, ['file_path', 'old_string', 'new_string'])
          ? `${path}\n\nReplace:\n${text(input.old_string)}\n\nWith:\n${text(input.new_string)}`
          : json(input);
    return {
      kind: 'file-change' as const,
      title: fileTitle,
      subject: path || toolName,
      body,
    };
  }
  const mcp = /^mcp__(.+?)__(.+)$/.exec(toolName);
  return {
    kind: 'tool' as const,
    title: mcp ? `Use MCP tool ${mcp[1]} / ${mcp[2]}` : `Use ${toolName}`,
    subject: toolSummary(input) || toolName,
    body: json(input),
  };
};

export type PermissionParse =
  | { status: 'ask'; permission: ToolPermission }
  | { status: 'deny'; message: string };

export const parseToolPermission = (
  requestId: string,
  raw: unknown,
): PermissionParse => {
  const parsed = CanUseTool.safeParse(raw);
  if (!parsed.success) return { status: 'deny', message: UNREADABLE_REQUEST };
  const request = parsed.data;
  if (request.tool_name === 'AskUserQuestion')
    return { status: 'deny', message: QUESTION_NOT_RECORDED };
  if (
    request.tool_name === 'EnterPlanMode' ||
    request.tool_name === 'ExitPlanMode'
  )
    return { status: 'deny', message: PLAN_TOOL_WITHHELD };
  const shown = presentation(request.tool_name, request.input);
  const detail = displayText(
    [request.blocked_path ? `Path: ${request.blocked_path}` : '', shown.body]
      .filter(Boolean)
      .join('\n\n'),
  );
  if (detail.length > MAX_APPROVAL_DETAIL_LENGTH)
    return { status: 'deny', message: TOO_LARGE_REQUEST };
  return {
    status: 'ask',
    permission: {
      toolName: request.tool_name,
      input: request.input,
      approval: {
        requestId,
        kind: shown.kind,
        title: displayText(shown.title).slice(0, 500) || 'Use tool',
        subject: displayText(shown.subject).slice(0, 8192),
        detail,
        reason: request.decision_reason
          ? displayText(request.decision_reason)
          : null,
      },
    },
  };
};

export const permissionAnswer = (
  requestId: string,
  decision: ApprovalDecision,
  input: Record<string, unknown>,
) => ({
  type: 'control_response',
  response: {
    subtype: 'success',
    request_id: requestId,
    response:
      decision === 'allow'
        ? {
            behavior: 'allow',
            updatedInput: input,
            decisionClassification: 'user_temporary',
          }
        : {
            behavior: 'deny',
            message: OPERATOR_DENIED,
            decisionClassification: 'user_reject',
          },
  },
});

export const permissionDenial = (requestId: string, message: string) => ({
  type: 'control_response',
  response: {
    subtype: 'success',
    request_id: requestId,
    response: {
      behavior: 'deny',
      message,
      decisionClassification: 'user_reject',
    },
  },
});

export const controlError = (requestId: string) => ({
  type: 'control_response',
  response: {
    subtype: 'error',
    request_id: requestId,
    error: UNSUPPORTED_CONTROL,
  },
});
