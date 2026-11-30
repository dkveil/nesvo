import { HUMAN_ONLY } from './workflows/gates';
import {
  configurationDeviceSchema,
  configurationFileAreaSchema,
  configurationFrameLimit,
  configurationLimits,
  configurationOperatorRequestSchema,
  configurationRequestSchema,
  configurationRevision,
  externalInboxLimits,
  type ConfigurationArea,
  type ConfigurationAuthoritySubject,
  type ConfigurationDecisionAnswer,
  type ConfigurationDecisionReceipt,
  type ConfigurationDevice,
  type ConfigurationEnroll,
  type ConfigurationError,
  type ConfigurationGrant,
  type ConfigurationGrantArea,
  type ConfigurationHistoryInput,
  type ConfigurationListInput,
  type ConfigurationOperatorCommand,
  type ConfigurationPendingDecision,
  type ConfigurationResult,
  type ConfigurationTarget,
  type RuntimeCommand,
} from '@nesvo/contracts';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { checkForSeam, runForSeam, type SeamDecision } from './autonomy/seam';
import { lstatSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isAbsolute } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { configurationEndpoint } from './external-inbox-endpoint';
import { listenForDeviceRequests } from './external-inbox';
import {
  configurationHash,
  configurationText,
  ConfigurationRefusal,
  type ConfigurationChanges,
  type ConfigurationPrincipal,
  type ConfigurationVerb,
} from './workflows/configuration-changes';
import {
  grantMessage,
  requiredGrant,
  resolveConfigurationDecision,
} from './configuration-decision';

export const operatorEndpointFile = 'configuration-operator.json';
export const operatorProofFolder = 'configuration-operator-proofs';
const operatorProofLifetimeMs = 60_000;
const maxDeviceRequests = 60;
const maxDeviceMutations = 12;
const maxHostRequests = 300;

type Activity = { expires: number; reads: number; mutations: number };
type TargetCatalog = (
  area: ConfigurationArea,
  project: string | undefined,
  signal: AbortSignal,
) => Promise<ConfigurationTarget[]>;

export type ConfigurationPendingDecisions = {
  list: () => ConfigurationPendingDecision[];
  answer: (
    answer: ConfigurationDecisionAnswer,
    device: ConfigurationDevice,
  ) => Promise<{ subject: string; answer: string }>;
};

type RuntimeControl = (
  command: RuntimeCommand,
  authorize: () => string,
  principal: ConfigurationPrincipal,
) => Promise<unknown>;

function fromRow(row: Record<string, unknown>): ConfigurationDevice {
  return configurationDeviceSchema.parse({
    ...row,
    grants: JSON.parse(String(row.grants)),
  });
}

function scopeFor(target: ConfigurationTarget): string | undefined {
  return 'scope' in target && target.scope.kind === 'project'
    ? target.scope.root
    : undefined;
}

function hasGrant(
  device: Pick<ConfigurationDevice, 'grants'>,
  verb: ConfigurationVerb,
  area: ConfigurationGrantArea,
  project?: string,
) {
  return device.grants.some(
    grant =>
      grant.verbs.includes(verb) &&
      ((grant.area === 'all' && grant.global && area !== 'runtime') ||
        (grant.area === area &&
          (project === undefined
            ? grant.global
            : grant.projects.includes(project)))),
  );
}

function grantRisk(grants: readonly ConfigurationGrant[]) {
  return grants.some(
    grant =>
      grant.direct ||
      grant.area === 'all' ||
      grant.area === 'decisions' ||
      grant.area === 'runtime' ||
      grant.area === 'authority',
  )
    ? ('authority' as const)
    : ('review' as const);
}

export function configurationFailure(error: unknown): ConfigurationError {
  if (error instanceof ConfigurationRefusal)
    return {
      ok: false,
      code: error.code,
      message: error.message,
      issues: error.issues,
    };
  return {
    ok: false,
    code: 'unavailable',
    message: 'The configuration is unavailable.',
    issues: [],
  };
}

export class ConfigurationDevices {
  private readonly activity = new Map<string, Activity>();
  private hostActivity: Activity = { expires: 0, reads: 0, mutations: 0 };

