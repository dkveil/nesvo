import type {
  AttachWorktree,
  McpRepositoryDefinition,
  McpServerList,
} from '@nesvo/contracts';
import { FIXTURE_COMMIT } from './fixture-id';
import { PROJECT_DIRECTORY } from './sessions';

export const REPOSITORY_FINGERPRINT = 'c'.repeat(64);

type Repository = NonNullable<McpServerList['repository']>;

const playwrightServer: McpRepositoryDefinition = {
  id: '0:project:server:playwright',
  name: 'playwright',
  detail: 'Project MCP server · stdio',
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
};

const docsServer: McpRepositoryDefinition = {
  id: '0:project:server:docs',
  name: 'docs',
  detail: 'Project MCP server · http',
  change: 'changed',
  launches: [
    {
      kind: 'http',
      fields: [
        { label: 'URL', value: 'https://docs.internal.example/mcp' },
        { label: 'Header', value: 'Authorization: Bearer ••••' },
      ],
    },
  ],
};

const formatHook: McpRepositoryDefinition = {
  id: '0:project:hook:PostToolUse',
  name: 'PostToolUse',
  detail: 'Project hooks',
  change: null,
  launches: [
    {
      kind: 'command hook',
      requiresRawReview: true,
      containsShellExpansion: true,
      fields: [
        { label: 'Matcher', value: 'Edit|Write' },
        { label: 'Command', value: 'bun run format "$FILE"' },
      ],
    },
  ],
};

const shipCommands: McpRepositoryDefinition = {
  id: '0:commands',
  name: '.claude/commands',
  detail: 'Project commands: /ship, /release-notes',
  change: 'added',
};

const instructions: McpRepositoryDefinition = {
  id: '0:instructions:CLAUDE.md',
  name: 'CLAUDE.md',
  detail: 'Project instructions · 4812 bytes',
  change: 'changed',
};

const baseRepository = (
  definitions: McpRepositoryDefinition[],
): Repository => ({
  name: 'atlas-web',
  status: 'needs-trust',
  fingerprint: REPOSITORY_FINGERPRINT,
  changed: true,
  definitions,
});

const repositoryList = (
  repository: Repository,
  issues: string[] = [],
): McpServerList => ({
  provider: 'Claude Code',
  servers: [],
  issues,
  repository,
});

export const repositoryNeedingTrust = (
  overrides: Partial<Repository> = {},
): McpServerList =>
  repositoryList({
    ...baseRepository([playwrightServer, docsServer, shipCommands]),
    ...overrides,
  });

export const repositoryFirstTrust = (): McpServerList =>
  repositoryList({
    ...baseRepository(
      [instructions, playwrightServer, docsServer, shipCommands].map(
        definition => ({ ...definition, change: null }),
      ),
    ),
    changed: false,
  });

const longArgument =
  '--root=/srv/atlas-web/packages/documentation/content --include=guides,reference,changelog --exclude=drafts --cache-dir=/tmp/atlas-docs-cache';

export const repositoryRiskFlags = (): McpServerList =>
  repositoryList({
    ...baseRepository([
      formatHook,
      {
        id: '0:project:hook:SessionStart',
        name: 'SessionStart',
        detail: 'Project hooks',
        change: 'added',
        launches: [
          {
            kind: 'command hook',
            containsShellExpansion: true,
            fields: [
              {
                label: 'Command',
                value: 'tools/refresh-index --token "$(cat .atlas-token)"',
              },
            ],
          },
        ],
      },
      {
        id: '0:project:server:documents',
        name: 'documents',
        detail: 'Project MCP server · stdio',
        change: 'changed',
        launches: [
          {
            kind: 'stdio',
            fields: [
              { label: 'Command', value: 'tools/documents-mcp' },
              { label: 'Argument', value: longArgument },
              { label: 'Environment variable', value: 'DOCUMENTS_TOKEN=••••' },
            ],
          },
        ],
      },
    ]),
  });

const rawFiles = [
  {
    path: '.mcp.json',
    text: JSON.stringify(
      {
        mcpServers: {
          playwright: { command: 'npx', args: ['@playwright/mcp@0.0.41'] },
          docs: {
            type: 'http',
            url: 'https://docs.internal.example/mcp',
            headers: { Authorization: 'Bearer ••••' },
          },
        },
      },
      null,
      2,
    ),
  },
  {
    path: '.claude/settings.json',
    text: JSON.stringify(
      {
        hooks: {
          PostToolUse: [
            {
              matcher: 'Edit|Write',
              hooks: [{ type: 'command', command: 'bun run format "$FILE"' }],
            },
          ],
        },
      },
      null,
      2,
    ),
  },
];

export const repositoryRawReview = (): McpServerList =>
  repositoryList({
    ...baseRepository([playwrightServer, docsServer, formatHook]),
    rawReview: { token: 'd'.repeat(64), files: rawFiles },
  });

const extraServers = [
  'linear',
  'sentry',
  'figma',
  'postgres',
  'storybook',
  'search',
].map((name, index): McpRepositoryDefinition => ({
  id: `0:project:server:${name}`,
  name,
  detail: `${index % 3 === 2 ? 'Local' : 'Project'} MCP server · ${index % 2 ? 'http' : 'stdio'}`,
  change: index % 3 === 0 ? 'added' : index % 3 === 1 ? 'changed' : null,
  launches: [
    index % 2
      ? {
          kind: 'http',
          fields: [
            { label: 'URL', value: `https://${name}.internal.example/mcp` },
          ],
        }
      : {
          kind: 'stdio',
          fields: [
            { label: 'Command', value: 'npx' },
            { label: 'Argument', value: `@atlas/${name}-mcp@2.4.${index}` },
          ],
        },
  ],
}));

export const repositoryLongList = (): McpServerList =>
  repositoryList({
    ...baseRepository([
      instructions,
      playwrightServer,
      docsServer,
      ...extraServers,
      formatHook,
      shipCommands,
      {
        id: '0:agents',
        name: '.claude/agents',
        detail: 'Project subagents: reviewer, migrator',
        change: 'added',
      },
      {
        id: '0:skills',
        name: '.claude/skills',
        detail: 'Project skills: release, triage',
        change: null,
      },
      {
        id: 'settings:project',
        name: '.claude/settings.json',
        detail: 'Project settings: env, permissions',
        change: 'changed',
        launches: [{ requiresRawReview: true, fields: [] }],
      },
      {
        id: 'inbox-rule:triage.md',
        name: 'Inbox rule triage.md',
        detail: 'Inbox rule · 912 bytes',
        change: 'added',
      },
    ]),
  });

export const repositoryManagedReview = (): McpServerList =>
  repositoryList(
    {
      ...baseRepository([
        { ...playwrightServer, approval: 'approved', change: null },
        { ...docsServer, approval: 'withheld' },
        { ...shipCommands, approval: 'advisory' },
      ]),
      identity: {
        status: 'remote',
        root: PROJECT_DIRECTORY,
        gitDirectory: `${PROJECT_DIRECTORY}/.git`,
        checkouts: [PROJECT_DIRECTORY],
        remote: 'github.com/atlas-labs/atlas-web',
      },
    },
    ['A repository MCP server definition is unsupported.'],
  );

export const repositoryUnavailable = (): McpServerList =>
  repositoryList(
    {
      ...baseRepository([]),
      status: 'unavailable',
      changed: false,
    },
    ['The file exceeds 256 KiB and cannot be reviewed: CLAUDE.md'],
  );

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
