import type { Session } from '@nesvo/contracts';
import type { LoopbackSubmit } from './loopback';
import type { AutonomyService } from './service';
import type { PendingDecision } from './session-decisions';

const seenLimit = 20_000;
const sweepIntervalMs = 5_000;
const sessionGroup = 'session/';
const busyRetryMs = 4_000;
const unpreparedRetryMs = 30_000;

type Sources = {
  session: (session: Session) => PendingDecision[];
  sessions: () => Session[];
  lookup: (id: string) => Session | undefined;
  scans: Record<string, () => PendingDecision[]>;
};

export class AutonomyResolver {
  private readonly seen = new Set<string>();
  private readonly asked = new Map<string, string>();
  private chain: Promise<void> = Promise.resolve();
  private started = false;
  private closed = false;
  private readonly retryAt = new Map<string, number>();
  private readonly retrySessions = new Set<string>();
  private readonly submitting = new Set<string>();
  private readonly finishedWhileSubmitting = new Set<string>();
  private readonly timer: NodeJS.Timeout;

  constructor(
    private readonly service: AutonomyService,
    private readonly submit: LoopbackSubmit,
    private readonly sources: Sources,
  ) {
    service.waiting = () => this.asked.size;
    service.onBeforeChange(() => this.prime());
    this.timer = setInterval(() => this.sweep(), sweepIntervalMs);
    this.timer.unref();
  }

  start() {
    if (this.started) return;
    this.started = true;
    let listed: [string, PendingDecision[]][] | null = null;
    const everything = () => (listed ??= this.everything());
    this.service.recover(
      () =>
        new Set(
          everything().flatMap(([, decisions]) =>
            decisions.map(({ key }) => key),
          ),
        ),
    );
    if (!this.service.active()) return;
    const waiting = everything();
    const due = (decision: PendingDecision) =>
      !!decision.fresh || this.service.raisedNow(decision.key);
    for (const [group, decisions] of waiting) {
      const earlier = decisions.filter(decision => !due(decision));
      this.service.noteRaised(
        earlier.map(({ key }) => key),
        true,
      );
      for (const { key } of earlier) {
        this.seen.add(key);
        this.asked.set(key, group);
      }
    }
    for (const [group, decisions] of waiting)
      this.consider(group, decisions.filter(due), false, true);
  }

  observeSession(session: Session) {
    if (!this.started || !this.service.active()) return;
    this.consider(
      sessionGroup + session.id,
      this.safely(() => this.sources.session(session)),
    );
  }

  observeFinishedSession(session: Session) {
    if (!this.started || !this.service.active()) return;
    const decisions = this.safely(() => this.sources.session(session));
    if (decisions.some(({ key }) => this.submitting.has(key)))
      this.finishedWhileSubmitting.add(session.id);
    for (const { key } of decisions) this.retryAt.delete(key);
    this.consider(sessionGroup + session.id, decisions);
  }

  observe(scan: string) {
    const source = this.sources.scans[scan];
    if (!source || !this.started || !this.service.active()) return;
    this.consider(scan, this.safely(source));
  }

  running(): boolean {
    return this.started && !this.closed && this.service.active();
  }

  resolveWaiting(): Promise<number> {
    let resolved = 0;
    if (this.closed) return Promise.resolve(resolved);
    for (const [group, decisions] of this.everything())
      resolved += this.consider(group, decisions, true);
    return this.chain.then(() => resolved);
  }

  close() {
    this.closed = true;
    clearInterval(this.timer);
  }

  private safely(read: () => PendingDecision[]) {
    try {
      return read();
    } catch {
      return [];
    }
  }

  private everything(): [string, PendingDecision[]][] {
    return [
      ...this.listSessions().map((session): [string, PendingDecision[]] => [
        sessionGroup + session.id,
        this.safely(() => this.sources.session(session)),
      ]),
      ...Object.entries(this.sources.scans).map(
        ([name, scan]): [string, PendingDecision[]] => [
          name,
          this.safely(scan),
        ],
      ),
    ];
  }

  private listSessions() {
    try {
      return this.sources.sessions();
    } catch {
      return [];
    }
  }

  private prime() {
    if (!this.started) return;
    for (const [group, decisions] of this.everything()) {
      this.service.noteRaised(decisions.map(({ key }) => key));
      for (const { key } of decisions) {
        this.seen.add(key);
        this.asked.set(key, group);
      }
    }
  }

  private sweep() {
    if (!this.service.active()) {
      this.asked.clear();
      return;
    }
    for (const name of Object.keys(this.sources.scans)) this.observe(name);
    for (const id of [...this.retrySessions]) {
      this.retrySessions.delete(id);
      const session = this.sources.lookup(id);
      if (session) this.observeSession(session);
    }
  }

  private consider(
    group: string,
    decisions: PendingDecision[],
    force = false,
    partial = false,
  ): number {
    const current = new Set(decisions.map(decision => decision.key));
    this.service.noteRaised([...current]);
    if (this.closed) return 0;
    if (!partial)
      for (const [key, owner] of this.asked)
        if (owner === group && !current.has(key)) this.asked.delete(key);
    let claimed = 0;
    for (const decision of decisions) {
      if (this.seen.has(decision.key) && !force) continue;
      if ((this.retryAt.get(decision.key) ?? 0) > Date.now() && !force) {
        if (group.startsWith(sessionGroup))
          this.retrySessions.add(group.slice(sessionGroup.length));
        continue;
      }
      this.remember(decision.key);
      const resolution = decision.open ? null : this.service.claim(decision);
      if (!resolution) {
        if (this.service.delivered(decision.key))
          this.asked.delete(decision.key);
        else this.asked.set(decision.key, group);
        continue;
      }
      this.asked.delete(decision.key);
      claimed++;
      this.chain = this.chain.then(async () => {
        const request = decision.prepare
          ? await decision.prepare(this.submit).catch(() => null)
          : decision.request;
        this.submitting.add(decision.key);
        const reply = request
          ? await this.submit(request).catch(() => null)
          : null;
        this.submitting.delete(decision.key);
        const sessionId = group.startsWith(sessionGroup)
          ? group.slice(sessionGroup.length)
          : null;
        const finished =
          !!sessionId && this.finishedWhileSubmitting.delete(sessionId);
        if (!request || (reply?.type === 'error' && reply.code === 'busy')) {
          this.service.release(resolution.id);
          this.seen.delete(decision.key);
          const session =
            request && finished && sessionId
              ? this.sources.lookup(sessionId)
              : undefined;
          if (session) {
            this.observeSession(session);
            return;
          }
          if (sessionId) this.retrySessions.add(sessionId);
          this.retryAt.set(
            decision.key,
            Date.now() + (request ? busyRetryMs : unpreparedRetryMs),
          );
          this.asked.set(decision.key, group);
          return;
        }
        const failure =
          !reply || reply.type === 'error'
            ? ((reply && 'message' in reply ? reply.message : null) ??
              'The host could not deliver this decision.')
            : null;
        if (failure) this.asked.set(decision.key, group);
        this.service.settle(
          resolution.id,
          failure ? 'failed' : 'resolved',
          failure,
        );
      });
    }
    return claimed;
  }

  private remember(key: string) {
    this.seen.add(key);
    if (this.seen.size <= seenLimit) return;
    let drop = seenLimit / 2;
    for (const old of this.seen) {
      if (drop-- <= 0) break;
      this.seen.delete(old);
    }
  }
}