  constructor(
    private readonly database: DatabaseSync,
    private readonly changes: ConfigurationChanges,
    private readonly instanceId: string,
    private readonly supported: readonly ConfigurationArea[],
    private readonly directTargets: readonly ConfigurationTarget[],
    private readonly catalog: TargetCatalog,
    private readonly resolveProject: (
      path: string,
      signal: AbortSignal,
    ) => Promise<string>,
    private readonly authoritySubjects: readonly ConfigurationAuthoritySubject[],
    private readonly decisions?: ConfigurationPendingDecisions,
    private readonly dataDirectory?: string,
    private readonly runtime?: RuntimeControl,
  ) {}

  list() {
    return this.database
      .prepare(
        `
      SELECT id, name, created_at AS createdAt, grants FROM configuration_devices
      ORDER BY created_at, id
    `,
      )
      .all()
      .map(fromRow);
  }

  private device(id: string) {
    const row = this.database
      .prepare(
        `
      SELECT id, name, created_at AS createdAt, grants FROM configuration_devices WHERE id = ?
    `,
      )
      .get(id);
    return row ? fromRow(row) : null;
  }

  private async checkedGrants(
    grants: ConfigurationEnroll['grants'],
    signal: AbortSignal,
  ) {
    const checked = [];
    for (const grant of grants) {
      const projects = [];
      if (
        grant.area !== 'all' &&
        grant.area !== 'decisions' &&
        grant.area !== 'runtime' &&
        !this.supported.includes(grant.area)
      )
        throw new ConfigurationRefusal(
          'unsupported',
          'This computer does not support the requested area.',
        );
      if (grant.area === 'decisions' && !this.decisions)
        throw new ConfigurationRefusal(
          'unsupported',
          'This computer does not offer pending decisions to devices.',
        );
      if (grant.area === 'runtime' && !this.runtime)
        throw new ConfigurationRefusal(
          'unsupported',
          'This computer does not offer runtime control to devices.',
        );
      for (const project of grant.projects) {
        if (
          !configurationFileAreaSchema.safeParse(grant.area).success ||
          !isAbsolute(project)
        )
          throw new ConfigurationRefusal(
            'invalid-request',
            'Choose a supported absolute project folder.',
          );
        projects.push(await this.resolveProject(project, signal));
      }
      checked.push({
        ...grant,
        projects: [...new Set(projects)],
        verbs: [...new Set(grant.verbs)],
      });
    }
    return checked;
  }

  private async writeGrants(
    device: Pick<ConfigurationDevice, 'id' | 'name' | 'grants'>,
    confirmed: boolean,
    signal: AbortSignal,
    write: () => void,
  ) {
    signal.throwIfAborted();
    if (confirmed || grantRisk(device.grants) !== 'authority') {
      write();
      return;
    }
    let failure: unknown;
    const result = await runForSeam(
      {
        category: 'device-grant',
        key: `device-grant/${device.id}/${randomUUID()}`,
        summary: `Approved grants for ${device.name}`,
        risk: 'escalated',
      },
      async () => {
        try {
          write();
          return null;
        } catch (error) {
          failure = error;
          throw error;
        }
      },
    );
    if (result === 'failed') throw failure;
    if (result === 'ask')
      throw new ConfigurationRefusal(
        'review-required',
        'Confirm what this device will be able to do. Grants with direct apply, decisions, runtime or all areas need confirmation.',
      );
  }

  async enroll(input: ConfigurationEnroll, signal: AbortSignal) {
    if (configurationText(input.name) !== input.name)
      throw new ConfigurationRefusal(
        'invalid-request',
        'Choose a device name without credential-like text.',
      );
    const grants = await this.checkedGrants(input.grants, signal);
    if (this.list().length >= externalInboxLimits.devices)
      throw new ConfigurationRefusal(
        'pending-limit',
        'Revoke a configuration device before enrolling another.',
      );
    const device = {
      id: randomUUID(),
      name: input.name,
      createdAt: new Date().toISOString(),
      grants,
    };
    const token = `${this.instanceId}.${randomBytes(32).toString('base64url')}`;
    await this.writeGrants(device, input.confirmed, signal, () =>
      this.database
        .prepare(
          `
      INSERT INTO configuration_devices (id, name, created_at, token_hash, grants) VALUES (?, ?, ?, ?, ?)
    `,
        )
        .run(
          device.id,
          device.name,
          device.createdAt,
          configurationHash(token),
          JSON.stringify(grants),
        ),
    );
    return { device, token };
  }

