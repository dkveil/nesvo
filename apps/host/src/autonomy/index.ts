import type { DatabaseSync } from 'node:sqlite';
import {
  autonomyTargetModes,
  type AutonomySubject,
  type ComputerAutonomyInput,
  type ComputerAutonomyResult,
  type DesktopEvent,
  type Review,
  type ScheduledJob,
  type Session,
  type WorkflowRun,
  type WorkflowStepRecord,
} from '@nesvo/contracts';
import { permissionProject } from '../sessions/claude-autonomy';
import type { LoopbackSubmit } from './loopback';
import { AutonomyResolver } from './resolver';
import { bindAutonomySeam } from './seam';
import {
  AutonomyRefusal,
  AutonomyService,
  type AutonomyActor,
} from './service';
import {
  automationDecision,
  gateDecision,
  reviewDecision,
  sessionDecisions,
  workerMergeDecision,
  type PendingDecision,
} from './session-decisions';

export { AutonomyRefusal, AutonomyService, decisionId } from './service';
export type { AutonomyActor, AutonomyDecision } from './service';
export type { PendingDecision } from './session-decisions';
export { createLoopback } from './loopback';
export { decideForSeam } from './seam';
export type { SeamDecision } from './seam';

type Ports = {
  database: DatabaseSync;
  emit: (event: DesktopEvent) => void;
  submit: LoopbackSubmit;
  sessions: () => Session[];
  session: (id: string) => Session | undefined;
  review: (id: string) => Review | undefined;
  latestReview: (sessionId: string) => Review | undefined;
  workflowRun: (id: string) => WorkflowRun | undefined;
  workflowStep: (id: string) => WorkflowStepRecord | undefined;
  gatePending: (reviewId: string, version: number) => boolean;
  jobs: () => ScheduledJob[];
  held: (sessionId: string) => boolean;
  changeMode: (session: Session, mode: Session['mode']) => void;
  modeRevision: (sessionId: string) => number;
  scans?: Record<string, () => PendingDecision[]>;
};

const eventScans: Partial<Record<DesktopEvent['type'], string>> = {
  'review-changed': 'reviews',
  'workflow-step-changed': 'gates',
  'scheduled-job-changed': 'automations',
  'coordinator-wake-changed': 'wake-deliveries',
  'configuration-changed': 'configuration',
  'gate-rule-proposal-changed': 'gate-proposals',
  'inbox-item-changed': 'inbox-items',
};

