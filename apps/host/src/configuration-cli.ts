import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  configurationAreaSchema,
  configurationCommandSchema,
  runtimeCommandSchema,
  runtimeOperationSchemas,
  configurationFileAreaSchema,
  configurationFrameLimit,
  configurationGrantAreaSchema,
  configurationOperatorCommandSchema,
  configurationRecordAreaSchema,
  configurationStatusSchema,
  configurationTargetSchema,
  configurationVerbSchema,
  type ConfigurationCommand,
  type ConfigurationResult,
} from '@nesvo/contracts';
import {
  configurationCoverage,
  configurationCoverageCommands,
} from './configuration-coverage';
import {
  configurationCommandFeatureArea,
  experimentalMarkerLine,
  featureAreaListing,
  withExperimentalMarker,
} from './feature-maturity-marker';
import {
  createConfigurationClient,
  createOperatorClient,
  InboxClientError,
  readSmallInboxFile,
} from './external-inbox-client';

export const configurationUsage = `Configuration (device token in NESVO_CONFIG_TOKEN or NESVO_CONFIG_CONFIG):
  nesvo config capabilities
  nesvo config coverage
  nesvo config features
  nesvo config list <area> [--project <root>] [--cursor <cursor>]
  nesvo config get <area> <target> [--project <root>]
  nesvo config propose <area> <target> --op <create|update|delete>
    --base <absent|hash|revision> [--action-id <uuid>] [--project <root>]
    [--input-file <path>]
  nesvo config apply <area> <target> (same options as propose)
  nesvo config status <id>
  nesvo config history [--area <area>] [--status <status>] [--after <cursor>]
  nesvo config undo <change id> --revision <number> [--action-id <uuid>]
  nesvo config decisions
  nesvo config runtime <operation> [--input-file <path>]
  nesvo config decide gate <run id>/<step id> --decision <accept|reject|fix>
  nesvo config decide inbox <item id> --decision <approve|decline|answer|dismiss>
    [--option <label>] [--action-id <uuid>]
  nesvo config decide approval <session id>/<run id>/<request id>
    --decision <accept|decline> [--fingerprint <hash>] [--action-id <uuid>]

  Targets: a key for settings, computer, defaults, appearance, launch-policy
  and setup-profile; an ID for session-groups, budgets, automations and
  watchers; a session ID for external-wake; <session id>/<key> for
  session-settings; <subject>/<id> for authority (a bare ID is session-mode);
  a name for inbox-rules, workflows, steps, lessons and gate-rules.
  Drafts are JSON from stdin or --input-file. apply without a direct apply grant
  saves a preview for the owner and names the grant that would apply it.
  features lists feature areas and their maturity. Desktop visibility of
  experimental areas is the settings target experimental-features. Output for
  an experimental area carries an experimental field.

Local operator (run on the computer that owns the Nesvo data directory):
  nesvo config device list
  nesvo config device enroll --name <name> --grant <spec>... [--yes]
  nesvo config device grant <device id> --grant <spec>... [--yes]
  nesvo config device revoke <device id>

  A grant spec is <area>=<verbs>[+direct][@<project root>], for example
  all=read,propose,apply+direct or decisions=read,apply. Areas: ${configurationGrantAreaSchema.options.join(', ')}.
  --yes confirms grants with direct apply, decisions, runtime, authority or all areas.
  Device commands accept --data-dir <host directory> (default NESVO_DATA_DIR).

Configuration commands accept --computer <id> and --json.

Runtime operations:
  ${Object.keys(runtimeOperationSchemas)
    .map(name => `nesvo config runtime ${name}`)
    .join('\n  ')}
`;

const options = {
  computer: { type: 'string' },
  project: { type: 'string' },
  cursor: { type: 'string' },
  json: { type: 'boolean' },
  op: { type: 'string' },
  'action-id': { type: 'string' },
  base: { type: 'string' },
  'input-file': { type: 'string' },
  area: { type: 'string' },
  status: { type: 'string' },
  after: { type: 'string' },
  revision: { type: 'string' },
  decision: { type: 'string' },
  option: { type: 'string' },
  fingerprint: { type: 'string' },
  name: { type: 'string' },
  grant: { type: 'string', multiple: true },
  yes: { type: 'boolean' },
  'data-dir': { type: 'string' },
} as const;

const allowed: Record<string, string[]> = {
  capabilities: [],
  coverage: [],
  features: [],
  status: [],
  decisions: [],
  runtime: ['input-file'],
  list: ['project', 'cursor'],
  get: ['project'],
  propose: ['project', 'op', 'action-id', 'base', 'input-file'],
  apply: ['project', 'op', 'action-id', 'base', 'input-file'],
  history: ['area', 'status', 'after'],
  undo: ['revision', 'action-id'],
  decide: ['decision', 'option', 'fingerprint', 'action-id'],
  device: ['name', 'grant', 'yes', 'data-dir'],
};

