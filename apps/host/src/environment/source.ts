import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  statSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import type {
  StepShell,
  TerminalEnvironmentProbe,
  TerminalEnvironmentProbeInput,
  EnvironmentAttempt,
  EnvironmentRefreshTrigger,
  EnvironmentSource,
  ShellKind,
  ShellOrigin,
  TerminalEnvironmentDiagnostics,
} from '@nesvo/contracts';
import { DEFAULT_VISIBLE_TOOLS } from '@nesvo/contracts';
import {
  accountHome,
  captureLoginShell,
  CAPTURE_NEUTRALIZERS,
  listShellCandidates,
  stopCaptures,
  type CaptureOutcome,
  type CaptureRequest,
  type ShellCandidate,
} from './capture';
import {
  assign,
  childEnvironment,
  composeEnvironment,
  definedEnvironment,
  pathKeyOf,
  type ChildOptions,
  type Environment,
  type PathEntry,
} from './compose';
import { findExecutable } from './executables';
import { shellKindOf } from './shell-syntax';
import {
  captureWindowsShell,
  commandlineProgram,
  composeRegistryEnvironment,
  detectWindowsShell,
  findGitBash,
  MACHINE_ENVIRONMENT_KEY,
  readRegistryEnvironment,
  SSH_AGENT_PIPE,
  sshAgentPipeAnswers,
  USER_ENVIRONMENT_KEY,
  type RegistryLocations,
} from './windows';
import { fallbackDirectories, profileFilesFor } from './known-locations';

export const HANDOVER_VARIABLE = 'NESVO_ENVIRONMENT_HANDOVER';
const FRESHNESS_CHECK_MS = 1000;
export const SLOW_CAPTURE_WARNING_MS = 2000;
export const DIRECTORY_MARKERS = [
  '.envrc',
  '.tool-versions',
  '.nvmrc',
  '.node-version',
  'mise.toml',
  '.mise.toml',
] as const;
const MAX_FOLDER_ENVIRONMENTS = 64;
const FAILED_REFRESH_RETRY_MS = 60_000;
const MAX_HASHED_FILE_BYTES = 1024 * 1024;
const CAPTURED_SOURCES = new Set<EnvironmentSource>([
  'login-shell',
  'registry',
  'powershell-profile',
]);
const FOLDER_CHECK_MS = 60_000;
const CREDENTIAL_CHECK_MS = 10_000;

export type EnvironmentConfiguration = {
  shell: () => ShellCandidate | null;
  loadProfile: () => boolean;
  pathDirectories: () => { setting: readonly string[]; profile: readonly string[] };
  additions: () => Readonly<Environment>;
  removals: () => readonly string[];
  stepShell: () => StepShell;
  folders: () => readonly string[];
  tools: () => readonly { name: string; origin: 'setting' | 'worktree-provider' | 'recipe' }[];
};

export type Launch = TerminalEnvironmentDiagnostics['launch'];

export type Handover = {
  source: EnvironmentSource;
  shell: string | null;
  shellKind: ShellKind | null;
  shellOrigin: ShellOrigin;
  loadProfile: boolean;
  durationMs: number | null;
  capturedAt: string;
  attempts: EnvironmentAttempt[];
  inheritedNames: string[];
  inheritedValues?: Environment;
  inheritedPath: string;
  fallbackPath: string | null;
  launch: Launch;
  openFiles: number | null;
  umask: string | null;
};

type Captured = {
  source: EnvironmentSource;
  variables: Environment | null;
  fallbackPath: string | null;
  shell: string | null;
  shellKind: ShellKind | null;
  shellOrigin: ShellOrigin;
  loadProfile: boolean;
  durationMs: number | null;
  capturedAt: string;
  attempts: EnvironmentAttempt[];
  capturedBy: 'desktop' | 'host';
  openFiles: number | null;
  umask: string | null;
  startedAgent?: boolean;
};

type FolderEnvironment = {
  stamps: string;
  basis: string;
  variables: Environment;
  composed: ReturnType<typeof composeEnvironment> | null;
};

type FileStamp = { path: string; exists: boolean; stamp: string; hash: string };

const emptyConfiguration: EnvironmentConfiguration = {
  shell: () => null,
  loadProfile: () => true,
  pathDirectories: () => ({ setting: [], profile: [] }),
  additions: () => ({}),
  removals: () => [],
  stepShell: () => 'cmd',
  folders: () => [],
  tools: () => [],
};

const regularFileHash = (path: string) => {
  const descriptor = openSync(
    path,
    constants.O_RDONLY | (constants.O_NONBLOCK ?? 0),
  );
  try {
    const stat = fstatSync(descriptor);
    if (!stat.isFile()) return `not-a-file:${stat.mode}`;
    const buffer = Buffer.alloc(Math.min(stat.size, MAX_HASHED_FILE_BYTES));
    const length = readSync(descriptor, buffer, 0, buffer.length, 0);
    return createHash('sha256').update(buffer.subarray(0, length)).digest('hex');
  } finally {
    closeSync(descriptor);
  }
};

