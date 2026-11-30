import type { ComponentProps, ReactNode } from 'react';
import { ListRow } from '@/shared/ui/list-row';
import { DiffStat } from './diff-stat';

type ChangedFileRowProps = Omit<
  ComponentProps<typeof ListRow>,
  | 'title'
  | 'trailing'
  | 'density'
  | 'size'
  | 'tone'
  | 'actionsPlacement'
  | 'disclosure'
  | 'dropIndicator'
> & {
  path: string;
  expanded?: boolean;
  additions?: number | null;
  deletions?: number | null;
  leading?: ReactNode;
};

const splitPath = (path: string) => {
  const index = path.lastIndexOf('/');
  return index < 0
    ? { folder: '', name: path }
    : { folder: path.slice(0, index), name: path.slice(index + 1) };
};

export function ChangedFileRow({
  path,
  expanded,
  additions,
  deletions,
  ...props
}: ChangedFileRowProps) {
  const { folder, name } = splitPath(path);
  return (
    <ListRow
      {...props}
      disclosure={
        expanded === true ? 'open' : expanded === false ? 'closed' : undefined
      }
      title={
        <>
          {folder && <span className="text-muted-foreground">{folder}/</span>}
          <span className="font-medium">{name}</span>
        </>
      }
      trailing={
        additions == null || deletions == null ? (
          'Binary'
        ) : (
          <DiffStat additions={additions} deletions={deletions} />
        )
      }
    />
  );
}
