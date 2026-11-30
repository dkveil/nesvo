import { hasRemoteCommand, type Session } from '@nesvo/contracts';
import { randomUUID } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { canonicalRemote } from '../worktree-recipes/repository-key';
import { gitPushes, type GitPush } from '../providers/claude-bash-rule';
import { gitRead, pushDestinations, pushRemote } from './push-target';

export class BranchLeaseError extends Error {}
export class UnverifiedPushError extends BranchLeaseError {}

export type BranchLeaseTarget = { repository: string; branch: string };
export type BranchLeaseOwner = {
  kind: 'workflow' | 'session' | 'automation' | 'external-task' | 'manual';
  id: string;
  label: string;
};
export function leaseOwnerForSession(
  session: Pick<
    Session,
    'id' | 'title' | 'workflowRunId' | 'scheduledJobRunId'
  >,
): BranchLeaseOwner {
  if (session.workflowRunId)
    return {
      kind: 'workflow',
      id: session.workflowRunId,
      label: session.title,
    };
  if (session.scheduledJobRunId)
    return {
      kind: 'automation',
      id: session.scheduledJobRunId,
      label: session.title,
    };
  return { kind: 'session', id: session.id, label: session.title };
}

export type BranchLease = BranchLeaseTarget & {
  token: string;
  owner: BranchLeaseOwner;
};
type Row = BranchLeaseTarget & {
  token: string;
  kind: BranchLeaseOwner['kind'];
  id: string;
  label: string;
};
const lease = ({
  repository,
  branch,
  token,
  kind,
  id,
  label,
}: Row): BranchLease => ({
  repository,
  branch,
  token,
  owner: { kind, id, label },
});

export function targetForBranch(
  directory: string,
  branch: string,
  remote = 'origin',
): BranchLeaseTarget {
  const ref = branch.startsWith('refs/heads/')
    ? branch
    : 'refs/heads/' + branch;
  if (
    !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(remote) ||
    branch.startsWith('-') ||
    (branch.startsWith('refs/') && !branch.startsWith('refs/heads/')) ||
    !branch ||
    ref.length > 512 ||
    gitRead(directory, ['check-ref-format', ref]) === null
  )
    throw new BranchLeaseError(
      'Choose a valid destination branch and Git remote for its lease.',
    );
  const urls = gitRead(directory, [
    'remote',
    'get-url',
    '--push',
    '--all',
    remote,
  ]);
  if (!urls || /[\r\n]/.test(urls))
    throw new BranchLeaseError(
      'A branch lease requires exactly one verified push destination.',
    );
  let repository = canonicalRemote(urls);
  if (repository) repository = repository.toLowerCase();
  else {
    const local = urls.startsWith('file://') ? fileURLToPath(urls) : urls;
    if (!isAbsolute(local) && /[:\u0000-\u001f]/.test(local))
      throw new BranchLeaseError(
        'The repository for this branch lease could not be verified.',
      );
    const path = realpathSync(resolve(directory, local));
    repository =
      'file:' + (process.platform === 'win32' ? path.toLowerCase() : path);
  }
  return { repository, branch: ref };
}

export function installBranchLeases(database: DatabaseSync) {
  database.exec(`CREATE TABLE IF NOT EXISTS branch_leases (
    repository TEXT NOT NULL, branch TEXT NOT NULL, token TEXT NOT NULL UNIQUE,
    kind TEXT NOT NULL, id TEXT NOT NULL, label TEXT NOT NULL, PRIMARY KEY(repository, branch)
  );
  CREATE INDEX IF NOT EXISTS branch_leases_owner ON branch_leases(kind, id);`);
}

export class BranchLeaseStore {
  constructor(private readonly db: DatabaseSync) {}

  list(): BranchLease[] {
    return (
      this.db
        .prepare('SELECT * FROM branch_leases ORDER BY repository, branch')
        .all() as Row[]
    ).map(lease);
  }

