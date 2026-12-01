import { useMemo } from 'react';
import { parsePatchFiles } from '@pierre/diffs';
import { FileDiff, Folder } from 'lucide-react';
import { ChangedFileRow, DiffStat } from '@/entities/file-change';
import type { Review } from '@/entities/review';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { FileTypeIcon } from '@/shared/ui/file-type-icon';
import { Separator } from '@/shared/ui/separator';
import { Text } from '@/shared/ui/text';

type Counts = { additions: number; deletions: number };
type Change = Counts & { path: string; name: string };
type FolderNode = Counts & {
  folders: Map<string, FolderNode>;
  files: Change[];
};

const folder = (): FolderNode => ({
  folders: new Map(),
  files: [],
  additions: 0,
  deletions: 0,
});

function changesTree(review: Review) {
  const counts = new Map<string, Counts>();
  try {
    const patches = parsePatchFiles(review.diff.patch, {
      cacheKeyPrefix: review.id,
      throwOnError: true,
    });
    for (const patch of patches)
      for (const file of patch.files)
        counts.set(
          file.name,
          file.hunks.reduce(
            (total, hunk) => ({
              additions: total.additions + hunk.additionLines,
              deletions: total.deletions + hunk.deletionLines,
            }),
            { additions: 0, deletions: 0 },
          ),
        );
  } catch {
    return null;
  }
  const root = folder();
  for (const { path } of review.diff.files) {
    const lines = counts.get(path) ?? { additions: 0, deletions: 0 };
    const segments = path.split('/');
    const name = segments.pop() ?? path;
    let node = root;
    for (const segment of segments) {
      node.additions += lines.additions;
      node.deletions += lines.deletions;
      const child = node.folders.get(segment) ?? folder();
      node.folders.set(segment, child);
      node = child;
    }
    node.additions += lines.additions;
    node.deletions += lines.deletions;
    node.files.push({ path, name, ...lines });
  }
  return root;
}

function TreeRows({
  node,
  onOpen,
}: {
  node: FolderNode;
  onOpen: (path: string) => void;
}) {
  return (
    <>
      {[...node.folders].map(([name, child]) => (
        <Disclosure
          mode="native"
          key={name}
          title={name}
          icon={<Folder />}
          meta={
            <DiffStat additions={child.additions} deletions={child.deletions} />
          }
          lazyContent
        >
          <TreeRows node={child} onOpen={onOpen} />
        </Disclosure>
      ))}
      {node.files.map(file => (
        <ChangedFileRow
          key={file.path}
          path={file.name}
          leading={<FileTypeIcon name={file.name} />}
          additions={file.additions}
          deletions={file.deletions}
          mainProps={{ title: file.path }}
          onClick={() => onOpen(file.path)}
        />
      ))}
    </>
  );
}

export function TurnChanges({
  review,
  onOpen,
}: {
  review: Review;
  onOpen: (id: string, path?: string) => void;
}) {
  const tree = useMemo(() => changesTree(review), [review]);
  const count = review.diff.files.length;
  return (
    <section aria-label="Turn changes" className="space-y-1">
      <Separator />
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
        <Text
          as="div"
          size="xs"
          weight="medium"
          className="flex items-center gap-2"
        >
          <span>
            {count === 1 ? '1 changed file' : count + ' changed files'}
          </span>
          {tree && (
            <DiffStat additions={tree.additions} deletions={tree.deletions} />
          )}
        </Text>
        <Button size="xs" variant="ghost" onClick={() => onOpen(review.id)}>
          <FileDiff />
          Open diff
        </Button>
      </div>
      {tree && (
        <TreeRows node={tree} onOpen={path => onOpen(review.id, path)} />
      )}
    </section>
  );
}
