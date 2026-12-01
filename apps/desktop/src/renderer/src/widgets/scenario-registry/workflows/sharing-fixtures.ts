import {
  sharedWorkflowLinkSchema,
  workflowImportOfferSchema,
  workflowImportResultSchema,
  workflowSharePreparedSchema,
  type SharedWorkflowLink,
  type WorkflowImportFile,
  type WorkflowImportOffer,
  type WorkflowImportResult,
  type WorkflowSharePrepared,
} from '@nesvo/contracts';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { FIXTURE_HASH, fixtureId } from '../fixtures/fixture-id';
import { PROJECT_ROOT } from './workflow-catalog';

const SHARE_ID = 'Rk3vQ9xZ2mT7pL4wN8bC1dF6hJ0sY5aE';
const ORIGIN = 'https://nesvo.dev';

const LINT_STEP =
  '---\ntype: command\nphase: pre-done\non_fail: fix\n---\n\nbun run lint\n';
const DEPLOY_STEP =
  '---\ntype: action\nphase: pre-push\neffect: external\n---\n\nvercel deploy --prebuilt --token "$VERCEL_TOKEN"\n';
const WORKFLOW_FILE =
  '---\ndescription: Lint, review and deploy a preview.\nsteps: [lint, owner-approval, deploy-preview]\n---\n';

export const importOffer = (clock: FixtureClock): WorkflowImportOffer =>
  workflowImportOfferSchema.parse({
    status: 'ready',
    importId: fixtureId(8970, 1),
    shareId: SHARE_ID,
    origin: ORIGIN,
    expiresAt: clock.minutesAhead(5 * 24 * 60),
    bundle: {
      version: 1,
      name: 'preview-release',
      description: 'Lint, an owner approval, then a preview deploy.',
      workflow: { fileName: 'preview-release.md', content: WORKFLOW_FILE },
      steps: [
        { fileName: 'lint.md', content: LINT_STEP },
        { fileName: 'deploy-preview.md', content: DEPLOY_STEP },
      ],
      createdWith: { app: 'nesvo', version: '0.0.1' },
    },
  });

export const refusedOffer = (message: string): WorkflowImportOffer =>
  workflowImportOfferSchema.parse({ status: 'refused', message });

const file = (
  kind: 'step' | 'workflow',
  name: string,
  state: WorkflowImportFile['state'],
): WorkflowImportFile => ({
  kind,
  name,
  state,
  currentHash: state === 'new' ? null : FIXTURE_HASH,
  currentContent: state === 'different' ? 'bun run lint --fix\n' : null,
  path: `${PROJECT_ROOT}/${kind}s/${name}.md`,
});

type ResultInput = {
  status?: WorkflowImportResult['status'];
  states?: Partial<Record<string, WorkflowImportFile['state']>>;
  issues?: WorkflowImportResult['issues'];
  secrets?: boolean;
  suggestedName?: string | null;
};

export const importResult = ({
  status = 'ready',
  states = {},
  issues = [],
  secrets = false,
  suggestedName = null,
}: ResultInput = {}): WorkflowImportResult =>
  workflowImportResultSchema.parse({
    status,
    scope: 'project',
    root: PROJECT_ROOT,
    directory: PROJECT_ROOT.replace(/\/\.agents$/, ''),
    workflowName: 'preview-release',
    suggestedName,
    files: [
      file('step', 'lint', states.lint ?? 'same'),
      file('step', 'deploy-preview', states['deploy-preview'] ?? 'new'),
      file('workflow', 'preview-release', states['preview-release'] ?? 'new'),
    ],
    issues,
    findings: secrets
      ? [
          {
            fileName: 'deploy-preview.md',
            line: 6,
            label: 'Credential assignment',
            excerpt: 'vercel deploy --prebuilt --token "$VERCEL_TOKEN"',
          },
        ]
      : [],
    findingCount: secrets ? 1 : 0,
  });

type PreparedInput = {
  secrets?: boolean;
  sizeIssue?: string | null;
};

export const sharePrepared = ({
  secrets = false,
  sizeIssue = null,
}: PreparedInput = {}): WorkflowSharePrepared =>
  workflowSharePreparedSchema.parse({
    draftId: fixtureId(8971, 1),
    origin: ORIGIN,
    bytes: 3_482,
    draft: {
      name: 'standard',
      description: 'Plan review, checks, code review and owner approval.',
      scope: 'project',
      workflow: { fileName: 'standard.md', content: WORKFLOW_FILE },
      steps: [
        {
          fileName: 'lint.md',
          content: LINT_STEP,
          type: 'command',
          scope: 'project',
        },
        {
          fileName: 'deploy-preview.md',
          content: DEPLOY_STEP,
          type: 'action',
          scope: 'global',
        },
      ],
      findings: secrets
        ? [
            {
              fileName: 'deploy-preview.md',
              line: 6,
              label: 'Access token',
              excerpt: 'vercel deploy --token vcp_8f3k••••••••••••',
            },
            {
              fileName: 'standard.md',
              line: 12,
              label: 'Credentials in a URL',
              excerpt: 'https://deploy:••••••@hooks.example.com/preview',
            },
          ]
        : [],
      findingCount: secrets ? 3 : 0,
    },
    sizeIssue,
  });

export const sharedLink = (clock: FixtureClock): SharedWorkflowLink =>
  sharedWorkflowLinkSchema.parse({
    id: SHARE_ID,
    name: 'standard',
    url: `${ORIGIN}/w/${SHARE_ID}`,
    origin: ORIGIN,
    createdAt: clock.minutesAgo(0),
    expiresAt: clock.minutesAhead(7 * 24 * 60),
  });
