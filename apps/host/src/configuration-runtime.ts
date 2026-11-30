import { managerImportSources } from '@nesvo/contracts';
import type {
  RuntimeCommand,
  ScheduledJob,
  WorkflowRun,
  WorkflowStepRecord,
} from '@nesvo/contracts';
import type {
  DecisionAttempt,
  LoopbackRequest,
  LoopbackSubmit,
} from './autonomy/loopback';
import {
  ScheduledJobError,
  type ScheduledJobService,
} from './scheduled-jobs/service';
import { SessionError, type SessionService } from './sessions/service';
import { ownerActor } from './sessions/stages';
import {
  ConfigurationRefusal,
  type ConfigurationPrincipal,
} from './workflows/configuration-changes';
import type { SetupProfileService } from './setup-profile-service';
import { WorkflowRunError } from './workflows/runner';

type RuntimePorts = {
  submit: LoopbackSubmit;
  setupProfile: Pick<SetupProfileService, 'apply' | 'inspect'>;
  sessions: Pick<SessionService, 'list' | 'snapshot' | 'decideSessionPlan'>;
  automation: Pick<ScheduledJobService, 'list' | 'runNow'>;
  workflow: {
    get: (id: string) => WorkflowRun | undefined;
    stop: (id: string) => WorkflowRun;
  };
};

const scheduledJobSummary = (job: ScheduledJob) => ({
  id: job.id,
  revision: job.revision,
  name: job.name,
  mode: job.mode,
  active: job.active,
  pendingStart: job.pendingStart,
});

const workflowSummary = (run: WorkflowRun) => ({
  id: run.id,
  revision: run.revision,
  workflow: { name: run.workflow.name },
  specTitle: run.specTitle,
  sessionId: run.sessionId,
  status: run.status,
  phase: run.phase,
  attention: run.attention,
  awaitingFullAccess: run.awaitingFullAccess,
  updatedAt: run.updatedAt,
  finishedAt: run.finishedAt,
});

const stepSummary = (step: WorkflowStepRecord) => ({
  id: step.id,
  index: step.index,
  name: step.name,
  state: step.state,
  revision: step.revision,
  sessionId: step.sessionId,
  reviewId: step.reviewId,
  reviewVersion: step.reviewVersion,
  decision: step.decision,
  decisionForm: step.decisionForm,
  recommendation: step.recommendation?.reason,
  result: step.result && {
    status: step.result.status,
    summary: step.result.summary,
    attempts: step.result.attempts?.map(({ attempt, status, summary }) => ({
      attempt,
      status,
      summary: summary.slice(0, 200),
    })),
  },
});