  async setGrants(
    input: {
      deviceId: string;
      grants: ConfigurationEnroll['grants'];
      confirmed: boolean;
    },
    signal: AbortSignal,
  ) {
    const device = this.device(input.deviceId);
    if (!device)
      throw new ConfigurationRefusal(
        'unavailable',
        'The configuration device is unavailable.',
      );
    const grants = await this.checkedGrants(input.grants, signal);
    await this.writeGrants(
      { ...device, grants },
      input.confirmed,
      signal,
      () => {
        if (!this.device(device.id))
          throw new ConfigurationRefusal(
            'unavailable',
            'The configuration device is unavailable.',
          );
        this.database
          .prepare('UPDATE configuration_devices SET grants = ? WHERE id = ?')
          .run(JSON.stringify(grants), input.deviceId);
      },
    );
    return this.list();
  }

  revoke(id: string) {
    this.database
      .prepare('DELETE FROM configuration_devices WHERE id = ?')
      .run(id);
    this.activity.delete(id);
    return this.list();
  }

  canPropose(id: string, target: ConfigurationTarget) {
    const device = this.device(id);
    return (
      !!device && hasGrant(device, 'propose', target.area, scopeFor(target))
    );
  }

  async execute(
    raw: unknown,
    signal: AbortSignal,
    local = false,
  ): Promise<ConfigurationResult> {
    try {
      if (
        local &&
        raw &&
        typeof raw === 'object' &&
        Object.hasOwn(raw, 'operator') &&
        !Object.hasOwn(raw, 'token')
      )
        return await this.operator(raw, signal);
      const parsed = configurationRequestSchema.safeParse(raw);
      if (!parsed.success)
        throw new ConfigurationRefusal(
          'invalid-request',
          'The configuration request is invalid.',
        );
      const { token, command } = parsed.data;
      const select = this.database.prepare(`
        SELECT id, name, created_at AS createdAt, grants FROM configuration_devices WHERE token_hash = ?
      `);
      const fingerprint = configurationHash(token);
      const lookup = () => {
        const row = select.get(fingerprint);
        if (!row || signal.aborted || !token.startsWith(`${this.instanceId}.`))
          throw new ConfigurationRefusal(
            'unauthorized',
            'The configuration device grant is unavailable.',
          );
        return fromRow(row);
      };
      const device = lookup();
      const authorize = (
        verb: ConfigurationVerb,
        area: ConfigurationGrantArea,
        project?: string,
      ) => {
        if (
          area !== 'decisions' &&
          area !== 'runtime' &&
          area !== 'all' &&
          !this.supported.includes(area)
        )
          throw new ConfigurationRefusal(
            'unsupported',
            'This computer does not support the requested area.',
          );
        if (!hasGrant(lookup(), verb, area, project))
          throw new ConfigurationRefusal(
            'unauthorized',
            `The device needs a ${verb} grant for the ${area} area. The owner can grant it in Settings › Devices or with nesvo config device grant on that computer.`,
          );
      };
      const principal: ConfigurationPrincipal = {
        source: { kind: 'device', deviceId: device.id, name: device.name },
        authorize: (verb, target) =>
          authorize(verb, target.area, scopeFor(target)),
        resolve: (target, risk) =>
          resolveConfigurationDecision({
            category: 'configuration-change',
            scope: {
              area: target.area,
              project: scopeFor(target),
              grants: lookup().grants,
            },
            risk,
          }),
        hint: (target, risk) =>
          requiredGrant('configuration-change', target.area, risk),
      };
      this.limit(
        device.id,
        command.operation === 'propose' ||
          command.operation === 'apply' ||
          command.operation === 'undo' ||
          command.operation === 'decide' ||
          (command.operation === 'runtime' && 'actionId' in command.command),
      );
      switch (command.operation) {
        case 'capabilities':
          return {
            ok: true,
            kind: 'capabilities',
            capabilities: {
              instanceId: this.instanceId,
              revision: configurationRevision,
              grants: device.grants,
              directApply: this.directTargets.filter(target =>
                hasGrant(device, 'apply', target.area, scopeFor(target)),
              ),
              directAreas: device.grants.some(
                grant => grant.area === 'all' && grant.direct && grant.global,
              )
                ? ['all']
                : device.grants
                    .filter(
                      grant => grant.direct && grant.verbs.includes('apply'),
                    )
                    .map(grant => grant.area),
              decisions:
                !!this.decisions &&
                resolveConfigurationDecision({
                  category: 'pending-decision',
                  scope: { area: 'decisions', grants: device.grants },
                  risk: 'review',
                }) === 'allow',
              areas: [...this.supported],
              nameOnlyGroupRename: hasGrant(device, 'apply', 'session-groups'),
              authoritySubjects:
                this.supported.includes('authority') &&
                hasGrant(device, 'read', 'authority')
                  ? [...this.authoritySubjects]
                  : [],
            },
          };
        case 'list':
          authorize('read', command.input.area, command.input.project);
          return {
            ok: true,
            kind: 'list',
            page: await this.page(principal, command.input, signal),
          };
        case 'get':
          return {
            ok: true,
            kind: 'read',
            target: await this.changes.get(principal, command.target),
          };
        case 'apply':
        case 'propose':
          return {
            ok: true,
            kind: 'submission',
            ...(await this.changes.submit(
              principal,
              command.operation,
              command.mutation,
            )),
          };
        case 'status':
          return {
            ok: true,
            kind: 'receipt',
            receipt: this.changes.status(principal, command.id),
          };
        case 'history':
          return {
            ok: true,
            kind: 'history',
            page: this.history(device, command.input),
          };
        case 'undo':
          return {
            ok: true,
            kind: 'receipt',
            receipt: await this.changes.undo(
              { ...command.input, confirmAuthority: false },
              principal,
            ),
          };
        case 'decisions':
          authorize('read', 'decisions');
          return {
            ok: true,
            kind: 'decisions',
            decisions: this.requireDecisions().list().slice(0, 100),
          };
        case 'decide':
          return {
            ok: true,
            kind: 'decision',
            receipt: await this.decide(lookup, command.answer),
          };
        case 'runtime':
          return await this.controlRuntime(lookup, command.command, principal);
      }
    } catch (error) {
      return configurationFailure(error);
    }
  }

