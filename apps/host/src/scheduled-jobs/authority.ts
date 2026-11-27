import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  scheduledJobLimits,
  scheduledJobPermissionLabels,
  scheduledJobPermissionNames,
  scheduledJobTaskOf,
  type Approval,
  type ScheduledJob,
  type ScheduledJobDefinition,
  type ScheduledJobPermissionName,
  type ScheduledJobRefusal,
  type ScheduledJobRule,
  type ScheduledJobRuleUse,
  type Session,
} from '@nesvo/contracts';
import {
  allowPatternMatches,
  claudeAllowCandidate,
  declaredAllowPattern,
  prepareAllowPattern,
  type AllowCandidate,
} from '../providers/claude-allow-pattern';
import {
  commandParts,
  gitPushes,
  unverifiableGit,
  wrappedShellScript,
  type BashLifts,
  type GitPush,
} from '../providers/claude-bash-rule';
import {
  resolveAutomationDecision,
  type AutomationDecisionResolver,
} from './decisions';

type AuthorityFields = Pick<
  ScheduledJobDefinition,
  | 'prompt'
  | 'promptSkill'
  | 'agentTask'
  | 'provider'
  | 'model'
  | 'effort'
  | 'mode'
  | 'workspace'
  | 'directory'
  | 'rules'
  | 'permissions'
  | 'workflow'
  | 'concurrency'
  | 'changeTrigger'
  | 'pullRequestReview'
  | 'browser'
  | 'redCi'
>;

export type AutomationGrant = {
  rule?: ScheduledJobRule;
  settings: ScheduledJobPermissionName[];
};

export type AutomationApprovalNote = NonNullable<Approval['automation']>;

type Eligibility = AllowCandidate | { reason: string };

type RunAccess = {
  job: ScheduledJob;
  runId: string;
  directory: string;
  protectedBranches: ProtectedBranches;
  uses: Map<string, ScheduledJobRuleUse>;
  choices: Set<ScheduledJobPermissionName>;
  refusals: ScheduledJobRefusal[];
  pending: Map<string, number>;
};

export type AutomationJobs = {
  job: (id: string) => ScheduledJob | undefined;
  allow: (
    id: string,
    grant: AutomationGrant,
    by: 'owner' | 'policy',
  ) => ScheduledJob;
  note: (
    runId: string,
    patch: {
      ruleUses?: ScheduledJobRuleUse[];
      choicesUsed?: ScheduledJobPermissionName[];
      refusals?: ScheduledJobRefusal[];
    },
  ) => void;
};

const canonical = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.entries(value)
            .filter(([, entry]) => entry !== undefined)
            .sort(([left], [right]) => (left < right ? -1 : 1))
            .map(([key, entry]) => [key, canonical(entry)]),
        )
      : value;

export const automationAuthorityHash = (definition: AuthorityFields): string =>
  createHash('sha256')
    .update(
      JSON.stringify(
        canonical({
          task: scheduledJobTaskOf(definition),
          workspace: definition.workspace,
          directory: definition.directory,
          rules: definition.rules,
          permissions: scheduledJobPermissionNames.filter(
            name => definition.permissions[name],
          ),
          concurrency: definition.concurrency,
          workflow: definition.workflow,
          changeTrigger: definition.changeTrigger ?? null,
          pullRequestReview: definition.pullRequestReview ?? null,
          browser: definition.browser ?? false,
          redCi: definition.redCi ?? null,
        }),
      ),
    )
    .digest('hex');

export const requiresAutomationApproval = (
  definition: Pick<ScheduledJobDefinition, 'mode' | 'rules' | 'permissions'>,
): boolean =>
  definition.mode !== 'read-only' ||
  definition.rules.length > 0 ||
  Object.values(definition.permissions).some(Boolean);

