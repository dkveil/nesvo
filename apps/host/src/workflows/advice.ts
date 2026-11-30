import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import type { WorkflowRun } from '@nesvo/contracts';
import type { z } from 'zod';
import type { RunFinished, SessionService } from '../sessions/service';

type AdviceSessions = Pick<
  SessionService,
  | 'create'
  | 'onRunFinished'
  | 'whenFolderFree'
  | 'sendWorkflowTurn'
  | 'stopActive'
  | 'finished'
  | 'snapshot'
>;

export async function workflowAdvice<T>(
  sessions: AdviceSessions,
  run: WorkflowRun,
  title: string,
  text: string,
  outputSchema: Record<string, unknown>,
  schema: z.ZodType<T>,
  signal: AbortSignal,
  authorStarted?: (runId: string) => void,
): Promise<T | null> {
  signal.throwIfAborted();
  const origin = run.sessionId ? sessions.snapshot(run.sessionId) : undefined;
  const effort =
    origin?.provider === run.gateProvider && origin.model === run.gateModel
      ? (origin.effort ?? undefined)
      : undefined;
  if (authorStarted && !origin) return null;
  const session = (authorStarted ? origin : undefined) ?? sessions.create(
    {
      title: `${run.workflow.name} / ${title}`.slice(0, 100),
      provider: run.gateProvider,
      model: run.gateModel,
      effort,
      mode: 'read-only',
      directory: run.directory,
    },
    { origin: { kind: 'workflow', runId: run.id } },
  );
  let sent = false;
  const wait = new AbortController();
  const stop = () => sent &&
    sessions.stopActive(
      session.id,
      signal.reason === 'shutdown' ? 'host-shutdown' : undefined,
    );
  let resolve!: (event: RunFinished) => void;
  const finished = new Promise<RunFinished>(complete => {
    resolve = complete;
  });
  const release = sessions.onRunFinished(event => {
    if (sent && event.sessionId === session.id) resolve(event);
  });
  signal.addEventListener('abort', stop, { once: true });
  try {
    const messageId = randomUUID();
    for (;;) {
      await sessions.whenFolderFree(run.directory, 'read', signal);
      signal.throwIfAborted();
      if (
        sessions.sendWorkflowTurn({
          sessionId: session.id,
          messageId,
          text,
          outputSchema,
          readOnly: true,
          ephemeral: !authorStarted,
          instructionsOnly: true,
          resultless: true,
        }) === 'sent'
      ) {
        sent = true;
        const runId = sessions.snapshot(session.id)?.runId;
        if (runId) authorStarted?.(runId);
        break;
      }
      await delay(50, undefined, { signal });
    }
    const event = await Promise.race([
      finished,
      delay(2 ** 30, null, { signal: AbortSignal.any([signal, wait.signal]), ref: false }),
    ]);
    if (!event) return null;
    const outcome = await sessions.finished(session.id, event.runId);
    signal.throwIfAborted();
    if (outcome.state !== 'completed') return null;
    const parsed = schema.safeParse(outcome.structured);
    return parsed.success ? parsed.data : null;
  } finally {
    wait.abort();
    signal.removeEventListener('abort', stop);
    release();
  }
}