const stampOf = (path: string): FileStamp => {
  try {
    const stat = statSync(path);
    const stamp = `${stat.mtimeMs}:${stat.size}`;
    return { path, exists: true, stamp, hash: regularFileHash(path) };
  } catch {
    return { path, exists: false, stamp: 'missing', hash: 'missing' };
  }
};

export const encodeHandover = (handover: Handover) =>
  Buffer.from(JSON.stringify(handover)).toString('base64');

const decodeHandover = (value: string | undefined): Handover | null => {
  if (!value) return null;
  try {
    return JSON.parse(Buffer.from(value, 'base64').toString('utf8')) as Handover;
  } catch {
    return null;
  }
};

export type CaptureOptions = Pick<
  CaptureRequest,
  'run' | 'readLaunchctlPath' | 'systemUptime'
>;

export class TerminalEnvironment {
  private platform: NodeJS.Platform = process.platform;
  private launched: Environment | null = null;

  private get inherited(): Environment {
    return this.launched ?? definedEnvironment(process.env);
  }

  private set inherited(value: Environment) {
    this.launched = value;
  }
  private configuration = emptyConfiguration;
  private captured: Captured | null = null;
  private composed: ReturnType<typeof composeEnvironment> | null = null;
  private files: FileStamp[] = [];
  private checkedAt = 0;
  private inFlight: Promise<void> | null = null;
  private followUp: Promise<void> | null = null;
  private retryAfter = 0;
  private launch: Launch = { state: 'not-applicable', location: null };
  private refreshState: TerminalEnvironmentDiagnostics['refresh'] = {
    state: 'idle',
    trigger: 'start',
    failure: null,
    attemptedAt: null,
  };
  private previousMultishell: string | undefined;
  private captureOptions: CaptureOptions = {};
  private folders = new Map<string, FolderEnvironment>();
  private folderLoads = new Map<
    string,
    { basis: string; stamps: string; load: Promise<void> }
  >();
  private folderChecks = new Map<string, { at: number; state: 'readable' | 'denied' | 'missing' }>();
  private credentialState: TerminalEnvironmentDiagnostics['credentials'] = {
    gh: 'unknown',
    git: 'unknown',
    checkedAt: null,
  };
  private credentialCheck: Promise<void> | null = null;
  private sshPipe = false;
  private gitBashAdded = false;
  private listeners = new Set<(trigger: EnvironmentRefreshTrigger) => void>();

  reset(
    environment: NodeJS.ProcessEnv = process.env,
    platform: NodeJS.Platform = process.platform,
    options: CaptureOptions = {},
  ) {
    const handover = decodeHandover(environment[HANDOVER_VARIABLE]);
    const values = definedEnvironment(environment);
    delete values[HANDOVER_VARIABLE];
    this.platform = platform;
    this.captureOptions = options;
    this.configuration = emptyConfiguration;
    this.composed = null;
    this.files = [];
    this.checkedAt = 0;
    this.inFlight = null;
    this.followUp = null;
    this.retryAfter = 0;
    if (handover) {
      const original = handover.inheritedValues ?? {};
      this.inherited = Object.fromEntries(
        handover.inheritedNames.flatMap(name => {
          const value = Object.hasOwn(original, name)
            ? original[name]
            : values[name];
          return value === undefined ? [] : [[name, value]];
        }),
      );
      this.inherited[pathKeyOf(this.inherited)] = handover.inheritedPath;
      this.launch = handover.launch;
      this.captured = {
        source: handover.source,
        variables: CAPTURED_SOURCES.has(handover.source) ? values : null,
        fallbackPath: handover.fallbackPath,
        shell: handover.shell,
        shellKind: handover.shellKind,
        shellOrigin: handover.shellOrigin,
        loadProfile: handover.loadProfile,
        durationMs: handover.durationMs,
        capturedAt: handover.capturedAt,
        attempts: handover.attempts,
        capturedBy: 'desktop',
        openFiles: handover.openFiles,
        umask: handover.umask,
      };
    } else {
      this.inherited = values;
      this.launch = { state: 'not-applicable', location: null };
      this.captured = null;
    }
    this.stampFiles();
    return this;
  }

  configure(configuration: Partial<EnvironmentConfiguration>) {
    this.configuration = { ...emptyConfiguration, ...configuration };
    this.composed = null;
  }