export const normalizeAutomationRules = (
  rules: readonly ScheduledJobRule[],
): { rules: ScheduledJobRule[] } | { reason: string; index: number } => {
  const normalized: ScheduledJobRule[] = [];
  for (const [index, rule] of rules.entries()) {
    const checked = declaredAllowPattern(rule.tool, rule.pattern);
    if ('reason' in checked) return { reason: checked.reason, index };
    normalized.push({
      ...checked,
      ...(rule.binding ? { binding: rule.binding } : {}),
    });
  }
  return { rules: normalized };
};

const gitRead = (directory: string, args: string[]): string | null => {
  const result = spawnSync('git', args, {
    cwd: directory,
    encoding: 'utf8',
    timeout: 5_000,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' },
  });
  return result.status === 0 ? result.stdout.trim() : null;
};

const BRANCH_PREFIX = 'refs/heads/';
const ALWAYS_PROTECTED = ['main', 'master'];
const remoteName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const branchOf = (ref: string): string | null =>
  ref.startsWith(BRANCH_PREFIX)
    ? ref.slice(BRANCH_PREFIX.length)
    : ref.startsWith('heads/')
      ? ref.slice('heads/'.length)
      : /^(?:refs|remotes|tags)\//.test(ref)
        ? null
        : ref;

export type ProtectedBranches = Map<string, { head: string; urls: string }>;

const remoteUrls = (directory: string, remote: string): string =>
  gitRead(directory, ['remote', 'get-url', '--push', '--all', remote]) ?? '';

export const protectedBranches = (directory: string): ProtectedBranches => {
  const remotes = gitRead(directory, ['remote'])?.split(/\r?\n/) ?? [];
  return new Map(
    remotes
      .filter(remote => remoteName.test(remote))
      .flatMap(remote => {
        const head = gitRead(directory, [
          'symbolic-ref',
          '--short',
          '-q',
          `refs/remotes/${remote}/HEAD`,
        ]);
        return head?.startsWith(remote + '/')
          ? [
              [
                remote,
                {
                  head: head.slice(remote.length + 1).toLowerCase(),
                  urls: remoteUrls(directory, remote),
                },
              ] as const,
            ]
          : [];
      }),
  );
};

type PushShape = Pick<
  GitPush,
  'remote' | 'refspecs' | 'relocated' | 'all' | 'unverifiable'
>;

export const pushDestinations = (
  directory: string,
  push: PushShape,
): (string | null)[] => {
  if (push.relocated || push.all || push.unverifiable) return [null];
  if (gitRead(directory, ['config', '--get-regexp', '^remote\\..*\\.push$']))
    return [null];
  const current = () =>
    gitRead(directory, ['symbolic-ref', '--short', '-q', 'HEAD']) || null;
  if (push.refspecs.length)
    return push.refspecs.map(refspec => {
      const [source, destination] = refspec.replace(/^\+/, '').split(':');
      const name = destination ?? source!;
      if (name === 'HEAD') return destination ? null : current();
      return branchOf(name);
    });
  const branch = current();
  if (!branch) return [null];
  const mode =
    gitRead(directory, ['config', '--get', 'push.default']) || 'simple';
  if (mode === 'simple' || mode === 'current') return [branch];
  if (mode === 'upstream' || mode === 'tracking') {
    const merge = gitRead(directory, [
      'config',
      '--get',
      `branch.${branch}.merge`,
    ]);
    return [merge ? branchOf(merge) : null];
  }
  return [null];
};

const pushRemote = (directory: string, push: PushShape): string | null => {
  if (push.remote) return remoteName.test(push.remote) ? push.remote : null;
  const branch = gitRead(directory, ['symbolic-ref', '--short', '-q', 'HEAD']);
  return (
    (branch &&
      gitRead(directory, ['config', '--get', `branch.${branch}.pushRemote`])) ||
    gitRead(directory, ['config', '--get', 'remote.pushDefault']) ||
    (branch &&
      gitRead(directory, ['config', '--get', `branch.${branch}.remote`])) ||
    'origin'
  );
};

