import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  autonomyCategory,
  autonomyOverrideLimit,
  raisesAutonomy,
  resolveAutonomy,
  type AutonomyCategory,
  type AutonomyOverride,
  type AutonomyResolution,
  type AutonomyRisk,
  type AutonomyScope,
  type AutonomySource,
  type AutonomySubject,
  type AutonomyVerdict,
  type ComputerAutonomy,
  type ComputerAutonomyLevel,
  type DesktopEvent,
  type SetupProfileAutonomy,
} from '@nesvo/contracts';
import { AutonomyStore, type StoredAutonomy } from './store';

export type AutonomyDecision = {
  category: AutonomyCategory;
  key: string;
  summary: string;
  subject?: AutonomySubject;
  risk?: AutonomyRisk;
  answer?: string;
  more?: string | null;
  undo?: string | null;
};

export type AutonomyActor =
  | { kind: 'operator'; source: AutonomySource }
  | { kind: 'device'; mayLower: boolean };

export class AutonomyRefusal extends Error {
  constructor(
    message: string,
    readonly code: 'invalid-request' | 'unauthorized' = 'invalid-request',
  ) {
    super(message);
  }
}

const profileKey = 'computer_autonomy_profile';
const notedLimit = 20_000;
const attempts: Record<string, string> = {
  Allowed: 'allow',
  Started: 'start',
  Approved: 'approve',
  Accepted: 'accept',
  Delivered: 'deliver',
  Continued: 'continue',
  Merged: 'merge',
  Applied: 'apply',
  Removed: 'remove',
  Released: 'release',
  Trusted: 'trust',
};
const done = new RegExp(`^(${Object.keys(attempts).join('|')}) `);
const attempted = (_: string, verb: string) => `Could not ${attempts[verb]} `;
const sameScope = (left: AutonomyScope, right: AutonomyScope) =>
  JSON.stringify(left) === JSON.stringify(right);
const bounded = (text: string, limit: number) =>
  text.length > limit ? text.slice(0, limit - 3) + '...' : text;