  acquire(target: BranchLeaseTarget, owner: BranchLeaseOwner): BranchLease {
    const { repository, branch } = target;
    this.db
      .prepare(
        'INSERT INTO branch_leases(repository,branch,token,kind,id,label) VALUES(?,?,?,?,?,?) ON CONFLICT(repository,branch) DO NOTHING',
      )
      .run(
        repository,
        branch,
        randomUUID(),
        owner.kind,
        owner.id,
        owner.label.slice(0, 200),
      );
    const row = this.db
      .prepare('SELECT * FROM branch_leases WHERE repository=? AND branch=?')
      .get(repository, branch) as Row | undefined;
    if (!row || row.kind !== owner.kind || row.id !== owner.id)
      throw new BranchLeaseError(
        row
          ? `Branch ${branch} is leased by ${row.label} (${row.kind} ${row.id}).`
          : 'The lease changed. Try again.',
      );
    return lease(row);
  }

  claimStep(
    directory: string,
    body: string,
    explicitLocal: boolean,
    owner: BranchLeaseOwner,
  ) {
    if (explicitLocal && hasRemoteCommand(body))
      throw new BranchLeaseError(
        'This step declares effect: local. A remote write or transfer requires an external step.',
      );
    this.claimPushes(directory, [body], owner);
  }

  claimPushes(
    directory: string,
    commands: readonly string[],
    owner: BranchLeaseOwner,
    strict = true,
  ) {
    const targets: BranchLeaseTarget[] = [];
    for (const command of commands) {
      const pushes = gitPushes(command);
      if (
        !pushes.length &&
        !/\bgit(?:\.exe)?\s+(?:-[cC]\s+\S+\s+)*push\b/i.test(command)
      )
        continue;
      try {
        if (
          !pushes.length ||
          /(?:^|[\n;&|])\s*(?:cd|pushd|popd|set-location)\b/i.test(command)
        )
          throw new BranchLeaseError(
            'The host could not verify the repository and branch for this push. Use a direct git push command from the session folder.',
          );
        for (const push of pushes)
          targets.push(...this.targets(directory, push));
      } catch (error) {
        if (
          this.list().some(
            row => row.owner.kind !== owner.kind || row.owner.id !== owner.id,
          )
        )
          throw error;
        if (strict)
          throw error instanceof BranchLeaseError
            ? new UnverifiedPushError(error.message)
            : error;
      }
    }
    if (!targets.length) return;
    this.db.exec('SAVEPOINT claim_branches');
    try {
      for (const target of targets) this.acquire(target, owner);
      this.db.exec('RELEASE claim_branches');
    } catch (error) {
      this.db.exec('ROLLBACK TO claim_branches; RELEASE claim_branches');
      throw error;
    }
  }

  private targets(directory: string, push: GitPush) {
    const remote = pushRemote(directory, push);
    return pushDestinations(directory, push).map(branch => {
      if (!branch || !remote)
        throw new BranchLeaseError(
          'The push destination is ambiguous. Specify its remote and destination branch.',
        );
      return targetForBranch(directory, branch, remote);
    });
  }

  takeOver(
    target: BranchLeaseTarget,
    observedToken: string,
    owner: BranchLeaseOwner,
  ): BranchLease {
    const row = this.db
      .prepare(
        'UPDATE branch_leases SET token=?, kind=?, id=?, label=? WHERE repository=? AND branch=? AND token=? RETURNING *',
      )
      .get(
        randomUUID(),
        owner.kind,
        owner.id,
        owner.label.slice(0, 200),
        target.repository,
        target.branch,
        observedToken,
      ) as Row | undefined;
    if (!row)
      throw new BranchLeaseError(
        'The branch lease changed. Review its current owner.',
      );
    return lease(row);
  }

  release(target: BranchLeaseTarget, observedToken: string) {
    if (!this.releaseObserved(target, observedToken))
      throw new BranchLeaseError(
        'The branch lease changed. Review its current owner.',
      );
  }

  releaseObserved(target: BranchLeaseTarget, observedToken: string) {
    return (
      this.db
        .prepare(
          'DELETE FROM branch_leases WHERE repository=? AND branch=? AND token=?',
        )
        .run(target.repository, target.branch, observedToken).changes > 0
    );
  }

  releaseOwner(owner: Pick<BranchLeaseOwner, 'kind' | 'id'>): BranchLease[] {
    return (
      this.db
        .prepare('DELETE FROM branch_leases WHERE kind=? AND id=? RETURNING *')
        .all(owner.kind, owner.id) as Row[]
    ).map(lease);
  }
}