export const pushesProtectedBranch = (
  directory: string,
  push: PushShape,
  known: ProtectedBranches,
): boolean => {
  const remote = pushRemote(directory, push);
  const recorded =
    remote && remoteName.test(remote) ? known.get(remote) : undefined;
  if (
    !recorded ||
    !recorded.urls ||
    remoteUrls(directory, remote!) !== recorded.urls
  )
    return true;
  const names = [
    ...[...known.values()].map(item => item.head),
    ...ALWAYS_PROTECTED,
  ];
  return pushDestinations(directory, push).some(
    destination => !destination || names.includes(destination.toLowerCase()),
  );
};

export const unwrappedCommand = (command: string): string =>
  wrappedShellScript(command) ?? command;

const commandsOf = (candidate: AllowCandidate): string[] => [
  candidate.value,
  ...(candidate.scripts ?? []),
];

const quoted = (names: readonly ScheduledJobPermissionName[]) =>
  names.map(name => `"${scheduledJobPermissionLabels[name]}"`).join(' and ');

export class AutomationAccess {
  private readonly runs = new Map<string, RunAccess>();
  private jobs: AutomationJobs | null = null;

  constructor(
    private readonly decide: AutomationDecisionResolver = resolveAutomationDecision,
  ) {}

  bind(jobs: AutomationJobs): void {
    this.jobs = jobs;
  }

  begin(
    sessionId: string,
    job: ScheduledJob,
    runId: string,
    directory: string,
  ): void {
    this.runs.set(sessionId, {
      job,
      runId,
      directory,
      protectedBranches: protectedBranches(directory),
      uses: new Map(),
      choices: new Set(),
      refusals: [],
      pending: new Map(),
    });
  }

  end(sessionId: string): void {
    this.runs.delete(sessionId);
  }

  active(session: Pick<Session, 'id'>): boolean {
    return this.runs.has(session.id);
  }

  shell(session: Pick<Session, 'id' | 'mode'>): boolean {
    return this.runs.has(session.id) && session.mode !== 'read-only';
  }

  lifts(session: Pick<Session, 'id'>): BashLifts {
    return {
      forcePush: !!this.current(session)?.job.permissions.forcePush,
    };
  }

  private current(session: Pick<Session, 'id'>): RunAccess | undefined {
    const access = this.runs.get(session.id);
    if (!access) return undefined;
    const job = this.jobs?.job(access.job.id);
    if (job) access.job = job;
    return access;
  }

  private needed(
    access: RunAccess,
    commands: readonly string[],
  ): ScheduledJobPermissionName[] {
    const needed = new Set<ScheduledJobPermissionName>();
    for (const command of commands) {
      for (const push of gitPushes(command)) {
        needed.add('pushBranches');
        if (push.force) needed.add('forcePush');
        if (
          pushesProtectedBranch(
            access.directory,
            push,
            access.protectedBranches,
          )
        )
          needed.add('pushDefaultBranch');
      }
      if (unverifiableGit(command)) needed.add('anyGitCommand');
    }
    return scheduledJobPermissionNames.filter(name => needed.has(name));
  }

  private missing(
    access: RunAccess,
    commands: readonly string[],
  ): ScheduledJobPermissionName[] {
    return this.needed(access, commands).filter(
      name => !access.job.permissions[name],
    );
  }

  private rule(
    access: RunAccess,
    candidate: AllowCandidate,
  ): ScheduledJobRule | undefined {
    return access.job.rules.find(rule =>
      candidate.kind === 'mcp'
        ? rule.tool.startsWith('mcp__') &&
          rule.binding === candidate.binding &&
          allowPatternMatches(candidate, rule.pattern, access.directory)
        : rule.tool === candidate.tool &&
          allowPatternMatches(candidate, rule.pattern, access.directory),
    );
  }

  private parts(candidate: AllowCandidate): AllowCandidate[] {
    if (candidate.kind !== 'shell') return [candidate];
    const parts = commandParts(candidate.value);
    return parts.length > 1
      ? parts.map(part => ({
          ...candidate,
          value: part.text,
          pattern: `Bash(${part.prefix} *)`,
        }))
      : [candidate];
  }