export function decisionId(key: string): string {
  const hex = createHash('sha256').update(key).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const scopeSubject = (scope: AutonomyScope): AutonomySubject =>
  scope.kind === 'project'
    ? { project: scope.root }
    : scope.kind === 'workflow'
      ? { workflow: scope.name }
      : scope.kind === 'automation'
        ? { automationId: scope.automationId }
        : scope.kind === 'session'
          ? { sessionId: scope.sessionId }
          : {};

export class AutonomyService {
  private readonly store: AutonomyStore;
  private notes: ComputerAutonomy['notes'] = [];
  private readonly listeners = new Set<
    (previous: StoredAutonomy, next: StoredAutonomy) => void
  >();
  private readonly beforeChange = new Set<() => void>();
  private readonly noted = new Set<string>();
  waiting: () => number = () => 0;

  constructor(
    private readonly database: DatabaseSync,
    private readonly emit: (event: DesktopEvent) => void,
    private readonly now: () => Date = () => new Date(),
    private readonly workLaptopMode = false,
  ) {
    this.store = new AutonomyStore(database);
  }

  recover(pending: () => ReadonlySet<string>) {
    const interrupted = this.store.resolving();
    if (!interrupted.length) return;
    const waiting = pending();
    for (const { id, key } of interrupted)
      if (waiting.has(key)) this.store.release(id);
    this.store.interruptResolving();
  }

  noteRaised(keys: readonly string[], before = false) {
    const fresh = keys.filter(key => !this.noted.has(key));
    if (!fresh.length) return;
    try {
      const revision = before ? -1 : this.store.settings().revision;
      const at = this.now().toISOString();
      for (const key of fresh) {
        this.store.noteRaised(key, revision, at);
        this.noted.add(key);
      }
      if (this.noted.size > notedLimit) this.noted.clear();
    } catch {
      return;
    }
  }

  raisedNow(key: string): boolean {
    return this.store.raisedRevision(key) === this.store.settings().revision;
  }

  state(): ComputerAutonomy {
    const settings = this.store.settings();
    const midnight = this.now();
    midnight.setHours(0, 0, 0, 0);
    return {
      ...settings,
      resolvedToday: this.store.resolvedSince(midnight.toISOString()),
      notDeliveredToday: this.store.failedSince(midnight.toISOString()),
      waiting: this.waiting(),
      notes: this.notes,
    };
  }

  level(): ComputerAutonomyLevel {
    return this.store.settings().level;
  }

  active(): boolean {
    const { level, overrides } = this.store.settings();
    return level !== 'ask' || overrides.some(item => item.level !== 'ask');
  }

  check(decision: Pick<AutonomyDecision, 'category' | 'subject' | 'risk'>) {
    const verdict = resolveAutonomy(this.store.settings(), decision);
    if (
      this.workLaptopMode &&
      [
        'workflow-gate',
        'worker-merge',
        'import-checkout-merge',
        'profile-authority',
        'full-access',
        'step-full-access',
        'automation-full-access',
        'device-grant',
        'launch-policy-change',
        'launch-limit-change',
        'automation-definition',
        'automation-outside-rules',
        'definition-approval',
      ].includes(decision.category)
    )
      return { ...verdict, outcome: 'ask' as const };
    return verdict;
  }

  decide(decision: AutonomyDecision): 'ask' | 'allow' {
    const verdict = this.check(decision);
    if (verdict.outcome === 'ask') return 'ask';
    const recorded = this.store.find(decision.key);
    if (recorded) return recorded.status === 'failed' ? 'ask' : 'allow';
    const resolution = this.record(decision, verdict, 'resolved');
    if (resolution) this.announce(resolution);
    return 'allow';
  }

  delivered(key: string): boolean {
    const recorded = this.store.find(key);
    return !!recorded && recorded.status !== 'failed';
  }

  claim(decision: AutonomyDecision): AutonomyResolution | null {
    const verdict = this.check(decision);
    return verdict.outcome === 'ask'
      ? null
      : this.record(decision, verdict, 'resolving');
  }

  settle(id: string, status: 'resolved' | 'failed', detail: string | null) {
    const resolution = this.store.settle(
      id,
      status,
      detail ? bounded(detail, 500) : null,
      status === 'failed'
        ? this.store.summary(id)?.replace(done, attempted)
        : undefined,
    );
    if (resolution) this.announce(resolution);
  }

  async run(
    decision: AutonomyDecision,
    action: () => Promise<string | null>,
  ): Promise<'ask' | 'allow' | 'failed'> {
    const resolution = this.claim(decision);
    if (!resolution) return 'ask';
    const failure = await action().catch(error =>
      error instanceof Error ? error.message : 'The action failed.',
    );
    this.settle(resolution.id, failure ? 'failed' : 'resolved', failure);
    return failure ? 'failed' : 'allow';
  }

  release(id: string) {
    this.store.release(id);
  }

  history(query: Parameters<AutonomyStore['history']>[0]) {
    return this.store.history(query);
  }

  onChange(listener: (previous: StoredAutonomy, next: StoredAutonomy) => void) {
    this.listeners.add(listener);
  }

  onBeforeChange(listener: () => void) {
    this.beforeChange.add(listener);
  }

  setLevel(level: ComputerAutonomyLevel, actor: AutonomyActor) {
    const settings = this.store.settings();
    if (settings.level === level) return this.state();
    this.authorize(actor, raisesAutonomy(settings.level, level));
    return this.commit(settings, { ...settings, level }, actor);
  }

  setOverride(
    input: Pick<AutonomyOverride, 'scope' | 'category' | 'level'>,
    actor: AutonomyActor,
  ) {
    const settings = this.store.settings();
    const existing = settings.overrides.find(
      item =>
        item.category === input.category && sameScope(item.scope, input.scope),
    );
    if (existing?.level === input.level) return this.state();
    const inherited = resolveAutonomy(
      {
        level: settings.level,
        overrides: settings.overrides.filter(item => item !== existing),
      },
      {
        category: input.category ?? 'operation-approval',
        subject: scopeSubject(input.scope),
      },
    ).level;
    this.authorize(
      actor,
      raisesAutonomy(existing?.level ?? inherited, input.level) ||
        (!!input.category &&
          autonomyCategory(input.category).policy === 'hold' &&
          input.level !== 'ask'),
    );
    if (!existing && settings.overrides.length >= autonomyOverrideLimit)
      throw new AutonomyRefusal(
        'Remove an autonomy override before adding another.',
      );
    const overrides = [
      ...settings.overrides.filter(item => item !== existing),
      {
        id: existing?.id ?? randomUUID(),
        ...input,
        createdAt: this.now().toISOString(),
      },
    ];
    return this.commit(settings, { ...settings, overrides }, actor);
  }

  removeOverride(id: string, actor: AutonomyActor) {
    const settings = this.store.settings();
    const existing = settings.overrides.find(item => item.id === id);
    if (!existing) return this.state();
    const overrides = settings.overrides.filter(item => item !== existing);
    const inherited = resolveAutonomy(
      { level: settings.level, overrides },
      {
        category: existing.category ?? 'operation-approval',
        subject: scopeSubject(existing.scope),
      },
    ).level;
    this.authorize(actor, raisesAutonomy(existing.level, inherited));
    return this.commit(settings, { ...settings, overrides }, actor);
  }

  applyProfile(
    machine: { source: string; value: SetupProfileAutonomy } | null,
    ignored: ComputerAutonomy['notes'],
  ) {
    this.notes = ignored.slice(0, 8);
    const digest = machine
      ? createHash('sha256').update(JSON.stringify(machine.value)).digest('hex')
      : null;
    const row = this.database
      .prepare('SELECT value FROM metadata WHERE key = ?')
      .get(profileKey);
    if (!machine || row?.value === digest) return;
    const actor = { kind: 'operator', source: 'profile' } as const;
    for (const override of machine.value.overrides ?? [])
      this.setOverride(
        { ...override, category: override.category ?? null },
        actor,
      );
    if (machine.value.level) this.setLevel(machine.value.level, actor);
    this.database
      .prepare(
        'INSERT INTO metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      )
      .run(profileKey, digest);
  }

  private authorize(actor: AutonomyActor, raises: boolean) {
    if (actor.kind !== 'device') return;
    if (raises)
      throw new AutonomyRefusal(
        'A configuration device cannot raise the autonomy level. Raising it needs the owner on this computer.',
        'unauthorized',
      );
    if (!actor.mayLower)
      throw new AutonomyRefusal(
        'This configuration device may only read the autonomy level. Lowering it needs an authority grant.',
        'unauthorized',
      );
  }

  private commit(
    previous: StoredAutonomy,
    draft: StoredAutonomy,
    actor: AutonomyActor,
  ) {
    for (const listener of this.beforeChange) listener();
    const next = {
      ...draft,
      revision: previous.revision + 1,
      source: actor.kind === 'device' ? ('device' as const) : actor.source,
      updatedAt: this.now().toISOString(),
    };
    this.store.save(next);
    for (const listener of this.listeners) listener(previous, next);
    const state = this.state();
    this.emit({ type: 'computer-autonomy-changed', autonomy: state });
    return state;
  }

  private record(
    decision: AutonomyDecision,
    verdict: AutonomyVerdict,
    status: 'resolving' | 'resolved',
  ) {
    return this.store.claim(
      {
        key: decision.key,
        category: decision.category,
        level: verdict.level,
        scope: verdict.scope,
        answer: decision.answer ?? autonomyCategory(decision.category).answer,
        summary: bounded(decision.summary, 500),
        sessionId: decision.subject?.sessionId ?? null,
        status,
        more: decision.more ? bounded(decision.more, 4000) : null,
        undo: decision.undo ?? null,
      },
      this.now().toISOString(),
    );
  }

  private announce(resolution: AutonomyResolution) {
    this.emit({ type: 'autonomy-resolution-recorded', resolution });
    this.emit({ type: 'computer-autonomy-changed', autonomy: this.state() });
  }
}
