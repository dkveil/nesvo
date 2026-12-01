import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { parsePatchFiles, type FileDiffMetadata } from '@pierre/diffs';
import { FileCode2, FolderOpen, Maximize2, WrapText } from 'lucide-react';
import type { AgentCommentTarget } from '@/features/code-comments/agent-target';
import { CodeCommentForm } from '@/features/diff-viewer/code-comment-form';
import { DiffFileView } from '@/features/diff-viewer/diff-file-view';
import { DiffFullscreen } from '@/features/diff-viewer/diff-fullscreen';
import { lineRangeDescription } from '@/features/diff-viewer/line-range';
import {
  codeCommentOf,
  useCommentDraft,
} from '@/features/diff-viewer/use-comment-draft';
import { useDiffWrap } from '@/features/diff-viewer/use-diff-wrap';
import { reviewStatusLabels, type Review } from '@/entities/review';
import { CodeBlock } from '@/shared/ui/code-block';
import { Disclosure } from '@/shared/ui/disclosure';
import { Panel, PanelAction } from '@/shared/ui/panel';
import { SidePanel, SidePanelHeader } from '@/shared/ui/side-panel';
import { StatusMessage } from '@/shared/ui/status-message';
import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';
import { Separator } from '@/shared/ui/separator';
import { ChangedFileRow } from '@/entities/file-change/changed-file-row';

type Props = {
  review: Review;
  selectedPath?: string;
  onSelectPath: (path: string) => void;
  onClose: () => void;
  onFiles: () => void;
  agentComments: AgentCommentTarget;
};

const rawPatchHeight = { maxHeight: '45%' };
const fileListHeight = { maxHeight: '25%' };

function parseReview(review: Review) {
  try {
    const files = parsePatchFiles(review.diff.patch, {
      cacheKeyPrefix: review.id,
      throwOnError: true,
    }).flatMap(patch => patch.files);
    const indexed = new Map(files.map(file => [file.name, file]));
    const blocks = review.diff.patch
      .split(/(?=^diff --git )/m)
      .filter(block => block.startsWith('diff --git '));
    const metadata = new Map<string, string>();
    if (blocks.length === files.length) {
      files.forEach((file, index) => {
        const before = blocks[index]?.match(/^old type\/mode (.+)$/m)?.[1];
        const after = blocks[index]?.match(/^new type\/mode (.+)$/m)?.[1];
        const display = (value: string) =>
          value.replace(
            / (\d+)$/,
            (_, mode: string) => ` · ${mode.padStart(4, '0')}`,
          );
        if (before && after && before !== after)
          metadata.set(file.name, `${display(before)} → ${display(after)}`);
      });
    }
    const complete =
      indexed.size === review.diff.files.length &&
      review.diff.files.every(file => indexed.has(file.path));
    return { files: indexed, metadata, complete };
  } catch {
    return {
      files: new Map<string, FileDiffMetadata>(),
      metadata: new Map<string, string>(),
      complete: false,
    };
  }
}

function PatchSource({
  patch,
  expanded = false,
}: {
  patch: string;
  expanded?: boolean;
}) {
  return (
    <>
      <Separator />
      <Disclosure
        title="Raw patch"
        defaultOpen={expanded}
        className="shrink-0 overflow-y-auto p-1.5"
        style={rawPatchHeight}
        contentClassName="pt-1.5"
      >
        <CodeBlock
          aria-label="Saved patch"
          code={patch}
          maxHeightClassName="max-h-none"
        />
      </Disclosure>
    </>
  );
}