  onRefresh(listener: (trigger: EnvironmentRefreshTrigger) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private home() {
    if (this.platform === 'win32')
      return this.inherited.USERPROFILE || accountHome();
    return this.inherited.HOME || accountHome();
  }

  private captureDisabled() {
    return this.inherited.NESVO_LOGIN_SHELL?.trim() === 'off';
  }

  private requestedShell(): ShellCandidate | null {
    const override = this.inherited.NESVO_LOGIN_SHELL?.trim();
    if (override && override !== 'off')
      return { shell: override, origin: 'setting' };
    return this.configuration.shell();
  }

  async initialize() {
    const wanted = this.requestedShell();
    const reuse =
      this.captured?.capturedBy === 'desktop' &&
      (!wanted || wanted.shell === this.captured.shell) &&
      this.captured.loadProfile === this.configuration.loadProfile();
    if (reuse) {
      this.composed = null;
      this.stampFiles();
      return;
    }
    await this.refresh('start');
  }

  whenReady(): Promise<void> {
    return this.followUp ?? this.inFlight ?? Promise.resolve();
  }

  close() {
    stopCaptures();
  }

  refresh(trigger: EnvironmentRefreshTrigger): Promise<void> {
    if (this.inFlight) {
      if (trigger === 'start' || trigger === 'profile-change')
        return this.inFlight;
      this.followUp ??= this.inFlight.then(() => {
        this.followUp = null;
        return this.inFlight ?? this.refresh(trigger);
      });
      return this.followUp;
    }
    this.refreshState = {
      state: 'refreshing',
      trigger,
      failure: this.refreshState.failure,
      attemptedAt: new Date().toISOString(),
    };
    this.inFlight = this.capture(trigger === 'start')
      .then(next => {
        const previous = this.captured?.source;
        const failed =
          trigger !== 'start' &&
          ((previous === 'login-shell' && next.source !== 'login-shell') ||
            (!!previous &&
              CAPTURED_SOURCES.has(previous) &&
              next.source === 'fallback'));
        if (failed) {
          this.retryAfter = Date.now() + FAILED_REFRESH_RETRY_MS;
          this.refreshState = {
            state: 'failed',
            trigger,
            failure:
              next.attempts.at(-1)?.detail ??
              'The shell could not be read. The last environment stays in use.',
            attemptedAt: new Date().toISOString(),
          };
          this.captured = { ...this.captured!, attempts: next.attempts };
          return;
        }
        this.previousMultishell = this.captured?.variables?.FNM_MULTISHELL_PATH;
        this.captured = next;
        this.composed = null;
        this.retryAfter = 0;
        this.stampFiles();
        this.refreshState = {
          state: 'idle',
          trigger,
          failure: null,
          attemptedAt: new Date().toISOString(),
        };
      })
      .finally(() => {
        this.checkedAt = Date.now();
        this.inFlight = null;
        for (const listener of this.listeners) listener(trigger);
      });
    return this.inFlight;
  }

  private async capture(atStart: boolean): Promise<Captured> {
    const capturedAt = new Date().toISOString();
    const loadProfile = this.configuration.loadProfile();
    const base = {
      capturedAt,
      capturedBy: 'host' as const,
      loadProfile,
      openFiles: null,
      umask: null,
    };
    if (this.platform === 'win32' && !this.captureDisabled())
      return this.captureWindows(base);
    if (this.platform === 'win32' || this.captureDisabled())
      return {
        ...base,
        source: 'terminal',
        variables: null,
        fallbackPath: null,
        shell: null,
        shellKind: null,
        shellOrigin: 'system-default',
        durationMs: null,
        attempts: [],
      };
    const outcome: CaptureOutcome = await captureLoginShell({
      platform: this.platform,
      candidates: this.inherited.NESVO_LOGIN_SHELL?.trim()
        ? [{ shell: this.inherited.NESVO_LOGIN_SHELL.trim(), origin: 'setting' }]
        : listShellCandidates({
            platform: this.platform,
            configured: this.requestedShell(),
            environment: this.inherited,
          }),
      start: this.inherited,
      loadProfile,
      allowSlowRetry: atStart,
      ...this.captureOptions,
    });
    if (outcome.capture)
      return {
        ...base,
        source: 'login-shell',
        variables: outcome.capture.parsed.variables,
        fallbackPath: null,
        shell: outcome.capture.shell,
        shellKind: outcome.capture.kind,
        shellOrigin: outcome.capture.origin,
        durationMs: outcome.capture.durationMs,
        attempts: outcome.attempts,
        openFiles: outcome.capture.parsed.openFiles,
        umask: outcome.capture.parsed.umask,
        startedAgent: outcome.capture.startedAgent ?? false,
      };
    return {
      ...base,
      source: outcome.launchctlPath ? 'launchd' : 'fallback',
      variables: null,
      fallbackPath: outcome.launchctlPath,
      shell: null,
      shellKind: null,
      shellOrigin: this.requestedShell()?.origin ?? 'shell-variable',
      durationMs: null,
      attempts: outcome.attempts,
    };
  }

  private registryLocations(): RegistryLocations {
    const override = this.inherited.NESVO_TEST_ENVIRONMENT_REGISTRY;
    if (override && this.inherited.NESVO_TEST_MODE === '1') {
      const [machine, user] = override.split('|');
      if (machine && user) return { machine, user };
    }
    return { machine: MACHINE_ENVIRONMENT_KEY, user: USER_ENVIRONMENT_KEY };
  }

  private async captureWindows(base: {
    capturedAt: string;
    capturedBy: 'host';
    loadProfile: boolean;
    openFiles: null;
    umask: null;
  }): Promise<Captured> {
    const attempts: EnvironmentAttempt[] = [];
    const started = performance.now();
    const registry = await readRegistryEnvironment(
      this.inherited,
      this.registryLocations(),
      this.captureOptions.run,
    );
    attempts.push({
      step: 'registry',
      program: 'powershell.exe',
      state: registry.entries
        ? 'resolved'
        : registry.result.state === 'timed-out'
          ? 'timed-out'
          : 'failed',
      durationMs: Math.round(performance.now() - started),
      detail: registry.entries ? null : 'The registry could not be read.',
    });
    this.sshPipe = await sshAgentPipeAnswers(
      this.inherited.NESVO_TEST_MODE === '1' &&
        this.inherited.NESVO_TEST_SSH_AGENT_PIPE
        ? this.inherited.NESVO_TEST_SSH_AGENT_PIPE
        : SSH_AGENT_PIPE,
    );
    if (!registry.entries)
      return {
        ...base,
        source: 'fallback',
        variables: null,
        fallbackPath: null,
        shell: null,
        shellKind: null,
        shellOrigin: 'registry',
        durationMs: null,
        attempts,
      };
    const registryEnvironment = composeRegistryEnvironment(
      registry.entries.machine,
      registry.entries.user,
      this.inherited,
    );
    const layered: Environment = { ...this.inherited };
    const inheritedPath = Object.entries(this.inherited)
      .filter(([name]) => name.toUpperCase() === 'PATH')
      .map(([, value]) => value)
      .join(';');
    assign(layered, registryEnvironment, 'win32');
    assign(
      layered,
      {
        Path: [registryEnvironment.Path ?? '', inheritedPath]
          .filter(Boolean)
          .join(';'),
      },
      'win32',
    );
    const loadProfile = base.loadProfile;
    const detected = detectWindowsShell(this.requestedShell(), layered);
    const result = (
      source: EnvironmentSource,
      variables: Environment,
      shell: string | null,
      shellKind: ShellKind | null,
      shellOrigin: ShellOrigin,
      durationMs: number | null,
    ): Captured => ({
      ...base,
      source,
      variables,
      fallbackPath: null,
      shell,
      shellKind,
      shellOrigin,
      durationMs,
      attempts,
    });
    if (detected) {
      const captured = await captureWindowsShell(
        detected,
        layered,
        loadProfile,
        this.captureOptions.run,
      );
      attempts.push({
        step: 'login-shell',
        program: detected.shell,
        state: captured.state,
        durationMs: captured.durationMs,
        detail: captured.detail,
      });
      if (captured.capture) {
        const merged = { ...layered };
        const shellPath = Object.entries(captured.capture.parsed.variables)
          .filter(([name]) => name.toUpperCase() === 'PATH')
          .map(([, value]) => value)
          .join(';');
        assign(merged, captured.capture.parsed.variables, 'win32');
        assign(
          merged,
          { Path: [shellPath, layered.Path].filter(Boolean).join(';') },
          'win32',
        );
        return result(
          'login-shell',
          merged,
          detected.shell,
          captured.capture.kind,
          detected.origin,
          captured.durationMs,
        );
      }
    }
    if (
      loadProfile &&
      !findExecutable('node', layered.Path ?? '', 'win32', layered.PATHEXT)
    ) {
      const powershell = commandlineProgram('powershell.exe', layered);
      if (powershell) {
        const captured = await captureWindowsShell(
          { shell: powershell, origin: 'registry' },
          layered,
          loadProfile,
          this.captureOptions.run,
        );
        attempts.push({
          step: 'powershell-profile',
          program: powershell,
          state: captured.state,
          durationMs: captured.durationMs,
          detail: captured.detail,
        });
        if (captured.capture) {
          const merged = { ...layered };
          assign(merged, captured.capture.parsed.variables, 'win32');
          return result(
            'powershell-profile',
            merged,
            powershell,
            'powershell',
            'registry',
            captured.durationMs,
          );
        }
      }
    }
    return result(
      'registry',
      layered,
      null,
      null,
      'registry',
      Math.round(performance.now() - started),
    );
  }

  private stampFiles() {
    const kind = this.captured?.shellKind ?? null;
    const zdotdir = this.captured?.variables?.ZDOTDIR;
    const paths = new Set(profileFilesFor(kind, this.home(), this.inherited));
    if (zdotdir && zdotdir !== this.inherited.ZDOTDIR)
      for (const path of profileFilesFor(kind, this.home(), { ZDOTDIR: zdotdir }))
        paths.add(path);
    this.files = [...paths].map(stampOf);
    this.checkedAt = Date.now();
  }

  async ensureFresh() {
    if (this.inFlight) return this.inFlight;
    if (this.captureDisabled()) return;
    if (Date.now() < this.retryAfter) return;
    if (Date.now() - this.checkedAt < FRESHNESS_CHECK_MS) return;
    this.checkedAt = Date.now();
    const changed = this.files.some(file => {
      try {
        const stat = statSync(file.path);
        if (`${stat.mtimeMs}:${stat.size}` === file.stamp) return false;
      } catch {
        if (!file.exists) return false;
      }
      return stampOf(file.path).hash !== file.hash;
    });
    if (changed) await this.refresh('profile-change');
  }

  invalidate() {
    this.composed = null;
    for (const folder of this.folders.values()) folder.composed = null;
  }

  private folderMarkers(folder: string) {
    const found: string[] = [];
    let current = folder;
    for (let depth = 0; depth < 32; depth++) {
      for (const name of DIRECTORY_MARKERS) {
        const path = join(current, name);
        try {
          const stat = statSync(path);
          found.push(`${path}:${stat.mtimeMs}:${stat.size}`);
        } catch {
          continue;
        }
      }
      const parent = dirname(current);
      if (parent === current || current === this.home()) break;
      current = parent;
    }
    return found;
  }

  async prepareFolder(folder: string | undefined) {
    if (
      !folder ||
      this.platform === 'win32' ||
      this.captureDisabled() ||
      this.captured?.source !== 'login-shell' ||
      !this.captured.shell
    )
      return;
    await this.ensureFresh();
    const markers = this.folderMarkers(folder);
    if (markers.length === 0) {
      this.folders.delete(folder);
      return;
    }
    const stamps = createHash('sha256')
      .update(
        markers
          .map(marker => {
            const path = marker.slice(0, marker.indexOf(':', 2));
            try {
              return marker + regularFileHash(path);
            } catch {
              return marker;
            }
          })
          .join('\n'),
      )
      .digest('hex');
    const basis = this.captured.capturedAt;
    const cached = this.folders.get(folder);
    if (cached?.stamps === stamps && cached.basis === basis) return;
    const pending = this.folderLoads.get(folder);
    if (pending?.basis === basis && pending.stamps === stamps)
      return pending.load;
    const load: Promise<void> = captureLoginShell({
      platform: this.platform,
      candidates: [
        {
          shell: this.captured.shell,
          origin: this.captured.shellOrigin,
        },
      ],
      start: this.inherited,
      loadProfile: this.captured.loadProfile,
      folder,
      allowSlowRetry: false,
      ...this.captureOptions,
      readLaunchctlPath: async () => null,
    })
      .then(outcome => {
        if (!outcome.capture) return;
        if (this.folders.size >= MAX_FOLDER_ENVIRONMENTS)
          this.folders.delete(this.folders.keys().next().value!);
        this.folders.set(folder, {
          stamps,
          basis,
          variables: outcome.capture.parsed.variables,
          composed: null,
        });
      })
      .finally(() => {
        if (this.folderLoads.get(folder)?.load === load)
          this.folderLoads.delete(folder);
      });
    this.folderLoads.set(folder, { basis, stamps, load });
    await load;
    if (this.captured?.capturedAt !== basis) await this.prepareFolder(folder);
  }

  private composeFolder(folder: string | undefined) {
    const cached = folder ? this.folders.get(folder) : undefined;
    if (!cached || cached.basis !== this.captured?.capturedAt)
      return this.compose();
    cached.composed ??= this.composeWith(cached.variables);
    return cached.composed;
  }

  limits() {
    return {
      openFiles: this.captured?.openFiles ?? null,
      umask: this.captured?.umask ?? null,
    };
  }

  launchWithLimits(command: string, args: readonly string[]) {
    const { openFiles, umask } = this.limits();
    if (this.platform === 'win32' || (openFiles === null && umask === null))
      return { command, args: [...args] };
    const current = process.umask();
    const wantedMask = umask === null ? null : parseInt(umask, 8);
    if (
      (openFiles === null || openFiles <= this.processOpenFiles()) &&
      (wantedMask === null || wantedMask === current)
    )
      return { command, args: [...args] };
    const script = [
      openFiles === null ? null : `ulimit -S -n ${openFiles} 2>/dev/null`,
      wantedMask === null ? null : `umask ${umask}`,
      'exec "$0" "$@"',
    ]
      .filter(Boolean)
      .join('; ');
    return { command: '/bin/sh', args: ['-c', script, command, ...args] };
  }

  private openFilesBaseline: number | null = null;

  private processOpenFiles() {
    if (this.openFilesBaseline !== null) return this.openFilesBaseline;
    try {
      const output = execFileSync('/bin/sh', ['-c', 'ulimit -S -n'], {
        encoding: 'utf8',
        timeout: 2000,
        env: { PATH: '/usr/bin:/bin' },
      }).trim();
      this.openFilesBaseline = /^\d+$/.test(output)
        ? Number(output)
        : Number.MAX_SAFE_INTEGER;
    } catch {
      this.openFilesBaseline = Number.MAX_SAFE_INTEGER;
    }
    return this.openFilesBaseline;
  }

  private gitBash(
    environment: Readonly<Environment>,
  ): TerminalEnvironmentDiagnostics['gitBash'] {
    if (this.platform !== 'win32') return { state: 'not-applicable', path: null };
    const configured = environment.CLAUDE_CODE_GIT_BASH_PATH;
    if (configured)
      return {
        state: this.gitBashAdded ? 'found' : 'configured',
        path: configured,
      };
    return { state: 'missing', path: null };
  }

  stepShell(): StepShell {
    return this.configuration.stepShell();
  }

  gitBashPath() {
    return this.compose().environment.CLAUDE_CODE_GIT_BASH_PATH ?? null;
  }

  gitBashMissing() {
    return (
      this.platform === 'win32' &&
      !this.compose().environment.CLAUDE_CODE_GIT_BASH_PATH
    );
  }

  private compose() {
    if (this.composed) return this.composed;
    const composed = this.composeWith(this.captured?.variables ?? null);
    if (this.launched) this.composed = composed;
    return composed;
  }

  private composeWith(variables: Environment | null) {
    const captured = this.captured;
    const { setting, profile } = this.configuration.pathDirectories();
    const fallbackPath = captured?.fallbackPath ?? '';
    const useFallback =
      captured?.source === 'fallback' || captured?.source === 'launchd';
    const composed = composeEnvironment({
      platform: this.platform,
      inherited: this.inherited,
      captured: variables,
      injected: CAPTURE_NEUTRALIZERS,
      pathLayers: {
        setting,
        profile,
        fallback: useFallback
          ? [
              ...fallbackPath.split(':').filter(Boolean),
              ...(this.captureDisabled()
                ? []
                : fallbackDirectories(this.platform, this.home(), this.inherited)),
            ]
          : [],
      },
      previousMultishell: this.previousMultishell,
      removals: this.configuration.removals(),
      additions: this.configuration.additions(),
      home: this.home(),
    });
    this.gitBashAdded = false;
    if (
      this.platform === 'win32' &&
      !composed.environment.CLAUDE_CODE_GIT_BASH_PATH
    ) {
      const bash = findGitBash(composed.environment);
      if (bash) {
        composed.environment.CLAUDE_CODE_GIT_BASH_PATH = bash;
        this.gitBashAdded = true;
      }
    }
    return composed;
  }

  handover(launch: Launch): Environment {
    const environment = this.host();
    if (this.gitBashAdded) delete environment.CLAUDE_CODE_GIT_BASH_PATH;
    const captured = this.captured;
    const handover: Handover = {
      source: captured?.source ?? 'terminal',
      shell: captured?.shell ?? null,
      shellKind: captured?.shellKind ?? null,
      shellOrigin: captured?.shellOrigin ?? 'system-default',
      loadProfile: captured?.loadProfile ?? true,
      durationMs: captured?.durationMs ?? null,
      capturedAt: captured?.capturedAt ?? new Date().toISOString(),
      attempts: captured?.attempts ?? [],
      inheritedNames: Object.keys(this.inherited),
      inheritedValues: Object.fromEntries(
        Object.entries(this.inherited).filter(
          ([name, value]) =>
            name !== pathKeyOf(this.inherited) && environment[name] !== value,
        ),
      ),
      inheritedPath: this.inherited[pathKeyOf(this.inherited)] ?? '',
      fallbackPath: captured?.fallbackPath ?? null,
      launch,
      openFiles: captured?.openFiles ?? null,
      umask: captured?.umask ?? null,
    };
    environment[HANDOVER_VARIABLE] = encodeHandover(handover);
    return environment;
  }

  host(folder?: string): Environment {
    return { ...this.composeFolder(folder).environment };
  }

  path(): string {
    const environment = this.compose().environment;
    return environment[pathKeyOf(environment)] ?? '';
  }

  pathEntries(): PathEntry[] {
    return this.compose().entries;
  }

  ignoredPathEntries() {
    return this.compose().ignored;
  }

  child(options: ChildOptions & { folder?: string } = {}) {
    const { folder, ...rest } = options;
    return childEnvironment(
      this.composeFolder(folder).environment,
      this.platform,
      rest,
    );
  }

  childEnvironment(options: ChildOptions & { folder?: string } = {}): Environment {
    return this.child(options).environment;
  }

  pick(names: readonly string[]): Environment {
    const environment = this.compose().environment;
    const wanted = new Set(
      names.map(name => (this.platform === 'win32' ? name.toUpperCase() : name)),
    );
    return Object.fromEntries(
      Object.entries(environment).filter(([name]) =>
        wanted.has(this.platform === 'win32' ? name.toUpperCase() : name),
      ),
    );
  }


  private hasVariable(environment: Readonly<Environment>, name: string) {
    if (this.platform !== 'win32') return Object.hasOwn(environment, name);
    const wanted = name.toUpperCase();
    return Object.keys(environment).some(key => key.toUpperCase() === wanted);
  }

  resolve(name: string) {
    const environment = this.compose().environment;
    return findExecutable(name, this.path(), this.platform, environment.PATHEXT);
  }

  private installedShells(): string[] {
    try {
      return readFileSync('/etc/shells', 'utf8')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.startsWith('/'));
    } catch {
      return [];
    }
  }

