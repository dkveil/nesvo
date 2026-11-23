import type { StepExecutor, StepOutcome } from '../runner';
import { outcomeSummary, runShellStep, shellResult, succeeded } from './command';
import { NO_OUTPUTS, parseStepOutputs } from './outputs';

export const actionExecutor: StepExecutor = async (
  execution,
): Promise<StepOutcome> => {
  const run = await runShellStep(execution);
  if (!run) return { kind: 'interrupted' };
  const parsed = run.process
    ? parseStepOutputs(run.process.stdout, run.secrets)
    : NO_OUTPUTS;
  const done = succeeded(run);
  return {
    kind: 'result',
    result: shellResult(
      execution,
      run,
      done ? 'done' : 'error',
      outcomeSummary(
        run,
        execution.definition.timeout,
        parsed.note ? [parsed.note] : [],
      ),
      parsed.outputs,
    ),
  };
};
