import {
  isWorkflowChildTemplate,
  providerSchema,
  providerModelEffortOptions,
  providerModelMatches,
  type DefinitionIssue,
  type WorkflowChildSession,
} from '@nesvo/contracts';
import { readProviderModelCatalog } from '../providers/model-catalog';

export async function childModelIssues(
  { provider: declared, model, effort }: WorkflowChildSession,
  path: string,
  signal: AbortSignal,
  expanded = false,
): Promise<DefinitionIssue[]> {
  const provider = providerSchema.safeParse(declared).data;
  if (!provider) return [];
  const literalModel = expanded || !isWorkflowChildTemplate(model);
  const literalEffort =
    effort && (expanded || !isWorkflowChildTemplate(effort));
  if ((!literalModel || model === 'default') && !literalEffort) return [];
  const issue = (
    message: string,
    severity: DefinitionIssue['severity'] = 'error',
  ): DefinitionIssue => ({
    message,
    severity,
    path,
    line: null,
  });
  const catalog = await readProviderModelCatalog(provider, signal);
  signal.throwIfAborted();
  if (!catalog.modelsCheckedAt)
    return [
      issue(
        `${provider} model catalog is unavailable on this computer. Model and effort could not be verified.`,
        'warning',
      ),
    ];
  if (
    literalModel &&
    model !== 'default' &&
    !catalog.models.some(entry => providerModelMatches(entry, model))
  )
    return [
      issue(
        `${provider} does not report the model "${model}" on this computer.`,
      ),
    ];
  if (literalEffort) {
    const options = literalModel
      ? providerModelEffortOptions(catalog, model)
      : catalog.models.flatMap(
          entry => providerModelEffortOptions(catalog, entry.id) ?? [],
        );
    if (options && !options.some(option => option.id === effort))
      return [
        issue(
          literalModel
            ? `${provider} does not offer the "${effort}" effort for "${model}" on this computer.`
            : `${provider} does not report the "${effort}" effort for any model on this computer.`,
        ),
      ];
  }
  return [];
}