  private async controlRuntime(
    lookup: () => ConfigurationDevice,
    command: RuntimeCommand,
    principal: ConfigurationPrincipal,
  ): Promise<ConfigurationResult> {
    if (!this.runtime)
      throw new ConfigurationRefusal(
        'unsupported',
        'Runtime control is unavailable.',
      );
    if (command.kind === 'workflow-gate') {
      await this.runtime(command, () => lookup().id, principal);
      throw new ConfigurationRefusal('unauthorized', HUMAN_ONLY);
    }
    const actionId = 'actionId' in command ? command.actionId : undefined;
    const verb = actionId ? 'apply' : 'read';
    const authorize = () => {
      const device = lookup();
      if (!hasGrant(device, verb, 'runtime'))
        throw new ConfigurationRefusal(
          'unauthorized',
          `The device needs an explicit ${verb} grant for runtime control.`,
        );
      return device.id;
    };
    const deviceId = authorize();
    if (!actionId)
      return {
        ok: true,
        kind: 'runtime',
        result: await this.runtime(command, authorize, principal),
      };

    const fingerprint = configurationHash(JSON.stringify(command));
    const prior = this.database
      .prepare(
        'SELECT fingerprint, receipt FROM configuration_device_runtime_actions WHERE device_id = ? AND action_id = ?',
      )
      .get(deviceId, actionId);
    if (prior) {
      if (prior.fingerprint !== fingerprint)
        throw new ConfigurationRefusal(
          'conflict',
          'This action ID belongs to a different runtime request.',
        );
      if (!prior.receipt)
        throw new ConfigurationRefusal(
          'busy',
          'This action has no receipt yet. Check the run or pending decision before trying another action.',
        );
      return JSON.parse(String(prior.receipt)) as ConfigurationResult;
    }
    this.database
      .prepare(
        'INSERT INTO configuration_device_runtime_actions (device_id, action_id, fingerprint) VALUES (?, ?, ?)',
      )
      .run(deviceId, actionId, fingerprint);
    let receipt: ConfigurationResult;
    try {
      receipt = {
        ok: true,
        kind: 'runtime',
        actionId,
        result: await this.runtime(command, authorize, principal),
      };
    } catch (error) {
      receipt = configurationFailure(error);
    }
    this.database
      .prepare(
        'UPDATE configuration_device_runtime_actions SET receipt = ? WHERE device_id = ? AND action_id = ?',
      )
      .run(JSON.stringify(receipt), deviceId, actionId);
    return receipt;
  }

