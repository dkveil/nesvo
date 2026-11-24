import { parseArgs } from 'node:util';
import {
  autonomyCategories,
  autonomyCategorySchema,
  autonomyScopeLabels,
  autonomyScopeSchema,
  computerAutonomyLevelLabels,
  computerAutonomyLevelSchema,
  type AutonomyScope,
  type ComputerAutonomyInput,
  type ComputerAutonomyResult,
} from '@nesvo/contracts';
import { AutonomyClientError, runAutonomyCommand } from './client';

export const autonomyUsage = `  nesvo autonomy get
  nesvo autonomy set <ask|auto|full>
  nesvo autonomy override <ask|auto|full> [--category <id>]
    [--project <root> | --session <id> | --automation <id> | --workflow <name>]
  nesvo autonomy override remove <id>
  nesvo autonomy history [--limit <count>] [--category <id>]
  nesvo autonomy resolve-waiting
  nesvo autonomy apply-to-sessions
  nesvo autonomy categories

Autonomy commands run on this computer and accept --data-dir <local host directory> and --json.
`;

const options = {
  json: { type: 'boolean' },
  'data-dir': { type: 'string' },
  category: { type: 'string' },
  project: { type: 'string' },
  session: { type: 'string' },
  automation: { type: 'string' },
  workflow: { type: 'string' },
  limit: { type: 'string' },
} as const;

const invalid = () =>
  new AutonomyClientError(
    'Check the autonomy command. Run nesvo --help for usage.',
  );

const scopeText = (scope: AutonomyScope) =>
  scope.kind === 'computer'
    ? autonomyScopeLabels.computer
    : `${autonomyScopeLabels[scope.kind]} ${
        scope.kind === 'project'
          ? scope.root
          : scope.kind === 'workflow'
            ? scope.name
            : scope.kind === 'automation'
              ? scope.automationId
              : scope.sessionId
      }`;

function describe(result: ComputerAutonomyResult) {
  const { autonomy } = result;
  const lines = [
    `Autonomy: ${computerAutonomyLevelLabels[autonomy.level]}`,
    ...autonomy.overrides.map(
      item =>
        `  ${item.id} ${scopeText(item.scope)}, ${item.category ?? 'every category'}: ${computerAutonomyLevelLabels[item.level]}`,
    ),
    ...autonomy.notes.map(note => `  Note: ${note.message} (${note.source})`),
    `Resolved automatically today: ${autonomy.resolvedToday}`,
    ...(autonomy.notDeliveredToday
      ? [`Not delivered today: ${autonomy.notDeliveredToday}`]
      : []),
  ];
  if (autonomy.waiting) lines.push(`Waiting for you: ${autonomy.waiting}`);
  if (result.resolved != null) lines.push(`Resolved now: ${result.resolved}`);
  for (const session of result.sessions ?? [])
    lines.push(
      `  ${session.title}: ${session.mode ?? `unchanged (${session.reason})`}`,
    );
  for (const item of result.history ?? [])
    lines.push(
      `  ${item.createdAt} ${item.category} ${item.level} ${item.status}: ${item.summary} -> ${item.answer}`,
    );
  return lines.join('\n') + '\n';
}

export async function runAutonomyCli(args: string[]) {
  const json = args.includes('--json');
  try {
    const {
      values,
      positionals: [operation, first, second, ...extra],
    } = parseArgs({ args, options, allowPositionals: true });
    if (extra.length) throw invalid();
    if (operation === 'categories' && !first) {
      process.stdout.write(
        json
          ? JSON.stringify(autonomyCategories) + '\n'
          : autonomyCategories
              .map(
                item =>
                  `${item.id}: ${item.label}. ${item.description} Answer: ${item.answer}.\n`,
              )
              .join(''),
      );
      return 0;
    }
    const scopes = [
      values.project && { kind: 'project', root: values.project },
      values.session && { kind: 'session', sessionId: values.session },
      values.automation && {
        kind: 'automation',
        automationId: values.automation,
      },
      values.workflow && { kind: 'workflow', name: values.workflow },
    ].filter(Boolean);
    let input: ComputerAutonomyInput;
    if (operation === 'get' && !first) input = { action: 'read' };
    else if (operation === 'set' && first && !second)
      input = {
        action: 'set-level',
        level: computerAutonomyLevelSchema.parse(first),
      };
    else if (operation === 'override' && first === 'remove' && second)
      input = { action: 'remove-override', id: second };
    else if (operation === 'override' && first && !second && scopes.length < 2)
      input = {
        action: 'set-override',
        level: computerAutonomyLevelSchema.parse(first),
        category: values.category
          ? autonomyCategorySchema.parse(values.category)
          : null,
        scope: autonomyScopeSchema.parse(scopes[0] ?? { kind: 'computer' }),
      };
    else if (operation === 'history' && !first)
      input = {
        action: 'history',
        limit: values.limit ? Number(values.limit) : 50,
        ...(values.category
          ? { category: autonomyCategorySchema.parse(values.category) }
          : {}),
      };
    else if (
      (operation === 'resolve-waiting' || operation === 'apply-to-sessions') &&
      !first
    )
      input = { action: operation };
    else throw invalid();
    const result = await runAutonomyCommand(process.env, input, {
      dataDirectory: values['data-dir'],
      source: 'cli',
    });
    process.stdout.write(
      json ? JSON.stringify(result) + '\n' : describe(result),
    );
    return 0;
  } catch (error) {
    const detail =
      error instanceof AutonomyClientError
        ? { code: error.code, message: error.message }
        : {
            code: 'invalid-request',
            message: 'Check the autonomy command. Run nesvo --help for usage.',
          };
    if (json) process.stdout.write(JSON.stringify({ error: detail }) + '\n');
    else process.stderr.write(detail.message + '\n');
    return 3;
  }
}
