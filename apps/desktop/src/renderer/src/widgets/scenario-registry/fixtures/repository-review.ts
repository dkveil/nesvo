import type { AttachWorktree, McpServerList } from '@nesvo/contracts';
import { FIXTURE_COMMIT } from './fixture-id';
import { PROJECT_DIRECTORY } from './sessions';

export const REPOSITORY_FINGERPRINT = 'c'.repeat(64);

export const repositoryNeedingTrust = (
  overrides: Partial<NonNullable<McpServerList['repository']>> = {},
): McpServerList => ({
  provider: 'Claude Code',
  servers: [],
  issues: [],
  repository: {
    name: 'atlas-web',
    status: 'needs-trust',
    fingerprint: REPOSITORY_FINGERPRINT,
    changed: true,
    definitions: [
      {
        id: 'mcp:playwright',
        name: 'playwright',
        detail: 'npx @playwright/mcp@0.0.41',
        change: 'added',
        launches: [
          {
            kind: 'stdio',
            fields: [
              { label: 'Command', value: 'npx' },
              { label: 'Argument', value: '@playwright/mcp@0.0.41' },
            ],
          },
        ],
      },
      {
        id: 'mcp:docs',
        name: 'docs',
        detail: 'https://docs.internal.example/mcp',
        change: 'changed',
        launches: [
          {
            kind: 'http',
            fields: [
              { label: 'URL', value: 'https://docs.internal.example/mcp' },
            ],
          },
        ],
      },
      {
        id: 'hook:format',
        name: 'Format on save hook',
        detail: 'bun run format',
        change: null,
        launches: [
          {
            kind: 'hook',
            requiresRawReview: true,
            containsShellExpansion: true,
            fields: [
              { label: 'Matcher', value: 'Edit|Write' },
              { label: 'Command', value: 'bun run format "$FILE"' },
            ],
          },
        ],
      },
    ],
    ...overrides,
  },
});

export const repositoryRawReview = (): McpServerList =>
  repositoryNeedingTrust({
    rawReview: {
      token: 'd'.repeat(64),
      files: [
        {
          path: '.mcp.json',
          text: JSON.stringify(
            {
              mcpServers: {
                playwright: {
                  command: 'npx',
                  args: ['@playwright/mcp@0.0.41'],
                },
                docs: { url: 'https://docs.internal.example/mcp' },
              },
            },
            null,
            2,
          ),
        },
      ],
    },
  });

export const linkedCheckouts: (AttachWorktree & { dirty: boolean })[] = [
  {
    checkout: `${PROJECT_DIRECTORY}-worktrees/login-fixes`,
    branch: 'nesvo/login-fixes',
    base: FIXTURE_COMMIT,
    providerId: null,
    providerRevision: null,
    dirty: false,
  },
  {
    checkout: `${PROJECT_DIRECTORY}-worktrees/billing-retry`,
    branch: 'feature/billing-retry',
    base: FIXTURE_COMMIT,
    providerId: null,
    providerRevision: null,
    dirty: true,
  },
];
