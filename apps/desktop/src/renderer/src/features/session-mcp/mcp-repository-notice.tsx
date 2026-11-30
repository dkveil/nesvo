import { Button } from '@/shared/ui/button';
import { errorDetail } from '@/entities/session';
import { CodeBlock } from '@/shared/ui/code-block';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogCancel,
} from '@/shared/ui/dialog';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { StatusMessage } from '@/shared/ui/status-message';
import {
  repositoryPatternSchema,
  type McpRepositoryLaunch,
  type McpServerList,
} from '@nesvo/contracts';
import { useRef, useState } from 'react';
import type { McpConfiguration } from './use-mcp-configuration';

function ReviewField({
  label,
  value,
  full,
}: McpRepositoryLaunch['fields'][number] & { full?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const limit = 104;
  const characters = Array.from(value);
  const hidden = full ? 0 : characters.length - limit;
  const preview =
    hidden > 0 && !expanded
      ? characters.slice(0, limit).join('') + '…(+' + hidden + ' chars)'
      : value;
  return (
    <div className="grid grid-cols-[7.5rem_1fr] items-start gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">
        <code
          className="whitespace-pre-wrap [overflow-wrap:anywhere]"
          dir="ltr"
        >
          {preview || '""'}
        </code>
        {hidden > 0 && (
          <Button
            type="button"
            size="inline"
            variant="link"
            className="ml-1"
            aria-expanded={expanded}
            aria-label={
              (expanded ? 'Collapse ' : 'Expand ') + label.toLowerCase()
            }
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Collapse' : 'Expand'}
          </Button>
        )}
      </dd>
    </div>
  );
}

export function McpRepositoryNotice({
  configuration,
  onReview,
}: {
  configuration: McpConfiguration;
  onReview: () => void;
}) {
  const repository = configuration.list?.repository;
  if (!repository || !configuration.showDecision) return null;
  if (repository.identity && repository.identity.status !== 'unverified')
    return (
      <StatusMessage variant="notice" tone="warning">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {repository.changed
              ? 'Repository definitions changed.'
              : 'Review the repository definitions before enabling them.'}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={onReview}>
            Review repository
          </Button>
        </div>
      </StatusMessage>
    );
  return (
    <RepositoryDecision
      key={configuration.decisionKey}
      configuration={configuration}
      repository={repository}
    />
  );
}

export function RepositoryDecision({
  configuration,
  repository,
  onClose,
  draft = false,
}: {
  configuration: Pick<
    McpConfiguration,
    'pending' | 'loading' | 'list' | 'error' | 'readRaw' | 'trust' | 'dismiss'
  >;
  repository: NonNullable<McpServerList['repository']>;
  onClose?: () => void;
  draft?: boolean;
}) {
  const [raw, setRaw] = useState<typeof repository.rawReview>();
  const [rawError, setRawError] = useState<string>();
  const rawRequest = useRef(0);
  const identity = repository.identity;
  const managedReview =
    draft || (!!onClose && identity && identity.status !== 'unverified');
  const remote = identity?.status === 'remote' ? identity.remote : undefined;
  const [pattern, setPattern] = useState(remote?.replace(/[^/]+$/, '*') ?? '');
  const [editingPattern, setEditingPattern] = useState(false);
  const parsedPattern = repositoryPatternSchema.safeParse(pattern.trim());
  const unavailable =
    repository.status === 'unavailable' || identity?.status === 'ambiguous';
  const requiresRawReview = repository.definitions.some(
    definition =>
      definition.change !== 'removed' &&
      definition.launches?.some(launch => launch.requiresRawReview),
  );
  const showRaw = (open: boolean) => {
    const request = ++rawRequest.current;
    if (!open || raw) return;
    setRawError(undefined);
    void configuration.readRaw().then(
      result => {
        if (request === rawRequest.current) setRaw(result);
      },
      error => {
        if (request === rawRequest.current) setRawError(errorDetail(error));
      },
    );
  };
  return (
    <div className="space-y-2">
      <StatusMessage variant="notice" tone="warning">
        <strong className="block text-foreground">
          {unavailable
            ? 'Repository configuration is paused'
            : 'Trust this repository’s configuration?'}
        </strong>
        <span className="block">
          {unavailable
            ? configuration.list?.provider === 'Claude Code'
              ? 'Project instructions and settings will not load until the repository can be reviewed.'
              : 'Repository MCP servers and hooks are paused until the repository can be reviewed.'
            : repository.changed
              ? 'Repository definitions changed and are paused until you trust them again.'
              : 'Repository definitions stay paused until you trust them.'}
        </span>
      </StatusMessage>
      <div
        className="max-h-64 space-y-2 overflow-auto px-3 text-xs"
        aria-label="Repository integration details"
        role="region"
        tabIndex={0}
      >
        {remote && managedReview && (
          <p className="text-muted-foreground">{remote}</p>
        )}
        {(unavailable || managedReview) &&
          configuration.list?.issues.map(issue => (
            <p
              key={issue}
              className="text-warning-foreground [overflow-wrap:anywhere]"
            >
              {issue}
            </p>
          ))}
        {repository.definitions.map(definition => (
          <div
            key={definition.id}
            className="border-b border-border pb-2 last:border-b-0"
          >
            <div className="text-muted-foreground [overflow-wrap:anywhere]">
              <strong className="font-medium text-foreground">
                {definition.name}
              </strong>
              {' · '}
              {definition.detail}
              {definition.change
                ? ' · ' +
                  { added: 'Added', changed: 'Changed', removed: 'Removed' }[
                    definition.change
                  ]
                : ''}
              {definition.approval &&
                ' · ' +
                  {
                    approved: 'Approved',
                    withheld: 'Withheld',
                    advisory: 'Advisory',
                  }[definition.approval]}
            </div>
            {definition.launches?.map((launch, index) => (
              <div key={index} className="mt-1">
                {launch.kind && (
                  <div className="font-medium">{launch.kind}</div>
                )}
                {launch.containsShellExpansion && (
                  <p className="text-warning-foreground">
                    Contains shell expansion
                  </p>
                )}
                {launch.requiresRawReview && (
                  <p className="text-warning-foreground">
                    Review the raw definition
                  </p>
                )}
                <dl>
                  {launch.fields.map((field, fieldIndex) => (
                    <ReviewField
                      key={fieldIndex}
                      full={
                        launch.containsShellExpansion ||
                        launch.requiresRawReview
                      }
                      {...field}
                    />
                  ))}
                </dl>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-1">
        {!unavailable && (
          <Dialog onOpenChange={showRaw}>
            <DialogTrigger asChild>
              <Button type="button" variant="ghost" size="sm">
                View raw definitions
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-3xl">
              <DialogHeader>
                <DialogTitle>Raw repository definitions</DialogTitle>
                <DialogDescription>
                  MCP and hook sections from the host’s configuration files.
                  Plain credential tokens are masked.
                </DialogDescription>
              </DialogHeader>
              {rawError ? (
                <StatusMessage variant="notice" tone="error">
                  {rawError}
                </StatusMessage>
              ) : raw ? (
                <div
                  className="max-h-[60vh] min-w-0 space-y-4 overflow-auto"
                  aria-label="Source files"
                  role="region"
                  tabIndex={0}
                >
                  {raw.files.map(file => (
                    <div key={file.path} className="space-y-1">
                      <p
                        className="font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]"
                        dir="ltr"
                      >
                        {file.path}
                      </p>
                      <CodeBlock
                        code={file.text}
                        dir="ltr"
                        className="[overflow-wrap:anywhere]"
                        maxHeightClassName="max-h-none"
                        copyable={false}
                        wrap
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground" role="status">
                  Loading repository definitions…
                </p>
              )}
            </DialogContent>
          </Dialog>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={configuration.pending}
          onClick={() => {
            if (managedReview)
              void configuration.trust(undefined, {
                action: 'defer',
                actionId: crypto.randomUUID(),
              });
            else configuration.dismiss();
            onClose?.();
          }}
        >
          Not now
        </Button>
        {!unavailable && (
          <Button
            type="button"
            size="sm"
            disabled={
              configuration.pending ||
              configuration.loading ||
              (requiresRawReview && !raw)
            }
            onClick={() =>
              void configuration.trust(
                raw?.token,
                managedReview
                  ? {
                      action: 'approve',
                      actionId: crypto.randomUUID(),
                    }
                  : undefined,
              )
            }
          >
            {managedReview ? 'Trust this repository' : 'Trust'}
          </Button>
        )}
        {!unavailable && managedReview && remote && (
          <Dialog open={editingPattern} onOpenChange={setEditingPattern}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                disabled={configuration.pending || (requiresRawReview && !raw)}
              >
                Trust pattern
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Trust repository pattern</DialogTitle>
                <DialogDescription>
                  Approve this repository’s reviewed definitions and allow
                  matching repository identities.
                </DialogDescription>
              </DialogHeader>
              <Field id="review-repository-pattern" label="Repository pattern">
                <Input
                  id="review-repository-pattern"
                  value={pattern}
                  onChange={event => setPattern(event.target.value)}
                />
              </Field>
              <DialogFooter>
                <DialogCancel />
                <Button
                  size="lg"
                  disabled={!parsedPattern.success || configuration.pending}
                  onClick={() => {
                    if (!parsedPattern.success) return;
                    setEditingPattern(false);
                    void configuration.trust(raw?.token, {
                      action: 'approve',
                      actionId: crypto.randomUUID(),
                      pattern: parsedPattern.data,
                    });
                  }}
                >
                  Trust pattern
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
      {configuration.error && (
        <StatusMessage variant="notice" tone="error">
          {configuration.error}
        </StatusMessage>
      )}
    </div>
  );
}
