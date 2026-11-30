import { FileCode2 } from 'lucide-react';
import { Attachment } from '@/shared/ui/attachment';
import { Hint } from '@/shared/ui/tooltip';
import { commentFullLocation, commentLocation } from './location';
import type { PendingCodeComment } from './store';

export function CodeCommentToken({ item }: { item: PendingCodeComment }) {
  return (
    <Hint label={`${commentFullLocation(item.comment)} · ${item.comment.body}`}>
      <Attachment
        layout="inline"
        label="Code comment"
        name={commentLocation(item.comment)}
        icon={<FileCode2 />}
        className="font-mono"
      />
    </Hint>
  );
}