  private uncovered(
    access: RunAccess,
    candidate: AllowCandidate,
  ): AllowCandidate | undefined {
    return this.parts(candidate).find(part => !this.rule(access, part));
  }

  private matching(
    access: RunAccess,
    candidate: AllowCandidate,
  ): ScheduledJobRule[] | undefined {
    const rules = this.parts(candidate).map(part => this.rule(access, part));
    return rules.every(rule => !!rule)
      ? (rules as ScheduledJobRule[])
      : undefined;
  }

  allows(session: Pick<Session, 'id'>, candidate: AllowCandidate): boolean {
    const access = this.current(session);
    if (!access) return false;
    const commands =
      candidate.kind === 'shell' ? commandsOf(candidate) : [];
    const relied = this.needed(access, commands);
    if (
      commands.some(command =>
        gitPushes(command).some(push => push.deletes),
      ) ||
      relied.some(name => !access.job.permissions[name])
    )
      return false;
    const rules = this.matching(access, candidate);
    if (!rules) return false;
    for (const name of relied) access.choices.add(name);
    for (const rule of rules) {
      const key = rule.tool + '\u0000' + rule.pattern;
      const use = access.uses.get(key);
      if (use) use.count++;
      else if (access.uses.size < scheduledJobLimits.ruleUses)
        access.uses.set(key, {
          tool: rule.tool,
          pattern: rule.pattern,
          count: 1,
          example: candidate.value.slice(0, 300),
        });
    }
    this.jobs?.note(access.runId, {
      ruleUses: [...access.uses.values()],
      ...(access.choices.size
        ? {
            choicesUsed: scheduledJobPermissionNames.filter(name =>
              access.choices.has(name),
            ),
          }
        : {}),
    });
    return true;
  }

  eligibility(
    session: Pick<Session, 'id' | 'directory'>,
    tool: string,
    input: Record<string, unknown>,
    directory: string | null = session.directory,
  ): Eligibility {
    if (directory !== session.directory)
      return {
        reason:
          'This command runs outside the automation folder, so Nesvo cannot match it to a rule.',
      };
    return claudeAllowCandidate(
      session.directory,
      tool,
      tool === 'Bash' && typeof input.command === 'string'
        ? { command: unwrappedCommand(input.command) }
        : input,
      {},
      undefined,
      this.lifts(session),
    );
  }

  explain(
    session: Pick<Session, 'id'>,
    tool: string,
    input: Record<string, unknown>,
    eligibility: Eligibility | undefined,
  ): AutomationApprovalNote | undefined {
    const access = this.current(session);
    if (!access) return undefined;
    const command =
      tool === 'Bash' && typeof input.command === 'string'
        ? unwrappedCommand(input.command)
        : '';
    const candidate =
      eligibility && 'kind' in eligibility ? eligibility : undefined;
    const settings =
      candidate?.kind === 'shell'
        ? this.missing(access, commandsOf(candidate))
        : command
          ? this.missing(access, [command])
          : [];
    const open = candidate ? this.uncovered(access, candidate) : undefined;
    const rule = open ? { tool: open.tool, pattern: open.pattern } : undefined;
    const steps = [
      ...(settings.length ? [`turn on ${quoted(settings)}`] : []),
      ...(rule ? [`add the rule ${rule.pattern}`] : []),
    ];
    const allowedBy = steps.length
      ? `To allow this in "${access.job.name}", ${steps.join(' and ')}.`
      : `${eligibility && 'reason' in eligibility ? eligibility.reason + ' ' : ''}Allow it once here, or choose Full access for "${access.job.name}".`;
    return {
      scheduledJobId: access.job.id,
      allowedBy: allowedBy.slice(0, 400),
      settings,
      ...(rule ? { rule } : {}),
    };
  }