  private requireDecisions() {
    if (!this.decisions)
      throw new ConfigurationRefusal(
        'unsupported',
        'This computer does not offer pending decisions to devices.',
      );
    return this.decisions;
  }

  private history(
    device: ConfigurationDevice,
    input: ConfigurationHistoryInput,
  ) {
    if (input.area && !hasGrant(device, 'read', input.area))
      throw new ConfigurationRefusal(
        'unauthorized',
        `The device needs a read grant for the ${input.area} area.`,
      );
    const page = this.changes.list(input);
    return {
      ...page,
      changes: page.changes.filter(change =>
        hasGrant(device, 'read', change.target.area, scopeFor(change.target)),
      ),
    };
  }

  private async decide(
    lookup: () => ConfigurationDevice,
    answer: ConfigurationDecisionAnswer,
  ): Promise<ConfigurationDecisionReceipt> {
    const decisions = this.requireDecisions();
    const device = lookup();
    if (answer.kind === 'workflow-gate') {
      await decisions.answer(answer, device);
      throw new ConfigurationRefusal('unauthorized', HUMAN_ONLY);
    }
    const fingerprint = configurationHash(JSON.stringify(answer));
    const prior = this.database
      .prepare(
        'SELECT fingerprint, receipt FROM configuration_device_decisions WHERE device_id = ? AND action_id = ?',
      )
      .get(device.id, answer.actionId);
    if (prior) {
      if (prior.fingerprint !== fingerprint)
        throw new ConfigurationRefusal(
          'conflict',
          'This action ID belongs to a different decision.',
        );
      return JSON.parse(String(prior.receipt)) as ConfigurationDecisionReceipt;
    }
    if (
      resolveConfigurationDecision({
        category: 'pending-decision',
        scope: { area: 'decisions', grants: device.grants },
        risk: 'review',
      }) !== 'allow'
    )
      throw new ConfigurationRefusal(
        'unauthorized',
        grantMessage(requiredGrant('pending-decision', 'decisions', 'review'))
          .replace('Saved as a preview for the owner. ', '')
          .replace('this change', 'this decision'),
      );
    const policy: SeamDecision = {
      category: 'pending-decision',
      key: `pending-decision/${device.id}/${answer.actionId}`,
      summary: `Accepted a pending decision from ${device.name}`,
      scope:
        'sessionId' in answer ? { sessionId: answer.sessionId } : undefined,
    };
    const apply = () =>
      this.writeDecisionReceipt(answer, lookup(), decisions, fingerprint);
    if (checkForSeam(policy) !== 'allow') return apply();
    let receipt: ConfigurationDecisionReceipt | undefined;
    let failure: unknown;
    const outcome = await runForSeam(policy, async () => {
      try {
        receipt = await apply();
        return null;
      } catch (error) {
        failure = error;
        throw error;
      }
    });
    if (receipt) return receipt;
    if (outcome === 'failed') throw failure;
    throw new ConfigurationRefusal(
      'busy',
      'This device answer has no receipt yet. Check the pending decision.',
    );
  }

  private async writeDecisionReceipt(
    answer: Exclude<ConfigurationDecisionAnswer, { kind: 'workflow-gate' }>,
    device: ConfigurationDevice,
    decisions: ConfigurationPendingDecisions,
    fingerprint: string,
  ): Promise<ConfigurationDecisionReceipt> {
    const result = await decisions.answer(answer, device);
    const receipt: ConfigurationDecisionReceipt = {
      actionId: answer.actionId,
      kind: answer.kind,
      subject: result.subject.slice(0, 300),
      answer: result.answer.slice(0, 400),
      deviceId: device.id,
      deviceName: device.name,
      decidedAt: new Date().toISOString(),
    };
    this.database
      .prepare(
        'INSERT INTO configuration_device_decisions (device_id, action_id, fingerprint, receipt) VALUES (?, ?, ?, ?)',
      )
      .run(device.id, answer.actionId, fingerprint, JSON.stringify(receipt));
    return receipt;
  }

