import { ListGroup } from '@/shared/ui/list-group';
import { useMemo, useState } from 'react';
import { parsePatchFiles, type FileDiffMetadata } from '@pierre/diffs';
import { ChangedFileRow, DiffStat } from '@/entities/file-change';
import { DiffFileView } from '@/features/diff-viewer/diff-file-view';
import { WrapToggle } from '@/features/diff-viewer/diff-view-toggles';
import { useDiffWrap } from '@/features/diff-viewer/use-diff-wrap';
import { Separator } from '@/shared/ui/separator';
import { Text } from '@/shared/ui/text';
import { HelperText } from '@/shared/ui/helper-text';
import { Panel } from '@/shared/ui/panel';

const patchFiles = (patch: string) => {
  try {
    return parsePatchFiles(patch).flatMap(item => item.files);
  } catch {
    return [];
  }
};

const counts = (file: FileDiffMetadata) =>
  file.hunks.reduce(
    (total, hunk) => ({
      additions: total.additions + hunk.additionLines,
      deletions: total.deletions + hunk.deletionLines,
    }),
    { additions: 0, deletions: 0 },
  );

const ignoreSelection = () => undefined;

export function WorkerDiff({
  patch,
  truncated,
}: {
  patch: string;
  truncated: boolean;
}) {
  const [path, setPath] = useState('');
  const [wrap] = useDiffWrap();
  const files = useMemo(
    () => patchFiles(patch).map(file => ({ file, ...counts(file) })),
    [patch],
  );
  const selected =
    files.find(item => item.file.name === path)?.file ?? files[0]?.file;
  const totals = files.reduce(
    (sum, file) => ({
      additions: sum.additions + file.additions,
      deletions: sum.deletions + file.deletions,
    }),
    { additions: 0, deletions: 0 },
  );
  return (
    <section aria-label="Worker diff" className="min-w-0">
      <Separator />
      <Text
        as="div"
        size="xs"
        tone="muted"
        className="flex items-center gap-2 px-2 py-1"
      >
        <span>
          {files.length} {files.length === 1 ? 'file' : 'files'}{' '}
          {truncated ? 'shown' : 'changed'}
        </span>
        <DiffStat {...totals} />
        <div className="ml-auto">
          <WrapToggle />
        </div>
      </Text>
      <Separator />
      {!!files.length && (
        <ListGroup
          as="nav"
          aria-label="Changed files"
          className="max-h-32 overflow-auto"
        >
          {files.map(({ file, additions, deletions }) => (
            <ChangedFileRow
              key={file.name}
              path={file.name}
              selected={selected === file}
              additions={additions}
              deletions={deletions}
              mainProps={{
                'aria-label': `View changes in ${file.name}`,
                'aria-pressed': selected === file,
              }}
              onClick={() => setPath(file.name)}
            />
          ))}
        </ListGroup>
      )}
      {selected && selected.unifiedLineCount > 0 ? (
        <Panel
          asChild
          surface="code"
          data-worker-diff-lines
          className="max-h-80 min-h-16 overflow-auto"
        >
          <div>
            <DiffFileView
              key={selected.name}
              diff={selected}
              patch={patch}
              wrap={wrap}
              commentable={false}
              selectable
              draft={null}
              onDraftRange={ignoreSelection}
              renderDraft={ignoreSelection}
            />
          </div>
        </Panel>
      ) : (
        <HelperText className="px-2 py-4">
          {selected
            ? 'No text lines changed.'
            : patch
              ? 'The diff could not be displayed.'
              : 'No committed changes.'}
        </HelperText>
      )}
    </section>
  );
}
