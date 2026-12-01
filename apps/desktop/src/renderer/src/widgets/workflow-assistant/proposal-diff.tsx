import { useMemo } from 'react';
import { parseDiffFromFile, type FileDiffMetadata } from '@pierre/diffs';
import { DiffFileView } from '@/features/diff-viewer/diff-file-view';
import { CodeBlock } from '@/shared/ui/code-block';

type Props = {
  name: string;
  before: string;
  after: string;
};

function parse(name: string, before: string, after: string) {
  try {
    return parseDiffFromFile(
      { name, contents: before },
      { name, contents: after },
      undefined,
      true,
    );
  } catch {
    return null;
  }
}

export function ProposalDiff({ name, before, after }: Props) {
  const fileDiff = useMemo<FileDiffMetadata | null>(
    () => parse(name, before, after),
    [name, before, after],
  );
  const fallback = (
    <CodeBlock
      code={after}
      wrap
      copyable={false}
      maxHeightClassName="max-h-60"
    />
  );
  if (!fileDiff || fileDiff.unifiedLineCount === 0)
    return <div data-assistant-diff={name}>{fallback}</div>;
  return (
    <div data-assistant-diff={name} className="max-h-60 min-w-0 overflow-auto">
      <DiffFileView
        diff={fileDiff}
        patch={after}
        wrap
        commentable={false}
        draft={null}
        onDraftRange={() => undefined}
        renderDraft={() => null}
      />
    </div>
  );
}