const invalid = (detail = 'Check the configuration command.') =>
  new InboxClientError(`${detail} Run nesvo --help for usage.`);

function baseVersion(value?: string) {
  if (value === 'absent') return { type: 'absent' };
  if (value && /^[a-f0-9]{64}$/.test(value))
    return { type: 'hash', hash: value };
  if (value && /^\d+$/.test(value))
    return { type: 'revision', revision: Number(value) };
  throw invalid('Use --base absent, a 64-character hash or a revision.');
}

async function readDraft(file?: string) {
  if (file)
    return JSON.parse(await readSmallInboxFile(file, configurationFrameLimit));
  if (process.stdin.isTTY) throw invalid('Supply a JSON draft on stdin.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > configurationFrameLimit) throw invalid();
    chunks.push(buffer);
  }
  return JSON.parse(
    new TextDecoder('utf8', { fatal: true }).decode(Buffer.concat(chunks)),
  );
}

function parseTarget(area?: string, name?: string, project?: string) {
  const file = configurationFileAreaSchema.safeParse(area).success;
  if (!file && project) throw invalid('--project applies to file areas.');
  const separator = name?.indexOf('/') ?? -1;
  return configurationTargetSchema.parse(
    file
      ? {
          area,
          name,
          scope: project
            ? { kind: 'project', root: project }
            : { kind: 'global' },
        }
      : area === 'authority'
        ? {
            area,
            subject: separator < 0 ? 'session-mode' : name?.slice(0, separator),
            id: separator < 0 ? name : name?.slice(separator + 1),
          }
        : area === 'session-settings'
          ? {
              area,
              id: name?.slice(0, separator),
              key: name?.slice(separator + 1),
            }
          : configurationRecordAreaSchema.safeParse(area).success
            ? { area, id: name }
            : { area, key: name },
  );
}

export function parseGrantSpec(spec: string) {
  const match =
    /^([a-z-]+)=([a-z,]+?)(\+direct)?(?:@(.+))?$/.exec(spec.trim()) ?? [];
  const [, area, verbs, direct, project] = match;
  const parsedArea = configurationGrantAreaSchema.safeParse(area);
  const parsedVerbs = (verbs ?? '')
    .split(',')
    .map(verb => configurationVerbSchema.safeParse(verb));
  if (!parsedArea.success || parsedVerbs.some(verb => !verb.success))
    throw invalid(`Check the grant ${spec}.`);
  return {
    area: parsedArea.data,
    verbs: [...new Set(parsedVerbs.map(verb => verb.data!))],
    global: !project,
    projects: project ? [project] : [],
    direct: !!direct,
  };
}

const localDirectory = (value?: string) => {
  if (value) return value;
  if (process.env.NESVO_DATA_DIR) return process.env.NESVO_DATA_DIR;
  const home = homedir();
  const support =
    process.platform === 'darwin'
      ? join(home, 'Library', 'Application Support')
      : process.platform === 'win32'
        ? (process.env.APPDATA ?? join(home, 'AppData', 'Roaming'))
        : (process.env.XDG_CONFIG_HOME ?? join(home, '.config'));
  return join(support, 'Nesvo', 'host');
};

async function runDevice(
  values: Record<string, unknown>,
  positionals: string[],
): Promise<ConfigurationResult> {
  const [action, deviceId, ...extra] = positionals;
  if (extra.length) throw invalid();
  const grants = ((values.grant as string[] | undefined) ?? []).map(
    parseGrantSpec,
  );
  const confirmed = values.yes === true;
  const command = configurationOperatorCommandSchema.parse(
    action === 'list' && !deviceId
      ? { operation: 'devices' }
      : action === 'enroll' && !deviceId
        ? {
            operation: 'enroll',
            input: { name: values.name, grants, confirmed },
          }
        : action === 'grant'
          ? { operation: 'grant', input: { deviceId, grants, confirmed } }
          : action === 'revoke'
            ? { operation: 'revoke', deviceId }
            : (() => {
                throw invalid('Use device list, enroll, grant or revoke.');
              })(),
  );
  const client = await createOperatorClient(
    localDirectory(values['data-dir'] as string | undefined),
  );
  return client(command);
}

