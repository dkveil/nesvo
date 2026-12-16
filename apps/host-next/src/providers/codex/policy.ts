import type { SessionMode } from '@nesvo/contracts-next';
import { probe } from '../process-io.ts';
import type { Executable } from '../executable.ts';

export type CodexPolicy = {
  sandbox: 'read-only' | 'workspace-write' | 'danger-full-access';
  approvalPolicy: 'never' | 'untrusted';
  sandboxPolicy: Record<string, unknown> & { type: string };
  reviewer: boolean;
};

export const CODEX_BASE_MODES: SessionMode[] = ['read-only', 'supervised'];

export const codexPolicy = (mode: SessionMode, folder: string): CodexPolicy => {
  switch (mode) {
    case 'read-only':
      return {
        sandbox: 'read-only',
        approvalPolicy: 'never',
        sandboxPolicy: { type: 'readOnly', networkAccess: false },
        reviewer: false,
      };
    case 'supervised':
      return {
        sandbox: 'workspace-write',
        approvalPolicy: 'untrusted',
        sandboxPolicy: {
          type: 'workspaceWrite',
          writableRoots: [folder],
          networkAccess: false,
          excludeTmpdirEnvVar: true,
          excludeSlashTmp: true,
        },
        reviewer: true,
      };
    case 'full-access':
      return {
        sandbox: 'danger-full-access',
        approvalPolicy: 'never',
        sandboxPolicy: { type: 'dangerFullAccess' },
        reviewer: false,
      };
    default:
      throw new Error(
        'This Codex version does not offer the selected permission mode. Choose Read-only.',
      );
  }
};

export const threadPolicyParams = (policy: CodexPolicy) => ({
  approvalPolicy: policy.approvalPolicy,
  sandbox: policy.sandbox,
  ...(policy.reviewer ? { approvalsReviewer: 'user' } : {}),
});

export const turnPolicyParams = (policy: CodexPolicy) => ({
  approvalPolicy: policy.approvalPolicy,
  sandboxPolicy: policy.sandboxPolicy,
  ...(policy.reviewer ? { approvalsReviewer: 'user' } : {}),
});

export const appliedPolicy = (
  response: Record<string, unknown>,
  policy: CodexPolicy,
) => {
  const sandbox = response.sandbox;
  const type =
    typeof sandbox === 'object' && sandbox !== null && 'type' in sandbox
      ? sandbox.type
      : undefined;
  const network =
    typeof sandbox === 'object' &&
    sandbox !== null &&
    'networkAccess' in sandbox
      ? sandbox.networkAccess
      : undefined;
  return (
    response.approvalPolicy === policy.approvalPolicy &&
    type === policy.sandboxPolicy.type &&
    (policy.sandbox === 'danger-full-access' || network !== true) &&
    (response.approvalsReviewer === undefined ||
      response.approvalsReviewer === 'user')
  );
};

export const codexFullAccessSupported = async (
  executable: Executable,
  environment: NodeJS.ProcessEnv,
  cwd: string,
) => {
  try {
    const result = await probe(
      executable,
      ['exec', '--help'],
      environment,
      cwd,
    );
    return result.code === 0 && result.stdout.includes('danger-full-access');
  } catch {
    return false;
  }
};
