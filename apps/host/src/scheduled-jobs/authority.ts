import { redactLogMessage } from '../log-redaction';
import { createHash } from 'node:crypto';
import { protectedBranches, pushesProtectedBranch, type ProtectedBranches } from '../workspace/push-target';
export { protectedBranches, pushesProtectedBranch, pushDestinations } from '../workspace/push-target';
import {
  forcePushCoveredBy,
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
} from '../providers/claude-bash-rule';
import {
  bashDenyReach,
  routineBashCommand,
} from '../providers/claude-bash-reach';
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
      ...(rule.deny ? {deny:true as const} : {}),
      ...(rule.binding ? { binding: rule.binding } : {}),
    });
  }
  return { rules: normalized };
};

export const unwrappedCommand = (command: string): string =>
  wrappedShellScript(command) ?? command;

const commandsOf = (candidate: AllowCandidate): string[] => [
  candidate.value,
  ...(candidate.scripts ?? []),
];

const ROUTINE_USE = 'Routine shell call in Auto mode';

const quoted = (names: readonly ScheduledJobPermissionName[]) =>
  names.map(name => `"${scheduledJobPermissionLabels[name]}"`).join(' and ');

const denialExplanation = (
  job: Pick<ScheduledJob, 'name' | 'permissions'>,
  pattern: string,
): string => {
  const covered = forcePushCoveredBy(job.permissions, pattern);
  return (
    `Refused by the deny rule ${pattern} of "${job.name}": Nesvo cannot rule out that this call runs a matching command. Split the command so each part can be checked` +
    (covered
      ? `, or remove the rule: "${scheduledJobPermissionLabels[covered]}" is off and already refuses force pushes.`
      : ', or remove the rule if another setting already covers it.')
  );
};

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
    return access.job.rules.find(
      rule =>
        !rule.deny &&
        (candidate.kind === 'mcp'
          ? rule.tool.startsWith('mcp__') &&
            rule.binding === candidate.binding &&
            allowPatternMatches(candidate, rule.pattern, access.directory)
          : rule.tool === candidate.tool &&
            allowPatternMatches(candidate, rule.pattern, access.directory)),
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

  deniedTools(session: Pick<Session, 'id'>): string[] {
    return [
      ...new Set(
        this.current(session)
          ?.job.rules.filter(rule => rule.deny)
          .map(rule => rule.tool) ?? [],
      ),
    ];
  }

  refusal(
    session: Session,
    tool: string,
    input: Record<string, unknown>,
    directory: string,
  ): string | null {
    const access = this.current(session);
    if (!access) return null;
    const denials = access.job.rules.filter(
      rule =>
        rule.deny && (rule.tool === tool || rule.tool.startsWith('mcp__')),
    );
    if (!denials.length) return null;
    const candidate = this.eligibility(session, tool, input, directory);
    const shellDenials = denials
      .filter(rule => rule.tool === 'Bash')
      .map(rule => rule.pattern);
    const shellCommand =
      tool === 'Bash' && typeof input.command === 'string'
        ? unwrappedCommand(input.command)
        : null;
    if (shellCommand !== null && shellDenials.length) {
      const exact =
        'kind' in candidate
          ? this.parts(candidate).flatMap(part =>
              denials.filter(
                rule =>
                  rule.tool === part.tool &&
                  allowPatternMatches(part, rule.pattern, access.directory),
              ),
            )[0]
          : undefined;
      if (exact) return 'Denied by the automation rule ' + exact.pattern + '.';
      const reached =
        'kind' in candidate
          ? bashDenyReach(commandsOf(candidate), shellDenials, true)
          : bashDenyReach([shellCommand], shellDenials);
      return reached ? denialExplanation(access.job, reached) : null;
    }
    if (!('kind' in candidate)) {
      if (
        denials.some(
          rule =>
            rule.tool === tool ||
            (tool.startsWith('mcp__') &&
              rule.tool.startsWith('mcp__') &&
              tool.split('__')[1] === rule.tool.split('__')[1]),
        )
      )
        return 'This call cannot be verified against a saved automation denial.';
      return null;
    }
    const denied = this.parts(candidate).flatMap(part =>
      denials.filter(
        rule =>
          (rule.tool === part.tool ||
            (part.kind === 'mcp' && rule.tool.startsWith('mcp__'))) &&
          allowPatternMatches(part, rule.pattern, access.directory),
      ),
    )[0];
    return denied
      ? 'Denied by the automation rule ' + denied.pattern + '.'
      : null;
  }

  routine(
    session: Pick<Session, 'id' | 'mode' | 'directory'>,
    tool: string,
    input: Record<string, unknown>,
    blockedPath: unknown,
  ): boolean {
    const access = this.current(session);
    if (
      !access ||
      session.mode !== 'auto' ||
      tool !== 'Bash' ||
      typeof input.command !== 'string' ||
      !access.job.rules.some(rule => rule.deny && rule.tool === 'Bash')
    )
      return false;
    const command = routineBashCommand(unwrappedCommand(input.command));
    if (!command) return false;
    const candidate = claudeAllowCandidate(
      session.directory,
      tool,
      { ...input, command },
      {},
      blockedPath,
      this.lifts(session),
    );
    if (
      !('kind' in candidate) ||
      commandsOf(candidate).some(
        value => gitPushes(value).length > 0 || unverifiableGit(value),
      )
    )
      return false;
    const key = 'Bash\u0000' + ROUTINE_USE;
    const use = access.uses.get(key);
    if (use) use.count++;
    else if (access.uses.size < scheduledJobLimits.ruleUses)
      access.uses.set(key, {
        tool,
        pattern: ROUTINE_USE,
        count: 1,
        example: input.command.slice(0, 300),
      });
    this.jobs?.note(access.runId, { ruleUses: [...access.uses.values()] });
    return true;
  }

  recordRefusal(
    session: Session,
    tool: string,
    command: string,
    reason: string,
  ) {
    const access = this.current(session);
    if (!access || access.refusals.length >= scheduledJobLimits.refusals)
      return;
    access.refusals.push({
      at: new Date().toISOString(),
      tool,
      summary: redactLogMessage(command).slice(0, 300),
      allowedBy: redactLogMessage(reason).slice(0, 400),
      outcome: 'refused',
    });
    this.jobs?.note(access.runId, { refusals: [...access.refusals] });
  }

  allows(session: Pick<Session, 'id'>, candidate: AllowCandidate): boolean {
    const access = this.current(session);
    if (!access) return false;
    const commands = candidate.kind === 'shell' ? commandsOf(candidate) : [];
    const relied = this.needed(access, commands);
    if (
      commands.some(command => gitPushes(command).some(push => push.deletes)) ||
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
        reason:
          eligibility?.reason ?? 'This request cannot be saved as a rule.',
      };
    return prepareAllowPattern(
      this.uncovered(access, eligibility) ?? eligibility,
      pattern,
      access.directory,
    );
  }
}