  private folderAccess(): TerminalEnvironmentDiagnostics['folders'] {
    if (this.platform !== 'darwin') return [];
    const home = this.home();
    const folders = [
      ...this.configuration.folders(),
      join(home, 'Documents'),
      join(home, 'Desktop'),
      join(home, 'Downloads'),
    ];
    return [...new Set(folders)].slice(0, 32).map(path => {
      const cached = this.folderChecks.get(path);
      if (cached && Date.now() - cached.at < FOLDER_CHECK_MS)
        return { path, state: cached.state };
      let state: 'readable' | 'denied' | 'missing' = 'readable';
      try {
        readdirSync(path);
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        state = code === 'ENOENT' ? 'missing' : 'denied';
      }
      this.folderChecks.set(path, { at: Date.now(), state });
      return { path, state };
    });
  }

  checkCredentials(force = false) {
    if (this.captureDisabled()) return Promise.resolve();
    if (this.credentialCheck && !force) return this.credentialCheck;
    this.credentialCheck = (async () => {
      const environment = {
        ...this.childEnvironment(),
        GH_PROMPT_DISABLED: '1',
        GIT_TERMINAL_PROMPT: '0',
        GCM_INTERACTIVE: 'never',
      };
      const gh = this.resolve('gh');
      const git = this.resolve('git');
      const run = (command: string, args: string[], input?: string) =>
        new Promise<'ok' | 'failed' | 'waiting'>(resolve => {
          const child = spawn(command, args, {
            env: environment,
            stdio: [input === undefined ? 'ignore' : 'pipe', 'ignore', 'ignore'],
            windowsHide: true,
            detached: this.platform !== 'win32',
          });
          const timer = setTimeout(() => {
            try {
              process.kill(this.platform === 'win32' ? child.pid! : -child.pid!, 'SIGKILL');
            } catch {
              child.kill('SIGKILL');
            }
            resolve('waiting');
          }, CREDENTIAL_CHECK_MS);
          child.once('error', () => {
            clearTimeout(timer);
            resolve('failed');
          });
          child.once('close', code => {
            clearTimeout(timer);
            resolve(code === 0 ? 'ok' : 'failed');
          });
          if (input !== undefined) child.stdin?.end(input);
        });
      const ghState = gh ? await run(gh, ['auth', 'token']) : null;
      const gitState = git
        ? await run(git, ['credential', 'fill'], 'protocol=https\nhost=github.com\n\n')
        : null;
      this.credentialState = {
        gh:
          ghState === null
            ? 'missing'
            : ghState === 'ok'
              ? 'signed-in'
              : ghState === 'waiting'
                ? 'waiting'
                : 'signed-out',
        git:
          gitState === null
            ? 'unknown'
            : gitState === 'ok'
              ? 'available'
              : gitState === 'waiting'
                ? 'waiting'
                : 'none',
        checkedAt: new Date().toISOString(),
      };
    })().catch(() => undefined);
    return this.credentialCheck;
  }

