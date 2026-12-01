import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';
import { Toolbar } from '@/shared/ui/panel';
import { ListGroup } from '@/shared/ui/list-group';
import type { Tone } from '@/entities/status/tone';
import { useState } from 'react';
import type {
  DesktopApi,
  DesktopReviewDraft,
  PullRequestReference,
  ReviewDraftFinding,
  UpdateReviewFindingInput,
} from '@nesvo/contracts';
import { Bot, ExternalLink, Trash2 } from 'lucide-react';
import {
  SaveRuleDialog,
  StartReviewDialog,
  draftStatusLabels,
  eventLabels,
  useReviewDrafts,
} from '@/features/code-review';
import { RelativeTime } from '@/shared/ui/relative-time';
import { errorDetail } from '@/entities/session';
import { MessageBody } from '@/widgets/conversation/message-body';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { SelectField } from '@/shared/ui/select-field';
import { SkeletonList } from '@/shared/ui/skeleton';
import { StatusMessage } from '@/shared/ui/status-message';
import { ReviewFindingCard } from './review-finding-card';
import { ReviewPublishBar } from './review-publish-bar';

export type AgentReviewApi = Pick<
  DesktopApi,
  | 'readCodeReviewSettings'
  | 'startPullRequestReview'
  | 'listPullRequestReviews'
  | 'updateReviewFinding'
  | 'discardPullRequestReview'
  | 'publishPullRequestReview'
  | 'saveReviewConvention'
  | 'subscribe'
>;

type AgentReviewTabProps = {
  api: AgentReviewApi;
  hostId: string;
  reference: PullRequestReference;
  currentHeadSha: string;
  defaultDirectory: string;
  blockedReason: string;
  now: number;
  startRequest: number;
  onOpenSession: (sessionId: string) => void;
  onOpenSettings?: () => void;
};

const statusTones: Record<DesktopReviewDraft['status'], Tone> = {
  queued: 'neutral',
  running: 'info',
  ready: 'success',
  invalid: 'error',
  failed: 'error',
  interrupted: 'warning',
  publishing: 'info',
  published: 'success',
  discarded: 'neutral',
};

const shortSha = (sha: string | null) => sha?.slice(0, 7) ?? '';

