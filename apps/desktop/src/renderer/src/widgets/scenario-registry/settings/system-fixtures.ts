import {
  aboutInfoSchema,
  claudeAutonomySchema,
  desktopUpdateStatusSchema,
  type AboutInfo,
  type ClaudeAutonomy,
  type DesktopUpdateStatus,
  type ToolPathDiagnostics,
} from '@nesvo/contracts';
import type { ScenarioContext } from '../scenario';
import { RELEASE_SESSION_ID, settingsIds } from './settings-fixtures';

export const aboutInfo = (overrides: Partial<AboutInfo> = {}): AboutInfo =>
  aboutInfoSchema.parse({
    version: '0.0.1-alpha.6',
    electron: '39.2.0',
    node: '22.21.1',
    chrome: '142.0.7444.59',
    platform: 'darwin',
    arch: 'arm64',
    osRelease: '25.1.0',
    packaged: true,
    dataDirectory: '/Users/dev/Library/Application Support/Nesvo',
    hostDirectory: '/Users/dev/Library/Application Support/Nesvo/host',
    logsDirectory: '/Users/dev/Library/Logs/Nesvo',
    ...overrides,
  });

export const updateStatus = (
  overrides: Partial<DesktopUpdateStatus> & {
    phase: DesktopUpdateStatus['phase'];
  },
): DesktopUpdateStatus =>
  desktopUpdateStatusSchema.parse({ automaticDownload: true, ...overrides });

export const claudePermissions = (
  context: ScenarioContext,
  fullAccessEnabled: boolean,
): ClaudeAutonomy => {
  const id = settingsIds(3);
  return claudeAutonomySchema.parse({
    fullAccessEnabled,
    rules: [
      {
        id: id(),
        sessionId: RELEASE_SESSION_ID,
        scope: 'project',
        directory: '/Users/dev/projects/atlas-api',
        tool: 'Bash',
        pattern: 'bun run test:*',
        createdAt: context.clock.daysAgo(2),
      },
      {
        id: id(),
        sessionId: RELEASE_SESSION_ID,
        scope: 'session',
        directory: '/Users/dev/projects/atlas-api',
        tool: 'Bash',
        pattern: 'git push origin release/*',
        createdAt: context.clock.hoursAgo(4),
      },
    ],
  });
};

export const toolPathDiagnostics = (
  context: ScenarioContext,
  overrides: Partial<ToolPathDiagnostics> = {},
): ToolPathDiagnostics => ({
  delimiter: ':',
  path: '/Users/dev/tools/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin',
  entries: [
    { directory: '/Users/dev/tools/bin', sources: ['setting'], exists: true },
    {
      directory: '/opt/homebrew/bin',
      sources: ['login-shell', 'fallback'],
      exists: true,
    },
    {
      directory: '/Users/dev/.local/share/mise/shims',
      sources: ['profile'],
      exists: false,
    },
    { directory: '/usr/local/bin', sources: ['inherited'], exists: true },
    { directory: '/usr/bin', sources: ['inherited'], exists: true },
  ],
  ignored: [],
  loginShell: {
    state: 'resolved',
    shell: '/bin/zsh',
    detail: null,
    durationMs: 184,
  },
  resolvedAt: context.clock.minutesAgo(1),
  ...overrides,
});