export default function ReviewDiff({
  review,
  selectedPath,
  onSelectPath,
  onClose,
  onFiles,
  agentComments,
}: Props) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const close = useEffectEvent(onClose);
  const path = review.diff.files.some(file => file.path === selectedPath)
    ? selectedPath!
    : (review.diff.files[0]?.path ?? '');
  const [wrap, setWrap] = useDiffWrap();
  const [fullscreen, setFullscreen] = useState(false);
  const [notice, setNotice] = useState('');
  const comments = useCommentDraft();
  const parsed = useMemo(() => parseReview(review), [review]);
  const selectedFile = parsed.files.get(path);
  const fileInfo = review.diff.files.find(file => file.path === path);
  const counts = (file: FileDiffMetadata | undefined) =>
    file?.hunks.reduce(
      (sum, hunk) => ({
        added: sum.added + hunk.additionLines,
        removed: sum.removed + hunk.deletionLines,
      }),
      { added: 0, removed: 0 },
    );
  useEffect(() => {
    closeButton.current?.focus();
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !(
          event.target instanceof Element &&
          event.target.closest('[role="dialog"]')
        )
      ) {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, []);
  const renderViewer = (file: FileDiffMetadata) => (
    <DiffFileView
      key={`${review.id}:${path}`}
      diff={file}
      patch={review.diff.patch}
      wrap={wrap}
      commentable={!agentComments.blockedReason}
      draft={comments.draft?.path === path ? comments.draft.range : null}
      onDraftRange={range => {
        comments.open(path, range);
        setNotice('');
      }}
      renderDraft={() =>
        comments.draft && (
          <CodeCommentForm
            location={`${comments.draft.path} ${lineRangeDescription(comments.draft.range)}`}
            value={comments.draft.body}
            targets={[
              {
                value: 'agent',
                label: 'Send to agent',
                blockedReason: agentComments.blockedReason,
              },
            ]}
            target="agent"
            onChange={comments.edit}
            onTargetChange={() => undefined}
            onSubmit={() => {
              if (!comments.draft) return;
              if (agentComments.add(codeCommentOf(comments.draft, file))) {
                comments.close();
                setNotice(`Added to the composer of ${agentComments.title}.`);
              } else setNotice('The composer already holds 20 code comments.');
            }}
            onCancel={comments.close}
          />
        )
      }
    />
  );
  const fallback = (
    <HelperText className="p-4">
      This change cannot be displayed as numbered lines. Open the raw patch to
      inspect the saved content.
    </HelperText>
  );
  return (
    <SidePanel
      kind="diff"
      resizeLabel="Resize saved diff panel"
      role="region"
      aria-label="Saved result diff"
      data-review-id={review.id}
      data-review-version={review.version}
    >
      <SidePanelHeader
        closeLabel="Close diff"
        onClose={onClose}
        closeRef={closeButton}
        icon={FileCode2}
        title={`Result v${review.version}`}
        meta={reviewStatusLabels[review.status]}
      >
        <PanelAction label="Browse workspace files" onClick={onFiles}>
          <FolderOpen />
        </PanelAction>
        <PanelAction
          label="Wrap diff lines"
          pressed={wrap}
          onClick={() => setWrap(!wrap)}
        >
          <WrapText />
        </PanelAction>
        <PanelAction
          label="Open this file in fullscreen"
          disabled={!selectedFile || selectedFile.unifiedLineCount === 0}
          onClick={() => setFullscreen(true)}
        >
          <Maximize2 />
        </PanelAction>
      </SidePanelHeader>
      <div className="shrink-0 px-3 py-2.5">
        <Text as="p" size="ui" weight="medium" className="truncate">
          {review.title}
        </Text>
        <HelperText className="mt-1">
          Saved changes · Start → end of this turn
        </HelperText>
      </div>
      <Separator />
      {review.diff.status !== 'complete' && (
        <StatusMessage variant="notice" tone="warning" className="m-1.5">
          {review.diff.detail ??
            'A complete diff is unavailable for this result.'}
        </StatusMessage>
      )}
      {review.diff.status === 'complete' && !parsed.complete && (
        <StatusMessage variant="notice" tone="warning" className="m-1.5">
          Some changes cannot be displayed as numbered lines. The raw patch
          below retains the saved result.
        </StatusMessage>
      )}
      <nav
        aria-label="Changed files"
        className="shrink-0 space-y-px overflow-auto p-1.5"
        style={fileListHeight}
      >
        {review.diff.files.map(file => {
          const stat = counts(parsed.files.get(file.path));
          const selected = path === file.path;
          return (
            <ChangedFileRow
              key={file.path}
              path={file.path}
              selected={selected}
              additions={stat?.added ?? null}
              deletions={stat?.removed ?? null}
              mainProps={{
                'aria-label': `View changes in ${file.path}`,
                'aria-pressed': selected,
                'aria-current': undefined,
              }}
              onClick={() => onSelectPath(file.path)}
            />
          );
        })}
      </nav>
      <Separator />
      {notice && (
        <StatusMessage tone="success" className="shrink-0 px-3 py-1">
          {notice}
        </StatusMessage>
      )}
      {notice && <Separator />}
      {parsed.metadata.has(path) && (
        <HelperText className="shrink-0 px-4 py-2" aria-label="File metadata">
          {parsed.metadata.get(path)}
        </HelperText>
      )}
      {parsed.metadata.has(path) && <Separator />}
      <Panel
        asChild
        surface="code"
        data-testid="saved-diff-content"
        data-file-path={path}
        className="flex-1 overflow-auto"
      >
        <div>
          {selectedFile && selectedFile.unifiedLineCount > 0 ? (
            !fullscreen && renderViewer(selectedFile)
          ) : fileInfo && parsed.metadata.has(path) ? (
            <HelperText className="p-4">
              File metadata changed. No text lines changed. The raw patch
              preserves the exact details.
            </HelperText>
          ) : fileInfo ? (
            fallback
          ) : (
            <HelperText className="p-4">
              No file changes were recorded.
            </HelperText>
          )}
        </div>
      </Panel>
      <DiffFullscreen
        path={fullscreen && selectedFile ? path : null}
        onClose={() => setFullscreen(false)}
      >
        {selectedFile && renderViewer(selectedFile)}
      </DiffFullscreen>
      {review.diff.patch && (
        <PatchSource
          key={review.id}
          patch={review.diff.patch}
          expanded={!parsed.complete}
        />
      )}
    </SidePanel>
  );
}