  knownShells(): string[] {
    const listed = listShellCandidates({
      platform: this.platform,
      configured: this.requestedShell(),
      environment: this.inherited,
    }).map(candidate => candidate.shell);
    return [...new Set([...listed, ...this.installedShells()])];
  }

  async probe(
    input: TerminalEnvironmentProbeInput,
  ): Promise<TerminalEnvironmentProbe> {
    const environment = this.compose().environment;
    const resolved = input.tool ? this.resolve(input.tool) : null;
    const current = {
      toolDirectory: resolved ? dirname(resolved) : null,
      variablePresent: input.variable
        ? this.hasVariable(environment, input.variable)
        : null,
    };
    const listed = listShellCandidates({
      platform: this.platform,
      configured: this.requestedShell(),
      environment: this.inherited,
    });
    const seen = new Set(listed.map(candidate => candidate.shell));
    const installed = this.installedShells().filter(shell => {
      if (seen.has(shell)) return false;
      seen.add(shell);
      return true;
    });
    const candidates = [
      ...listed.map(candidate => ({ ...candidate, installed: false })),
      ...installed.map(shell => ({
        shell,
        origin: 'system-default' as const,
        installed: true,
      })),
    ].slice(0, 8);
    const shells =
      this.platform === 'win32'
        ? []
        : await Promise.all(
            candidates.map(async candidate => {
              const outcome = await captureLoginShell({
                platform: this.platform,
                candidates: [
                  { shell: candidate.shell, origin: candidate.origin },
                ],
                start: this.inherited,
                loadProfile: true,
                allowSlowRetry: false,
                ...this.captureOptions,
                readLaunchctlPath: async () => null,
              });
              const variables = outcome.capture?.parsed.variables;
              const found =
                variables && input.tool
                  ? findExecutable(
                      input.tool,
                      variables[pathKeyOf(variables)] ?? '',
                      this.platform,
                      variables.PATHEXT,
                    )
                  : null;
              return {
                shell: candidate.shell,
                kind: shellKindOf(candidate.shell),
                origin: candidate.installed
                  ? ('installed' as const)
                  : candidate.origin,
                state:
                  outcome.attempts.find(
                    attempt => attempt.step === 'login-shell',
                  )?.state ?? 'failed',
                toolDirectory: found ? dirname(found) : null,
                variablePresent:
                  variables && input.variable
                    ? this.hasVariable(variables, input.variable)
                    : null,
              };
            }),
          );
    const withTool = shells.find(shell => shell.toolDirectory);
    const withVariable = shells.find(shell => shell.variablePresent);
    const suggestion = [
      input.tool && !current.toolDirectory && withTool
        ? `${input.tool} is in ${withTool.toolDirectory} for ${withTool.shell}. Add that directory to Additional PATH directories, or choose ${withTool.shell} as the source shell, then refresh the environment.`
        : input.tool && !current.toolDirectory
          ? `No detected shell on this computer finds ${input.tool}.`
          : null,
      input.variable && !current.variablePresent && withVariable
        ? `${input.variable} is set by ${withVariable.shell}. Choose it as the source shell, or add the variable to Additional variables.`
        : input.variable && !current.variablePresent
          ? `No detected shell on this computer sets ${input.variable}.`
          : null,
    ]
      .filter(Boolean)
      .join(' ');
    return {
      current,
      shells,
      suggestion: (
        suggestion || 'Sessions already receive what you asked about.'
      ).slice(0, 600),
    };
  }