export function configurationRuntime(ports: RuntimePorts) {
  const call = async (request: LoopbackRequest, attempt?: DecisionAttempt) => {
    const reply = await ports.submit(request, attempt);
    switch (reply.type) {
      case 'manager-import-catalog':
        return reply.catalog;
      case 'manager-import-result':
        return reply.result;
      case 'terminal-environment':
        return reply.diagnostics;
      case 'terminal-environment-probe':
        return reply.probe;
      case 'branch-leases':
        return reply.leases.map(({ repository, branch, owner }) => ({
          repository,
          branch,
          owner,
        }));
      case 'workflow-runs':
        return { ...reply.page, runs: reply.page.runs.map(workflowSummary) };
      case 'scheduled-job-runs':
        return reply.page;
      case 'workflow-run':
        return workflowSummary(reply.run);
      case 'scheduled-job':
        return scheduledJobSummary(reply.scheduledJob);
      case 'session':
        return { id: reply.session.id, status: reply.session.status };
      case 'error':
        throw new ConfigurationRefusal(
          reply.code === 'busy' ? 'busy' : 'invalid-request',
          reply.message?.slice(0, 400) ?? 'The runtime request was refused.',
        );
      default:
        throw new ConfigurationRefusal(
          'unavailable',
          'The host returned an unexpected runtime reply.',
        );
    }
  };

  const execute = async (
    command: RuntimeCommand,
    deviceId: string,
    principal: ConfigurationPrincipal,
  ) => {
    switch (command.kind) {
      case 'manager-import-sources':
        return managerImportSources;
      case 'manager-import-list':
        return call({ method: 'list-manager-import', input: command.input });
      case 'manager-import-adopt':
        return call({
          method: 'adopt-manager-import',
          input: { ...command.input, requestId: command.actionId },
        });
      case 'profile-inspect':
        principal.authorize('read', {
          area: 'setup-profile',
          key: 'selection',
        });
        return { review: ports.setupProfile.inspect(command.input.file) };
      case 'profile-apply': {
        const result = await ports.setupProfile.apply(
          { ...command.input, action: 'apply', actionId: command.actionId },
          principal,
        );
        return {
          review: ports.setupProfile.inspect(command.input.file),
          receipt: result.receipt,
        };
      }
      case 'branch-lease-list':
        return call({ method: 'branch-leases', input: { action: 'list' } });
      case 'environment-read':
        return call({ method: 'read-terminal-environment' });
      case 'environment-refresh':
        return call({
          method: 'refresh-terminal-environment',
          input: { trigger: 'owner' },
        });
      case 'environment-probe':
        return call({
          method: 'probe-terminal-environment',
          input: command.input,
        });
      case 'workflow-list':
        return call({ method: 'list-workflow-runs', input: command.input });
      case 'workflow-get': {
        const { runId, offset, limit } = command.input;
        const reply = await ports.submit({
          method: 'get-workflow-run',
          input: { runId },
        });
        if (reply.type !== 'workflow-run-detail')
          throw new ConfigurationRefusal(
            'invalid-request',
            'The workflow run is unavailable.',
          );
        const { run, steps, decisionRefusals } = reply.detail;
        return {
          run: workflowSummary(run),
          steps: steps.slice(offset, offset + limit).map(stepSummary),
          decisionRefusals,
          nextOffset: offset + limit < steps.length ? offset + limit : null,
        };
      }
      case 'workflow-start':
        return call({ method: 'start-workflow-task', input: command.input });
      case 'workflow-stop': {
        const run = ports.workflow.get(command.input.runId);
        if (!run || run.revision !== command.revision)
          throw new ConfigurationRefusal(
            'conflict',
            'The workflow run changed. Read it again before stopping it.',
          );
        return workflowSummary(ports.workflow.stop(run.id));
      }
      case 'workflow-gate':
        return call(
          { method: 'decide-workflow-gate', input: command.input },
          {
            id: command.actionId,
            actor: { kind: 'configuration-device', id: deviceId },
          },
        );
      case 'automation-list':
        return ports.automation.list().map(scheduledJobSummary);
      case 'automation-history':
        return call({
          method: 'list-scheduled-job-runs',
          input: command.input,
        });
      case 'automation-run': {
        const job = ports.automation
          .list()
          .find(item => item.id === command.input.id);
        if (!job || job.revision !== command.revision)
          throw new ConfigurationRefusal(
            'conflict',
            'The automation changed. Read it again before starting it.',
          );
        return ports.automation.runNow({
          id: job.id,
          requestId: command.actionId,
        });
      }
      case 'automation-decision':
        return call({
          method: 'decide-scheduled-job-start',
          input: command.input,
        });
      case 'session-decisions':
        return ports.sessions
          .list()
          .flatMap(session => {
            const plan =
              session.plan?.status === 'plan-ready' ? session.plan : null;
            const workers = session.delegations.filter(
              worker =>
                worker.runId === session.runId &&
                (worker.status === 'pending' || worker.status === 'plan-ready'),
            );
            return plan || workers.length
              ? [
                  {
                    sessionId: session.id,
                    title: session.title,
                    plan: plan && {
                      ...plan,
                      text: plan.text?.slice(0, 3000) ?? null,
                    },
                    workers: workers.slice(0, 8).map(worker => ({
                      id: worker.id,
                      runId: worker.runId,
                      title: worker.title,
                      status: worker.status,
                      directory: worker.directory.slice(0, 500),
                      mode: worker.mode,
                      task: worker.task.slice(0, 1000),
                      plan: worker.plan?.slice(0, 1000) ?? null,
                      planRound: worker.planRound,
                    })),
                  },
                ]
              : [];
          })
          .slice(0, 8);
      case 'session-plan': {
        const { expectedPlanRound, ...input } = command.input;
        if (input.mode)
          throw new ConfigurationRefusal(
            'unauthorized',
            'Change the plan mode in the session before approving it through this device.',
          );
        const plan = ports.sessions.snapshot(input.sessionId)?.plan;
        if (
          !plan ||
          plan.id !== input.planId ||
          plan.round !== expectedPlanRound
        )
          throw new ConfigurationRefusal(
            'conflict',
            'The session plan changed. Read it again before deciding.',
          );
        const session = ports.sessions.decideSessionPlan(
          input,
          ownerActor('configuration-device'),
        );
        return { id: session.id, status: session.status };
      }
      case 'worker-request':
        return call({ method: 'decide-delegation', input: command.input });
      case 'worker-plan':
        return call({ method: 'decide-worker-plan', input: command.input });
    }
  };
  return async (
    command: RuntimeCommand,
    authorize: () => string,
    principal: ConfigurationPrincipal,
  ) => {
    const deviceId = authorize();
    try {
      return await execute(command, deviceId, {
        ...principal,
        authorize: (verb, target) => {
          authorize();
          principal.authorize(verb, target);
        },
      });
    } catch (error) {
      if (
        error instanceof SessionError ||
        error instanceof WorkflowRunError ||
        error instanceof ScheduledJobError
      )
        throw new ConfigurationRefusal(
          error.code === 'busy' ? 'busy' : 'invalid-request',
          error.message.slice(0, 400),
        );
      throw error;
    }
  };
}
