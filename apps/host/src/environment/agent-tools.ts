import { createHash } from 'node:crypto';
import type {
  ConfigurationTarget,
  ConfigurationValue,
  EnvironmentChangeInput,
  TerminalEnvironmentProbeInput,
  TerminalEnvironmentSetting,
} from '@nesvo/contracts';
import {
  ConfigurationRefusal,
  type ConfigurationChanges,
  type ConfigurationPrincipal,
} from '../workflows/configuration-changes';
import type { ToolPath } from '../process/tool-path';
import type { TerminalEnvironmentSettings } from './settings';
import { captureLoginShell } from './capture';
import { terminalEnvironment } from './source';

const SETTLE_WAIT_MS = 3000;
const NEXT_TURN =
  'Effective for new sessions, workflow steps and automations now, and for your own commands from your next turn: each turn starts a new provider process, and the process running this turn keeps its environment.';

const terminalTarget = {
  area: 'settings',
  key: 'terminal-environment',
} as const satisfies ConfigurationTarget;
const pathTarget = {
  area: 'settings',
  key: 'tool-path',
} as const satisfies ConfigurationTarget;

const uuidFrom = (text: string) => {
  const hash = createHash('sha256').update(text).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

export type EnvironmentAgentPorts = {
  changes: () => ConfigurationChanges | null;
  settings: TerminalEnvironmentSettings;
  toolPath: ToolPath;
  allowed: (sessionId: string) => Promise<boolean>;
};

const summary = () => {
  const diagnostics = terminalEnvironment.diagnostics();
  return {
    source: diagnostics.source,
    shell: diagnostics.shell,
    shellOrigin: diagnostics.shellOrigin,
    loadShellProfile: diagnostics.loadShellProfile,
    fallback:
      diagnostics.source === 'fallback' || diagnostics.source === 'launchctl',
    refresh: diagnostics.refresh,
    path: diagnostics.path,
    variableNames: diagnostics.variableNames,
    removedNames: diagnostics.removedNames,
    tools: diagnostics.tools.map(({ name, path }) => ({ name, path })),
    sshAgent: diagnostics.sshAgent.state,
    note: 'Values are never shown. Use environment_probe to look for a tool or variable in the other shells on this computer.',
  };
};

export class EnvironmentAgentTools {
  constructor(private readonly ports: EnvironmentAgentPorts) {}

  async read() {
    await terminalEnvironment.ensureFresh();
    return summary();
  }

  probe(input: TerminalEnvironmentProbeInput) {
    return terminalEnvironment.probe(input);
  }

  async refresh(sessionId: string) {
    if (!(await this.ports.allowed(sessionId)))
      throw new ConfigurationRefusal(
        'unauthorized',
        'A workflow from a source that is not trusted cannot refresh the environment of this computer.',
      );
    await terminalEnvironment.refresh('owner');
    return { ...summary(), effective: NEXT_TURN };
  }

  private async valueFromShell(shell: string, name: string) {
    const outcome = await captureLoginShell({
      platform: process.platform,
      candidates: [{ shell, origin: 'setting' }],
      start: terminalEnvironment.pick([
        'HOME',
        'USER',
        'LOGNAME',
        'PATH',
        'SHELL',
        'TMPDIR',
        'LANG',
      ]),
      loadProfile: true,
      allowSlowRetry: false,
    });
    return outcome.capture?.parsed.variables[name];
  }

  private async shellDirectories() {
    const directories = new Set<string>();
    for (const shell of terminalEnvironment.knownShells().slice(0, 8)) {
      const outcome = await captureLoginShell({
        platform: process.platform,
        candidates: [{ shell, origin: 'setting' }],
        start: terminalEnvironment.pick([
          'HOME',
          'USER',
          'LOGNAME',
          'PATH',
          'SHELL',
          'TMPDIR',
          'LANG',
        ]),
        loadProfile: true,
        allowSlowRetry: false,
        readLaunchctlPath: async () => null,
      });
      const variables = outcome.capture?.parsed.variables ?? {};
      for (const directory of (variables.PATH ?? variables.Path ?? '').split(
        process.platform === 'win32' ? ';' : ':',
      ))
        if (directory) directories.add(directory);
    }
    return directories;
  }

  private requireKnownShell(shell: string) {
    if (!terminalEnvironment.knownShells().includes(shell))
      throw new ConfigurationRefusal(
        'invalid-request',
        `${shell} is not a shell detected or installed on this computer. A session can choose only such a shell; the owner can choose any shell in Settings.`,
      );
  }

  async change(sessionId: string, callId: string, input: EnvironmentChangeInput) {
    const changes = this.ports.changes();
    if (!changes)
      throw new ConfigurationRefusal('unavailable', 'Settings are not ready.');
    if (!(await this.ports.allowed(sessionId)))
      throw new ConfigurationRefusal(
        'unauthorized',
        'A workflow from a source that is not trusted cannot change the environment of this computer. Ask the owner.',
      );
    const principal: ConfigurationPrincipal = {
      source: { kind: 'assistant', sessionId },
      authorize: (verb, target) => {
        if (
          verb !== 'propose' ||
          target.area !== 'settings' ||
          !('key' in target) ||
          (target.key !== 'terminal-environment' && target.key !== 'tool-path')
        )
          throw new ConfigurationRefusal(
            'unauthorized',
            'Sessions can propose changes to the terminal environment only.',
          );
      },
    };
    const submissions: { target: string; id: string }[] = [];
    const current = this.ports.settings.read();
    const setting: TerminalEnvironmentSetting = structuredClone(current.setting);
    let changed = false;
    if (input.shell) this.requireKnownShell(input.shell);
    for (const value of Object.values(input.setVariables ?? {}))
      if ('fromShell' in value) this.requireKnownShell(value.fromShell);
    if (input.addPathDirectories?.length) {
      const known = await this.shellDirectories();
      const unknown = input.addPathDirectories.filter(
        directory => !known.has(directory),
      );
      if (unknown.length > 0)
        throw new ConfigurationRefusal(
          'invalid-request',
          `A session can add only directories that a shell on this computer already has on its PATH; environment_probe lists them. Not found: ${unknown.join(', ')}. The owner can add any directory in Settings.`,
        );
    }
    if (input.shell !== undefined) {
      setting.shell = input.shell ?? '';
      changed = true;
    }
    if (input.loadShellProfile !== undefined) {
      setting.loadShellProfile = input.loadShellProfile;
      changed = true;
    }
    for (const [name, value] of Object.entries(input.setVariables ?? {})) {
      const resolved =
        'value' in value
          ? value.value
          : await this.valueFromShell(value.fromShell, name);
      if (resolved === undefined)
        throw new ConfigurationRefusal(
          'invalid-request',
          `${name} is not set in ${'fromShell' in value ? value.fromShell : 'that shell'}.`,
        );
      setting.variables = [
        ...setting.variables.filter(
          variable => variable.name.toUpperCase() !== name.toUpperCase(),
        ),
        { name, value: { kind: 'set', value: resolved } },
      ];
      changed = true;
    }
    if (input.unsetVariables?.length) {
      setting.variables = setting.variables.filter(
        variable => !input.unsetVariables!.includes(variable.name),
      );
      changed = true;
    }
    if (input.removeVariables?.length) {
      setting.removeVariables = [
        ...new Set([...setting.removeVariables, ...input.removeVariables]),
      ];
      changed = true;
    }
    if (input.keepVariables?.length) {
      setting.removeVariables = setting.removeVariables.filter(
        pattern => !input.keepVariables!.includes(pattern),
      );
      changed = true;
    }
    if (input.tools?.length) {
      setting.tools = [...new Set([...setting.tools, ...input.tools])];
      changed = true;
    }
    if (changed) {
      const submission = await changes.submit(principal, 'propose', {
        actionId: uuidFrom(`${sessionId}:${callId}:terminal-environment`),
        target: terminalTarget,
        baseVersion: { type: 'revision', revision: current.revision },
        operation: 'update',
        draft: {
          kind: 'terminal-environment',
          value: setting,
        } satisfies ConfigurationValue,
      });
      submissions.push({ target: 'terminal-environment', id: submission.receipt.id });
    }
    if (input.addPathDirectories?.length || input.removePathDirectories?.length) {
      const directories = this.ports.toolPath.directories();
      const next = [
        ...input.addPathDirectories ?? [],
        ...directories.filter(
          directory =>
            !(input.removePathDirectories ?? []).includes(directory) &&
            !(input.addPathDirectories ?? []).includes(directory),
        ),
      ];
      const before = await changes.get(principalForRead(sessionId), pathTarget);
      const submission = await changes.submit(principal, 'propose', {
        actionId: uuidFrom(`${sessionId}:${callId}:tool-path`),
        target: pathTarget,
        baseVersion: before.version,
        operation: 'update',
        draft: { kind: 'tool-path', value: next },
      });
      submissions.push({ target: 'tool-path', id: submission.receipt.id });
    }
    if (submissions.length === 0)
      throw new ConfigurationRefusal('invalid-request', 'Name at least one change.');
    const deadline = Date.now() + SETTLE_WAIT_MS;
    let states = submissions.map(item => ({
      ...item,
      status: changes.status(principal, item.id).status,
    }));
    while (
      states.some(item => item.status === 'pending') &&
      Date.now() < deadline
    ) {
      await new Promise(resolve => setTimeout(resolve, 100));
      states = submissions.map(item => ({
        ...item,
        status: changes.status(principal, item.id).status,
      }));
    }
    const pending = states.some(item => item.status === 'pending');
    if (!pending) await terminalEnvironment.refresh('setting');
    return {
      changes: states,
      effective: pending
        ? 'Waiting for the owner: the autonomy level of this computer asks before configuration changes. The proposal is in the Inbox and in Settings › Change history. Nothing changes until it is accepted.'
        : NEXT_TURN,
      note: 'Variable values are stored on this computer only and are never shown again.',
    };
  }
}

const principalForRead = (sessionId: string): ConfigurationPrincipal => ({
  source: { kind: 'assistant', sessionId },
  authorize: (verb, target) => {
    if (verb !== 'read' || target.area !== 'settings')
      throw new ConfigurationRefusal('unauthorized', 'Read only.');
  },
});
