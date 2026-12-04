import { FileCodeIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { repositoryPatternSchema, type McpServerList } from '@nesvo/contracts';
import { errorDetail, ProviderGlyph } from '@/entities/session';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import {
  Dialog,
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { DisabledHint } from '@/shared/ui/disabled-hint';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { StatusMessage } from '@/shared/ui/status-message';
import { Text } from '@/shared/ui/text';
import { RepositoryDefinitions } from './repository-definitions';
import type { McpConfiguration } from './use-mcp-configuration';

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
      <StatusMessage
        variant="notice"
        tone="warning"
        actions={
          <Button type="button" variant="outline" size="sm" onClick={onReview}>
            Review repository
          </Button>
        }
      >
        {repository.changed
          ? 'Repository definitions changed.'
          : 'Review the repository definitions before enabling them.'}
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

type RepositoryRaw = NonNullable<
  NonNullable<McpServerList['repository']>['rawReview']
>;

type RawDefinitionsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  raw: RepositoryRaw | undefined;
  error: string | undefined;
};

function RawDefinitionsDialog({
  open,
  onOpenChange,
  raw,
  error,
}: RawDefinitionsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        surface="panel"
        size="xl"
        scroll="body"
        className="flex flex-col"
      >
        <DialogHeader>
          <DialogTitle>Raw repository definitions</DialogTitle>
          <DialogDescription>
            MCP and hook sections from the host’s configuration files. Plain
            credential tokens are masked.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <StatusMessage variant="notice" tone="error">
            {error}
          </StatusMessage>
        ) : raw ? (
          <div
            className="-mx-6 min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-6"
            aria-label="Source files"
            role="region"
            tabIndex={0}
          >
            {raw.files.map(file => (
              <CodeBlock
                key={file.path}
                label={file.path}
                code={file.text}
                dir="ltr"
                maxHeightClassName={null}
                copyable={false}
                wrap
              />
            ))}
          </div>
        ) : (
          <StatusMessage tone="loading">
            Loading repository definitions…
          </StatusMessage>
        )}
      </DialogContent>
    </Dialog>
  );
}

type RepositoryFrame = 'dialog' | 'panel' | 'inline';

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
  const [raw, setRaw] = useState<RepositoryRaw>();
  const [rawError, setRawError] = useState<string>();
  const [rawOpen, setRawOpen] = useState(false);
  const rawRequest = useRef(0);
  const frame: RepositoryFrame = draft
    ? 'dialog'
    : onClose
      ? 'panel'
      : 'inline';
  const identity = repository.identity;
  const managedReview =
    draft || (!!onClose && identity && identity.status !== 'unverified');
  const remote = identity?.status === 'remote' ? identity.remote : undefined;
  const provider = configuration.list?.provider;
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
  const rawReason =
    requiresRawReview && !raw
      ? 'Review the raw definitions before trusting this repository.'
      : '';
  const issues =
    unavailable || managedReview ? (configuration.list?.issues ?? []) : [];
  const explanation = unavailable
    ? provider === 'Claude Code'
      ? 'Project instructions and settings will not load until the repository can be reviewed.'
      : 'Repository MCP servers and hooks are paused until the repository can be reviewed.'
    : repository.changed
      ? 'Repository definitions changed and are paused until you trust them again.'
      : 'Repository definitions stay paused until you trust them.';
  const buttonSize = frame === 'dialog' ? 'lg' : 'sm';
  const showRaw = (open: boolean) => {
    setRawOpen(open);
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
  const reviewRaw = unavailable ? undefined : () => showRaw(true);
  const actions = (
    <>
      {!unavailable && (
        <Button
          type="button"
          variant={frame === 'dialog' ? 'quiet' : 'ghost'}
          size={buttonSize}
          className={cn(frame === 'dialog' && 'sm:mr-auto')}
          aria-haspopup="dialog"
          onClick={() => showRaw(true)}
        >
          {frame === 'dialog' && <FileCodeIcon />}
          View raw definitions
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size={buttonSize}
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
      {!unavailable && managedReview && remote && (
        <Dialog open={editingPattern} onOpenChange={setEditingPattern}>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              size={buttonSize}
              disabled={configuration.pending || !!rawReason}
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
      {!unavailable && (
        <DisabledHint reason={rawReason}>
          <Button
            type="button"
            size={buttonSize}
            disabled={
              configuration.pending || configuration.loading || !!rawReason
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
        </DisabledHint>
      )}
    </>
  );
  return (
    <div
      className={cn(
        'space-y-3',
        frame === 'dialog' && 'flex min-h-0 flex-1 flex-col gap-5 space-y-0',
      )}
    >
      {frame === 'dialog' ? (
        <DialogHeader className="gap-2">
          <DialogTitle>Review repository</DialogTitle>
          <Text
            as="div"
            size="xs"
            tone="muted"
            className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1"
          >
            <Text weight="medium" tone="default" breakAnywhere>
              {repository.name}
            </Text>
            {remote && (
              <Text mono breakAnywhere dir="ltr">
                {remote}
              </Text>
            )}
            {provider && (
              <span className="inline-flex items-center gap-1.5">
                <ProviderGlyph provider={provider} />
                {provider}
              </span>
            )}
          </Text>
          <DialogDescription>{explanation}</DialogDescription>
        </DialogHeader>
      ) : (
        <StatusMessage
          variant="notice"
          tone="warning"
          title={
            unavailable
              ? 'Repository configuration is paused'
              : 'Trust this repository’s configuration?'
          }
        >
          {explanation}
        </StatusMessage>
      )}
      <Text
        as="div"
        size="xs"
        className={cn(
          'space-y-4',
          frame === 'dialog' &&
            '-mx-6 min-h-0 flex-1 overflow-y-auto overscroll-contain px-6',
          frame === 'inline' && 'max-h-64 overflow-y-auto px-3',
        )}
        aria-label="Repository integration details"
        role="region"
        tabIndex={0}
      >
        {remote && frame === 'panel' && (
          <Text as="p" tone="muted" mono breakAnywhere dir="ltr">
            {remote}
          </Text>
        )}
        {issues.length > 0 && (
          <div className="space-y-1">
            {issues.map(issue => (
              <StatusMessage key={issue} tone="warning">
                {issue}
              </StatusMessage>
            ))}
          </div>
        )}
        <RepositoryDefinitions
          definitions={repository.definitions}
          rawReviewed={!!raw}
          onReviewRaw={reviewRaw}
        />
      </Text>
      {configuration.error && (
        <StatusMessage variant="notice" tone="error">
          {configuration.error}
        </StatusMessage>
      )}
      {frame === 'dialog' ? (
        <DialogFooter>{actions}</DialogFooter>
      ) : (
        <div className="flex flex-wrap justify-end gap-1">{actions}</div>
      )}
      {!unavailable && (
        <RawDefinitionsDialog
          open={rawOpen}
          onOpenChange={showRaw}
          raw={raw}
          error={rawError}
        />
      )}
    </div>
  );
}
