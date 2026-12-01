import { mcpConnectionListSchema } from '@nesvo/contracts';
import { settingsHash } from './settings-fixtures';

const mcpServers = [
  {
    key: 'user:github',
    name: 'github',
    scope: 'user',
    transport: 'http',
    summary: 'https://api.githubcopilot.com/mcp/',
    fingerprint: settingsHash('d'),
    problem: null,
    status: 'connected',
    actions: ['logout'],
  },
  {
    key: 'user:linear',
    name: 'linear',
    scope: 'user',
    transport: 'sse',
    summary: 'https://mcp.linear.app/sse',
    fingerprint: null,
    problem: null,
    status: 'needs-authorization',
    actions: ['authorize'],
  },
  {
    key: 'project:postgres',
    name: 'postgres',
    scope: 'project',
    transport: 'stdio',
    summary: 'npx @modelcontextprotocol/server-postgres',
    fingerprint: null,
    problem: 'Exited with code 1: connection refused on port 5432.',
    status: 'failed',
    actions: ['reconnect'],
  },
];

export const connectionList = (notice?: string) =>
  mcpConnectionListSchema.parse({
    provider: 'Claude Code',
    servers: mcpServers,
    ...(notice ? { notice } : {}),
  });

export const UNAVAILABLE_NOTICE =
  'Claude Code could not report MCP status. claude mcp list timed out after 20 s.';