  private async operator(
    raw: unknown,
    signal: AbortSignal,
  ): Promise<ConfigurationResult> {
    const parsed = configurationOperatorRequestSchema.safeParse(raw);
    if (!parsed.success)
      throw new ConfigurationRefusal(
        'invalid-request',
        'The operator request is invalid.',
      );
    if (!this.dataDirectory || !this.consumeProof(parsed.data.operator))
      throw new ConfigurationRefusal(
        'unauthorized',
        'Run this command on the computer that owns the Nesvo data directory, as a user who can write to it.',
      );
    return this.operate(parsed.data.command, signal);
  }

  private consumeProof(proof: string) {
    const file = join(
      this.dataDirectory!,
      operatorProofFolder,
      createHash('sha256').update(proof).digest('hex'),
    );
    try {
      const info = lstatSync(file);
      const fresh = Date.now() - info.mtimeMs < operatorProofLifetimeMs;
      rmSync(file, { force: true });
      return info.isFile() && fresh;
    } catch {
      return false;
    }
  }

  async operate(
    command: ConfigurationOperatorCommand,
    signal: AbortSignal,
  ): Promise<ConfigurationResult> {
    switch (command.operation) {
      case 'devices':
        return { ok: true, kind: 'devices', devices: this.list() };
      case 'enroll':
        return {
          ok: true,
          kind: 'enrollment',
          enrollment: await this.enroll(command.input, signal),
        };
      case 'grant':
        return {
          ok: true,
          kind: 'devices',
          devices: await this.setGrants(command.input, signal),
        };
      case 'revoke':
        return {
          ok: true,
          kind: 'devices',
          devices: this.revoke(command.deviceId),
        };
    }
  }

  async listen() {
    if (this.dataDirectory)
      writeFileSync(
        join(this.dataDirectory, operatorEndpointFile),
        JSON.stringify({ instanceId: this.instanceId }) + '\n',
      );
    const close = await listenForDeviceRequests(
      configurationEndpoint(this.instanceId),
      configurationFrameLimit,
      (value, signal) => this.execute(value, signal, true),
    );
    return async () => {
      if (this.dataDirectory)
        rmSync(join(this.dataDirectory, operatorEndpointFile), {
          force: true,
        });
      await close?.();
    };
  }

  private limit(id: string, mutation: boolean) {
    const time = Date.now();
    const fresh = () => ({ expires: time + 60_000, reads: 0, mutations: 0 });
    const prior = this.activity.get(id);
    const device = prior && prior.expires > time ? prior : fresh();
    if (this.hostActivity.expires <= time) this.hostActivity = fresh();
    const hostRequests = this.hostActivity.reads + this.hostActivity.mutations;
    if (
      hostRequests >= maxHostRequests ||
      device.reads >= maxDeviceRequests ||
      (mutation && device.mutations >= maxDeviceMutations)
    )
      throw new ConfigurationRefusal(
        'rate-limit',
        'The configuration request limit was reached.',
      );
    if (mutation) {
      device.mutations++;
      this.hostActivity.mutations++;
    } else {
      device.reads++;
      this.hostActivity.reads++;
    }
    this.activity.set(id, device);
  }

  private async page(
    principal: ConfigurationPrincipal,
    input: ConfigurationListInput,
    signal: AbortSignal,
  ) {
    const catalog = await this.catalog(input.area, input.project, signal);
    const key = (target: ConfigurationTarget) =>
      target.area === 'authority'
        ? `${target.subject}/${target.id}`
        : target.area === 'session-settings'
          ? `${target.id}/${target.key}`
          : 'scope' in target
            ? target.name
            : 'key' in target
              ? target.key
              : target.id;
    const ordered = catalog
      .filter(target => key(target) > (input.cursor ?? ''))
      .sort((left, right) =>
        key(left) < key(right) ? -1 : key(left) > key(right) ? 1 : 0,
      );
    const slice = ordered.slice(0, configurationLimits.page);
    const targets = [];
    for (const target of slice) {
      const { version, withheld } = await this.changes.get(principal, target);
      targets.push({ target, version, withheld });
    }
    return {
      targets,
      next: ordered.length > slice.length ? key(slice.at(-1)!) : null,
    };
  }
}