  diagnostics(): TerminalEnvironmentDiagnostics {
    const composed = this.compose();
    const environment = composed.environment;
    const captured = this.captured;
    const toolList = [
      ...DEFAULT_VISIBLE_TOOLS.map(name => ({ name, origin: 'default' as const })),
      ...this.configuration.tools(),
    ];
    const seen = new Set<string>();
    const tools = toolList
      .filter(tool => !seen.has(tool.name) && !!seen.add(tool.name))
      .slice(0, 128)
      .map(tool => ({ ...tool, path: this.resolve(tool.name) }));
    const socket = environment.SSH_AUTH_SOCK;
    let socketExists = false;
    try {
      socketExists = !!socket && statSync(socket).isSocket();
    } catch {
      socketExists = false;
    }
    const platform =
      this.platform === 'darwin' ||
      this.platform === 'linux' ||
      this.platform === 'win32'
        ? this.platform
        : 'other';
    return {
      platform,
      source: captured?.source ?? 'terminal',
      capturedBy: captured?.capturedBy ?? 'host',
      shell: captured?.shell ?? null,
      shellKind: captured?.shellKind ?? null,
      shellOrigin: captured?.shellOrigin ?? 'system-default',
      loadShellProfile: captured?.loadProfile ?? this.configuration.loadProfile(),
      durationMs: captured?.durationMs ?? null,
      slow: (captured?.durationMs ?? 0) > SLOW_CAPTURE_WARNING_MS,
      capturedAt: captured?.capturedAt ?? new Date().toISOString(),
      attempts: (captured?.attempts ?? []).slice(-16),
      refresh: this.refreshState,
      watchedFiles: this.files
        .slice(0, 32)
        .map(({ path, exists }) => ({ path, exists })),
      path: this.path().slice(0, 65_536),
      pathEntries: composed.entries.slice(0, 512).map(entry => ({
        ...entry,
        exists: isDirectory(entry.directory),
      })),
      variableNames: Object.keys(environment).sort().slice(0, 2048),
      removedNames: composed.removed.slice(0, 2048),
      configuredNames: Object.keys(this.configuration.additions()).slice(0, 64),
      tools,
      gitBash: this.gitBash(environment),
      sshAgent:
        this.platform === 'win32'
          ? this.sshPipe
            ? { state: 'pipe', detail: null }
            : {
                state: 'missing',
                detail:
                  'No SSH agent answers on the OpenSSH named pipe. Start the OpenSSH Authentication Agent service or the agent of your password manager.',
              }
          : socketExists
        ? { state: 'socket', detail: null }
        : {
            state: 'missing',
            detail: socket
              ? 'SSH_AUTH_SOCK names a socket that does not exist.'
              : 'No SSH agent socket is set in the environment.',
          },
      sources: [
        { source: 'sessions', environment: 'full' },
        { source: 'global-workflows', environment: 'full' },
        { source: 'trusted-repository-workflows', environment: 'full' },
        { source: 'untrusted-workflows', environment: 'restricted' },
        { source: 'automations', environment: 'full' },
        { source: 'watchers', environment: 'full' },
        { source: 'worktree-providers', environment: 'full' },
        { source: 'recipes', environment: 'full' },
      ],
      limits: this.limits(),
      folders: this.folderAccess(),
      directoryEnvironments: this.folders.size,
      credentials: this.credentialState,
      launch: this.launch,
    };
  }
}

const isDirectory = (path: string) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

export const terminalEnvironment = new TerminalEnvironment();