export function AgentReviewTab({
  api,
  hostId,
  reference,
  currentHeadSha,
  defaultDirectory,
  blockedReason,
  now,
  startRequest,
  onOpenSession,
  onOpenSettings,
}: AgentReviewTabProps) {
  const drafts = useReviewDrafts({
    api,
    hostId,
    repository: reference.repository,
    number: reference.number,
    enabled: !blockedReason,
  });
  const [starting, setStarting] = useState(startRequest > 0);
  const [selectedId, setSelectedId] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [rule, setRule] = useState<ReviewDraftFinding | null>(null);
  const [seenRequest, setSeenRequest] = useState(startRequest);
  if (seenRequest !== startRequest) {
    setSeenRequest(startRequest);
    setStarting(true);
  }
  const visible = drafts.drafts.filter(
    draft => draft.status !== 'discarded' || draft.id === selectedId,
  );
  const draft = visible.find(item => item.id === selectedId) ?? visible[0];
  const editable = draft?.status === 'ready' && !blockedReason;
  const change = async (
    finding: ReviewDraftFinding,
    changes: Omit<
      UpdateReviewFindingInput,
      'draftId' | 'findingId' | 'expectedRevision'
    >,
  ) => {
    if (!draft) return false;
    setPending(true);
    setError('');
    try {
      drafts.upsert(
        await api.updateReviewFinding({
          draftId: draft.id,
          findingId: finding.id,
          expectedRevision: draft.revision,
          ...changes,
        }),
      );
      return true;
    } catch (failure) {
      setError(errorDetail(failure));
      drafts.reload();
      return false;
    } finally {
      setPending(false);
    }
  };
  const discard = async () => {
    if (!draft) return;
    setPending(true);
    setError('');
    try {
      drafts.upsert(
        await api.discardPullRequestReview({
          draftId: draft.id,
          expectedRevision: draft.revision,
        }),
      );
      setSelectedId('');
    } catch (failure) {
      setError(errorDetail(failure));
    } finally {
      setPending(false);
    }
  };
  const startButton = (
    <Button
      type="button"
      size="sm"
      variant={draft ? 'ghost' : 'default'}
      disabled={!!blockedReason}
      onClick={() => setStarting(true)}
    >
      <Bot />
      Review with agent
    </Button>
  );
  const headMoved =
    !!draft?.headSha &&
    !!currentHeadSha &&
    draft.headSha !== currentHeadSha &&
    draft.status !== 'published';
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {blockedReason ? (
          <StatusMessage variant="notice">{blockedReason}</StatusMessage>
        ) : drafts.status === 'loading' && !drafts.drafts.length ? (
          <SkeletonList label="Loading agent reviews" rows={3} />
        ) : drafts.status === 'error' && !drafts.drafts.length ? (
          <div className="flex flex-wrap items-center gap-2">
            <StatusMessage variant="notice" tone="error" className="flex-1">
              {drafts.error}
            </StatusMessage>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={drafts.reload}
            >
              Try again
            </Button>
          </div>
        ) : !draft ? (
          <EmptyState
            size="sm"
            icon={Bot}
            title="No agent review yet"
            description="An agent reads the checked out pull request and drafts findings. You decide what gets published."
            action={startButton}
          />
        ) : (
          <>
            <Toolbar
              label="Agent review actions"
              bordered={false}
              className="flex-wrap gap-2 px-0"
            >
              {visible.length > 1 ? (
                <SelectField
                  value={draft.id}
                  onValueChange={setSelectedId}
                  variant="ghost"
                  size="sm"
                  aria-label="Agent review"
                  className="max-w-64"
                  fullWidth={false}
                  options={visible.map(item => ({
                    value: item.id,
                    label: `${item.profile.name} · ${draftStatusLabels[item.status]} ·${' '}${shortSha(item.headSha)}`,
                  }))}
                />
              ) : (
                <Text size="xs" weight="medium">
                  {draft.profile.name}
                </Text>
              )}
              <Badge size="xs" tone={statusTones[draft.status]}>
                {draftStatusLabels[draft.status]}
              </Badge>
              <Text size="2xs" tone="muted">
                {draft.profile.provider}
                {draft.profile.model === 'default'
                  ? ''
                  : ` · ${draft.profile.model}`}{' '}
                · <Text mono>{shortSha(draft.headSha)}</Text> ·{' '}
                <RelativeTime at={draft.createdAt} now={now} />
              </Text>
              <span className="ml-auto flex items-center gap-1">
                {draft.sessionId && (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => onOpenSession(draft.sessionId!)}
                  >
                    <ExternalLink />
                    Open session
                  </Button>
                )}
                {draft.status !== 'running' &&
                  draft.status !== 'publishing' &&
                  draft.status !== 'published' &&
                  draft.status !== 'discarded' && (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => void discard()}
                    >
                      <Trash2 />
                      Discard draft
                    </Button>
                  )}
                {startButton}
              </span>
            </Toolbar>
            {(draft.status === 'queued' || draft.status === 'running') && (
              <StatusMessage tone="loading">
                {draft.status === 'queued'
                  ? 'Waiting for the host to finish other work…'
                  : 'The agent is reviewing the checkout. The draft appears here when it finishes.'}
              </StatusMessage>
            )}
            {(draft.status === 'failed' ||
              draft.status === 'invalid' ||
              draft.status === 'interrupted') &&
              draft.error && (
                <StatusMessage
                  variant="notice"
                  tone={draft.status === 'interrupted' ? 'warning' : 'error'}
                >
                  {draft.error}
                </StatusMessage>
              )}
            {draft.status === 'ready' && draft.error && (
              <StatusMessage variant="notice" tone="warning">
                {draft.error}
              </StatusMessage>
            )}
            {draft.status === 'published' && draft.published && (
              <StatusMessage variant="notice" tone="success">
                Published as {eventLabels[draft.published.event]} ·{' '}
                {draft.published.inline} line{' '}
                {draft.published.inline === 1 ? 'comment' : 'comments'},{' '}
                {draft.published.inBody} in the review body
                {draft.published.headMoved
                  ? ' (the pull request had moved past the reviewed commit)'
                  : ''}
                .
              </StatusMessage>
            )}
            {headMoved && (
              <StatusMessage variant="notice" tone="warning">
                The pull request has new commits since this review. Publishing
                stays bound to {shortSha(draft.headSha)}; start a new review to
                cover the latest changes.
              </StatusMessage>
            )}
            {draft.summary && (
              <div className="px-3 py-2">
                <Text
                  as="p"
                  size="xs"
                  tone="muted"
                  weight="medium"
                  className="mb-1"
                >
                  Summary
                </Text>
                <Text as="div" size="xs" relaxed>
                  <MessageBody body={draft.summary} />
                </Text>
              </div>
            )}
            {draft.status === 'ready' &&
              !draft.findings.length &&
              !draft.summary && (
                <StatusMessage tone="success">
                  The agent found nothing to report.
                </StatusMessage>
              )}
            {draft.filtered > 0 && (
              <HelperText>
                {draft.filtered} more{' '}
                {draft.filtered === 1 ? 'finding was' : 'findings were'} left
                out by the profile’s types, severity or limit.
              </HelperText>
            )}
            {error && <StatusMessage tone="error">{error}</StatusMessage>}
            <ListGroup as="div">
              {draft.findings.map(finding => (
                <ReviewFindingCard
                  key={`${finding.id}:${draft.revision}`}
                  finding={finding}
                  editable={editable}
                  pending={pending}
                  onChange={changes => change(finding, changes)}
                  onSaveRule={setRule}
                />
              ))}
            </ListGroup>
          </>
        )}
      </div>
      {draft?.status === 'ready' && (
        <ReviewPublishBar
          key={draft.id}
          api={api}
          draft={draft}
          blockedReason={blockedReason}
          onPublished={drafts.upsert}
        />
      )}
      {starting && (
        <StartReviewDialog
          open
          onOpenChange={setStarting}
          api={api}
          hostId={hostId}
          references={[reference]}
          defaultDirectory={defaultDirectory}
          onStarted={started => {
            for (const item of started) drafts.upsert(item);
            if (started[0]) setSelectedId(started[0].id);
          }}
          onOpenSettings={onOpenSettings}
        />
      )}
      {rule && (
        <SaveRuleDialog
          api={api}
          repository={reference.repository}
          path={rule.path}
          initialText={
            rule.state === 'discarded'
              ? `Do not report: ${rule.body}`
              : rule.body
          }
          onSaved={() => undefined}
          onClose={() => setRule(null)}
        />
      )}
    </div>
  );
}