export function installAutonomy(ports: Ports) {
  const service = new AutonomyService(ports.database, ports.emit);
  bindAutonomySeam(service);
  const safeProject = (directory: string) => {
    try {
      return permissionProject(directory);
    } catch {
      return directory;
    }
  };
  const subjectOf = (session: Session): AutonomySubject => ({
    sessionId: session.id,
    project: safeProject(session.directory),
    automationId: session.scheduledJobId,
    workflow:
      (session.workflowRunId
        ? ports.workflowRun(session.workflowRunId)?.workflow.name
        : null) ??
      session.workflow?.name ??
      null,
  });
  const ids = (sql: string) =>
    ports.database
      .prepare(sql)
      .all()
      .map(row => String(row.id));
  const resolver = new AutonomyResolver(service, ports.submit, {
    session: session =>
      sessionDecisions(session, subjectOf(session), ports.held(session.id)),
    sessions: ports.sessions,
    scans: {
      reviews: () =>
        ids(
          "SELECT id FROM reviews WHERE json_extract(document, '$.status') = 'pending'",
        ).flatMap(id => {
          const review = ports.review(id);
          const session = review && ports.session(review.sessionId);
          return review && session
            ? reviewDecision(
                review,
                subjectOf(session),
                ports.gatePending(review.id, review.version),
              )
            : [];
        }),
      gates: () =>
        ids(
          "SELECT id FROM workflow_steps WHERE state = 'awaiting-human'",
        ).flatMap(id => {
          const step = ports.workflowStep(id);
          const run = step && ports.workflowRun(step.runId);
          if (!step || !run) return [];
          const session = run.sessionId ? ports.session(run.sessionId) : null;
          return gateDecision(step, run.workflow.name, {
            ...(session ? subjectOf(session) : {}),
            project: run.projectRoot,
            workflow: run.workflow.name,
          });
        }),
      automations: () => ports.jobs().flatMap(automationDecision),
      'worker-merges': () =>
        ids(
          "SELECT id FROM sessions WHERE json_extract(document, '$.worktree.state') = 'active' AND json_extract(document, '$.worktree.workerTargetBranch') IS NOT NULL",
        ).flatMap(id => {
          const worker = ports.session(id);
          return worker
            ? workerMergeDecision(
                worker,
                ports.latestReview(worker.id),
                subjectOf(worker),
              )
            : [];
        }),
      ...ports.scans,
    },
  });

  const applyToSessions = async () => {
    const outcomes: NonNullable<ComputerAutonomyResult['sessions']> = [];
    for (const session of ports.sessions()) {
      if (
        session.archivedAt ||
        session.parentId ||
        session.role === 'worker' ||
        session.workflowRunId ||
        session.scheduledJobId
      )
        continue;
      const level = service.check({
        category: 'full-access',
        subject: subjectOf(session),
      }).level;
      if (level === 'ask') continue;
      const mode = autonomyTargetModes[level][session.provider];
      if (session.mode === mode) continue;
      const outcome = { sessionId: session.id, title: session.title };
      if (session.status === 'running') {
        outcomes.push({
          ...outcome,
          mode: null,
          reason: 'This session is running. Apply the level after its turn.',
        });
        continue;
      }
      try {
        if (mode === 'full-access') {
          const reply = await ports.submit({
            method: 'claude-autonomy',
            input: {
              action: 'confirm-full-access',
              sessionId: session.id,
              directory: session.directory,
              expectedModeRevision: ports.modeRevision(session.id),
            },
          });
          if (reply.type === 'error')
            throw new Error(reply.message ?? 'Full access was refused.');
          service.decide({
            category: 'full-access',
            key: `full-access/${session.id}/${ports.modeRevision(session.id)}`,
            summary: 'Full access for this session',
            subject: subjectOf(session),
          });
        } else ports.changeMode(session, mode);
        outcomes.push({ ...outcome, mode, reason: null });
      } catch (error) {
        outcomes.push({
          ...outcome,
          mode: null,
          reason:
            error instanceof Error
              ? error.message.slice(0, 300)
              : 'The mode could not be changed.',
        });
      }
      if (outcomes.length >= 500) break;
    }
    return outcomes;
  };

  const execute = async (
    raw: ComputerAutonomyInput,
    actor: AutonomyActor,
  ): Promise<ComputerAutonomyResult> => {
    const input = raw;
    if (input.action === 'set-level')
      return { autonomy: service.setLevel(input.level, actor) };
    if (input.action === 'set-override')
      return {
        autonomy: service.setOverride(
          { scope: input.scope, category: input.category, level: input.level },
          actor,
        ),
      };
    if (input.action === 'remove-override')
      return { autonomy: service.removeOverride(input.id, actor) };
    if (input.action === 'decide')
      return {
        autonomy: service.state(),
        verdict: service.decide({
          category: input.category,
          key: input.key,
          summary: input.summary,
          subject: input.subject,
        }),
      };
    if (input.action === 'history')
      return {
        autonomy: service.state(),
        history: service.history({
          limit: input.limit ?? 50,
          before: input.before,
          category: input.category,
        }),
      };
    if (
      input.action === 'resolve-waiting' ||
      input.action === 'apply-to-sessions'
    ) {
      if (actor.kind === 'device')
        throw new AutonomyRefusal(
          'This action needs the owner on this computer.',
          'unauthorized',
        );
      if (input.action === 'resolve-waiting') {
        const resolved = await resolver.resolveWaiting();
        return { autonomy: service.state(), resolved };
      }
      const sessions = await applyToSessions();
      return { autonomy: service.state(), sessions };
    }
    return { autonomy: service.state() };
  };

  return {
    service,
    resolver,
    subjectOf,
    execute,
    observe: (event: DesktopEvent) => {
      const scan = eventScans[event.type];
      if (scan) resolver.observe(scan);
      if (event.type === 'review-changed') resolver.observe('worker-merges');
    },
    observeSession: (session: Session) => {
      resolver.observeSession(session);
      if (session.worktree) resolver.observe('recipes');
    },
    levelFor: (directory: string | undefined) =>
      service.check({
        category: 'full-access',
        subject: directory ? { project: safeProject(directory) } : {},
      }).level,
    fullAccess: (session: Session | null) => {
      if (!session) return service.level() === 'full';
      const subject = subjectOf(session);
      return (
        service.check({ category: 'full-access', subject }).level === 'full' &&
        service.decide({
          category: 'full-access',
          key: `full-access/${session.id}`,
          summary: 'Full access for this session',
          subject,
        }) === 'allow'
      );
    },
    start: () => resolver.start(),
    close: () => {
      bindAutonomySeam(null);
      resolver.close();
    },
  };
}

export type Autonomy = ReturnType<typeof installAutonomy>;
