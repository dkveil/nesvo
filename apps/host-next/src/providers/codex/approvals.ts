import { isAbsolute, relative, resolve, sep } from 'node:path';
import {
  MAX_APPROVAL_DETAIL_LENGTH,
  type SessionMode,
} from '@nesvo/contracts-next';
import { z } from 'zod';
import type { ApprovalRequest } from '../adapter.ts';
import { displayText } from '../display-text.ts';
import type { RpcId, ServerRequest } from './rpc.ts';

export const COMMAND_APPROVAL = 'item/commandExecution/requestApproval';
export const FILE_APPROVAL = 'item/fileChange/requestApproval';

export const UNSUPPORTED_APPROVAL =
  'Codex requested unsupported permissions or an approval outside the active thread and turn.';
export const INCOMPLETE_APPROVAL =
  'Codex returned an approval without complete reviewable details within the supported size.';

const Params = z
  .object({
    threadId: z.string().optional(),
    turnId: z.string().optional(),
    itemId: z.string().optional(),
    command: z.unknown().optional(),
    cwd: z.unknown().optional(),
    reason: z.unknown().optional(),
    kind: z.unknown().optional(),
    environmentId: z.unknown().optional(),
    networkApprovalContext: z.unknown().optional(),
    grantRoot: z.unknown().optional(),
    additionalPermissions: z.unknown().optional(),
    proposedExecpolicyAmendment: z.unknown().optional(),
    proposedNetworkPolicyAmendments: z.unknown().optional(),
  })
  .loose();

const Change = z
  .object({
    path: z.string().trim().min(1),
    diff: z.string().trim().min(1),
    kind: z.object({}).loose(),
  })
  .loose();

export const approvalRequestId = (id: RpcId) => `codex-${typeof id}-${id}`;

export type ApprovalContext = {
  mode: SessionMode;
  folder: string;
  threadId: string | null;
  turnId: string | null;
  items: Map<string, Record<string, unknown>>;
};

export type ApprovalParse =
  | { status: 'ask'; approval: ApprovalRequest }
  | { status: 'decline'; failure: string };

const fileChanges = (item: Record<string, unknown> | undefined) => {
  if (item?.type !== 'fileChange' || !Array.isArray(item.changes)) return null;
  const changes = z.array(Change).min(1).safeParse(item.changes);
  return changes.success ? changes.data : null;
};

const isInside = (folder: string, directory: string) => {
  const path = relative(resolve(folder), resolve(directory));
  return path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path);
};

const asksForMorePermissions = (data: z.infer<typeof Params>) =>
  data.networkApprovalContext != null ||
  data.grantRoot != null ||
  data.additionalPermissions != null ||
  data.proposedExecpolicyAmendment != null ||
  data.proposedNetworkPolicyAmendments != null;

export const parseApproval = (
  request: ServerRequest,
  context: ApprovalContext,
): ApprovalParse => {
  const command = request.method === COMMAND_APPROVAL;
  const params = Params.safeParse(request.params);
  const data = params.success ? params.data : null;
  if (
    !data ||
    context.mode !== 'supervised' ||
    !context.threadId ||
    !context.turnId ||
    data.threadId !== context.threadId ||
    data.turnId !== context.turnId ||
    !data.itemId ||
    (command && data.environmentId != null && data.environmentId !== 'local') ||
    (command && data.kind != null && data.kind !== 'command') ||
    asksForMorePermissions(data)
  )
    return { status: 'decline', failure: UNSUPPORTED_APPROVAL };
  const changes = command ? null : fileChanges(context.items.get(data.itemId));
  const commandText =
    command && typeof data.command === 'string' ? data.command.trim() : '';
  const reason = typeof data.reason === 'string' ? data.reason : null;
  const directory = typeof data.cwd === 'string' ? data.cwd : context.folder;
  const detail = displayText(
    command
      ? `In ${directory}\n\n${commandText}`
      : (changes ?? [])
          .map(
            change =>
              `${JSON.stringify(change.kind)} ${change.path}\n${change.diff}`,
          )
          .join('\n'),
  );
  if (
    (command && !commandText) ||
    (!command && !changes) ||
    detail.length > MAX_APPROVAL_DETAIL_LENGTH ||
    directory.length > 4096 ||
    !isAbsolute(directory) ||
    (data.cwd != null && typeof data.cwd !== 'string')
  )
    return { status: 'decline', failure: INCOMPLETE_APPROVAL };
  if (!isInside(context.folder, directory))
    return { status: 'decline', failure: UNSUPPORTED_APPROVAL };
  return {
    status: 'ask',
    approval: {
      requestId: approvalRequestId(request.id),
      kind: command ? 'command' : 'file-change',
      title: command ? 'Run command' : 'Change files',
      subject: displayText(
        command
          ? commandText
          : (changes ?? []).map(change => change.path).join(', '),
      ).slice(0, 8192),
      detail,
      reason: reason ? displayText(reason).slice(0, 4000) : null,
    },
  };
};