function commandFor(
  operation: string | undefined,
  rest: string[],
  values: Record<string, unknown>,
): ConfigurationCommand | Promise<ConfigurationCommand> {
  const [area, name] = rest;
  const actionId = (values['action-id'] as string | undefined) ?? randomUUID();
  switch (operation) {
    case 'runtime':
      if (rest.length !== 1) throw invalid('Name a runtime operation.');
      return readDraft(values['input-file'] as string | undefined).then(
        draft => {
          if (typeof draft !== 'object' || !draft || Array.isArray(draft))
            throw invalid('Enter a JSON object for the runtime request.');
          return {
            operation,
            command: runtimeCommandSchema.parse({ ...draft, kind: area }),
          };
        },
      );
    case 'capabilities':
    case 'decisions':
      if (rest.length) throw invalid();
      return { operation };
    case 'status':
      if (rest.length !== 1) throw invalid();
      return { operation, id: area! };
    case 'list':
      if (rest.length !== 1) throw invalid();
      return configurationCommandSchema.parse({
        operation,
        input: { area, project: values.project, cursor: values.cursor },
      });
    case 'get':
      if (rest.length !== 2) throw invalid();
      return {
        operation,
        target: parseTarget(area, name, values.project as string | undefined),
      };
    case 'propose':
    case 'apply': {
      if (rest.length !== 2) throw invalid();
      const target = parseTarget(
        area,
        name,
        values.project as string | undefined,
      );
      return (async () =>
        configurationCommandSchema.parse({
          operation,
          mutation: {
            target,
            actionId,
            operation: values.op,
            baseVersion: baseVersion(values.base as string | undefined),
            draft:
              values.op === 'delete' && !values['input-file']
                ? null
                : await readDraft(values['input-file'] as string | undefined),
          },
        }))();
    }
    case 'history':
      if (rest.length) throw invalid();
      return configurationCommandSchema.parse({
        operation,
        input: {
          area: values.area
            ? configurationAreaSchema.parse(values.area)
            : undefined,
          status: values.status
            ? configurationStatusSchema.parse(values.status)
            : undefined,
          after: values.after ? Number(values.after) : undefined,
        },
      });
    case 'undo':
      if (rest.length !== 1 || !/^\d+$/.test(String(values.revision ?? '')))
        throw invalid('Use undo <change id> --revision <number>.');
      return configurationCommandSchema.parse({
        operation,
        input: { id: area, revision: Number(values.revision), actionId },
      });
    case 'decide': {
      if (rest.length !== 2) throw invalid();
      if (area === 'inbox')
        return configurationCommandSchema.parse({
          operation,
          answer: {
            kind: 'inbox-item',
            actionId,
            itemId: name,
            decision: values.decision,
            option: values.option,
          },
        });
      if (area === 'gate') {
        const [runId, stepId, ...extra] = (name ?? '').split('/');
        if (extra.length) throw invalid();
        return configurationCommandSchema.parse({
          operation,
          answer: {
            kind: 'workflow-gate',
            actionId,
            runId,
            stepId,
            decision: values.decision,
          },
        });
      }
      const [sessionId, runId, ...request] = (name ?? '').split('/');
      if (area !== 'approval' || !request.length)
        throw invalid(
          'Use decide inbox <item id> or decide approval <session>/<run>/<request>.',
        );
      return configurationCommandSchema.parse({
        operation,
        answer: {
          kind: 'operation-approval',
          actionId,
          sessionId,
          runId,
          requestId: request.join('/'),
          decision: values.decision,
          fingerprint: values.fingerprint,
        },
      });
    }
  }
  throw invalid();
}

export async function runConfigurationCli(args: string[]) {
  const write = (value: unknown) =>
    process.stdout.write(
      JSON.stringify(value, null, args.includes('--json') ? undefined : 2) +
        '\n',
    );
  try {
    const {
      values,
      positionals: [operation, ...rest],
    } = parseArgs({ args, options, allowPositionals: true });
    const permitted = ['computer', 'json', ...(allowed[operation ?? ''] ?? [])];
    if (!Object.keys(values).every(key => permitted.includes(key)))
      throw invalid(`Unsupported option for config ${operation ?? ''}.`);
    if (operation === 'coverage') {
      if (rest.length) throw invalid();
      write({
        ok: true,
        kind: 'coverage',
        areas: configurationCoverage,
        commands: configurationCoverageCommands,
      });
      return 0;
    }
    if (operation === 'features') {
      if (rest.length) throw invalid();
      write(featureAreaListing());
      return 0;
    }
    if (operation === 'device') {
      if (values.computer)
        throw invalid('Device commands run on the computer that owns them.');
      const result = await runDevice(values, rest);
      write(result);
      return result.ok ? 0 : 3;
    }
    const command = await commandFor(operation, rest, values);
    const client = await createConfigurationClient(
      process.env,
      values.computer,
    );
    const parsed = configurationCommandSchema.parse(command);
    const result = await client(parsed);
    const area = configurationCommandFeatureArea(parsed);
    write(withExperimentalMarker(result, area));
    if (!args.includes('--json'))
      process.stderr.write(experimentalMarkerLine(area));
    return result.ok ? 0 : 3;
  } catch (error) {
    const detail =
      error instanceof InboxClientError
        ? error
        : invalid(
            error instanceof SyntaxError
              ? 'The draft is not valid JSON.'
              : 'Check the configuration command.',
          );
    if (args.includes('--json'))
      write({
        ok: false,
        code: detail.code,
        message: detail.message,
        issues: [],
      });
    else process.stderr.write(detail.message + '\n');
    return 3;
  }
}
