import type { McpServerList, Provider } from '@nesvo/contracts';

export type BrowserSupport =
  { status: 'supported' } | { status: 'unsupported'; reason: string };

export type SessionBrowserInput = {
  provider: Provider;
  capable: boolean;
  workflow: boolean;
  claudeBrowser?: BrowserSupport | null;
  codexBrowserServer?: boolean | null;
};

export type SessionBrowser = { enabled: boolean; reason: string };

const BROWSER_SERVER_PATTERN = /browser|chrome|devtools/i;

export const hasCodexBrowserServer = (list: McpServerList) =>
  list.servers.some(
    server =>
      server.scope === 'user' &&
      !server.problem &&
      BROWSER_SERVER_PATTERN.test(server.name),
  );

export const sessionBrowser = ({
  provider,
  capable,
  workflow,
  claudeBrowser,
  codexBrowserServer,
}: SessionBrowserInput): SessionBrowser => {
  if (workflow)
    return {
      enabled: false,
      reason: 'Workflow tasks use the browser only in steps that ask for it.',
    };
  if (!capable)
    return {
      enabled: false,
      reason: 'This computer cannot give sessions a browser yet.',
    };
  if (provider === 'Claude Code') {
    if (claudeBrowser?.status === 'supported')
      return { enabled: true, reason: '' };
    return {
      enabled: false,
      reason:
        claudeBrowser?.reason ?? 'Checking whether Claude Code can use Chrome…',
    };
  }
  if (codexBrowserServer) return { enabled: true, reason: '' };
  return {
    enabled: false,
    reason:
      codexBrowserServer === false
        ? 'Codex has no browser MCP server configured on this computer.'
        : 'Checking the Codex browser MCP server…',
  };
};