  unanswered(
    session: Pick<Session, 'id' | 'directory'>,
    tool: string,
    input: Record<string, unknown>,
  ): string {
    const note = this.explain(
      session,
      tool,
      input,
      this.eligibility(session, tool, input),
    );
    return `Nobody answered this permission request in time, so it was denied. ${note?.allowedBy ?? ''}`.trim();
  }

  requested(
    session: Pick<Session, 'id'>,
    approval: Pick<Approval, 'id' | 'title' | 'detail'>,
    tool: string,
    note: AutomationApprovalNote,
  ): 'ask' | 'allow' {
    const access = this.current(session);
    if (!access) return 'ask';
    if (access.refusals.length < scheduledJobLimits.refusals) {
      access.pending.set(approval.id, access.refusals.length);
      access.refusals.push({
        at: new Date().toISOString(),
        tool,
        summary: approval.detail.split('\n')[0]!.slice(0, 300),
        allowedBy: note.allowedBy,
        outcome: 'refused',
      });
      this.jobs?.note(access.runId, { refusals: [...access.refusals] });
    }
    return note.settings.length || note.rule
      ? this.decide({
          category: 'tool-call',
          scope: {
            scheduledJobId: access.job.id,
            directory: access.directory,
          },
          risk: note.settings.some(
            name => name === 'forcePush' || name === 'anyGitCommand',
          )
            ? 'destructive'
            : note.settings.length
              ? 'network'
              : 'routine',
        })
      : 'ask';
  }

  settled(
    session: Pick<Session, 'id'>,
    requestId: string,
    outcome: ScheduledJobRefusal['outcome'],
    by: 'owner' | 'policy',
  ): void {
    const access = this.runs.get(session.id);
    const index = access?.pending.get(requestId);
    if (!access || index == null) return;
    access.pending.delete(requestId);
    access.refusals[index] = {
      ...access.refusals[index]!,
      outcome,
      ...(outcome === 'refused' ? {} : { decidedBy: by }),
    };
    this.jobs?.note(access.runId, { refusals: [...access.refusals] });
  }

  grant(
    session: Pick<Session, 'id'>,
    note: AutomationApprovalNote,
    recheck: (() => Eligibility) | undefined,
    pattern: string | undefined,
    by: 'owner' | 'policy',
  ): ScheduledJobRule | null {
    const access = this.current(session);
    if (!access || !this.jobs)
      throw new Error('This automation run is no longer active.');
    if (!note.settings.length && !note.rule)
      throw new Error('This request cannot be saved for the automation.');
    if (note.settings.length)
      access.job = this.jobs.allow(
        access.job.id,
        { settings: note.settings },
        by,
      );
    const eligibility = recheck?.();
    if (!eligibility || 'reason' in eligibility) {
      if (note.settings.length) return null;
      throw new Error(
        eligibility?.reason ?? 'This request cannot be saved as a rule.',
      );
    }
    const open = this.uncovered(access, eligibility);
    if (!open) return null;
    const prepared = prepareAllowPattern(
      open,
      pattern ?? open.pattern,
      access.directory,
    );
    if ('reason' in prepared) throw new Error(prepared.reason);
    const rule: ScheduledJobRule = {
      tool: eligibility.tool,
      pattern: prepared.pattern,
      ...(eligibility.kind === 'mcp' && eligibility.binding
        ? { binding: eligibility.binding }
        : {}),
    };
    access.job = this.jobs.allow(access.job.id, { rule, settings: [] }, by);
    return rule;
  }

  validate(
    session: Pick<Session, 'id'>,
    eligibility: Eligibility | undefined,
    pattern: string,
  ): { pattern: string } | { reason: string } {
    const access = this.current(session);
    if (!access) return { reason: 'This automation run is no longer active.' };
    if (!eligibility || 'reason' in eligibility)
      return {
        reason: eligibility?.reason ?? 'This request cannot be saved as a rule.',
      };
    return prepareAllowPattern(
      this.uncovered(access, eligibility) ?? eligibility,
      pattern,
      access.directory,
    );
  }
}
