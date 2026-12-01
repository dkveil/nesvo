import { Panel } from '@/shared/ui/panel';
import type { CodeComment } from '@nesvo/contracts';
import { FileCode2 } from 'lucide-react';
import { CodeBlock } from '@/shared/ui/code-block';
import { Disclosure } from '@/shared/ui/disclosure';
import { Hint } from '@/shared/ui/tooltip';
import { commentFullLocation, commentLocation } from './location';
import { ListItem, List } from '@/shared/ui/list';
import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';

const messageWidth = { maxWidth: '85%' };

function CodeCommentCard({ comment }: { comment: CodeComment }) {
  return (
    <Panel asChild surface="raised" className="px-2.5 py-2">
      <ListItem data-slot="code-comment-card">
        <Hint label={commentFullLocation(comment)}>
          <HelperText className="flex min-w-0 items-center gap-1.5">
            <FileCode2 aria-hidden="true" className="size-3.5 shrink-0" />
            <Text mono className="truncate">
              {commentLocation(comment)}
            </Text>
          </HelperText>
        </Hint>
        <Text
          as="p"
          size="ui"
          relaxed
          className="mt-1 break-words whitespace-pre-wrap"
        >
          {comment.body}
        </Text>
        {comment.snippet && (
          <Disclosure title="Diff lines" className="mt-1">
            <CodeBlock
              aria-label={`Diff lines for ${commentFullLocation(comment)}`}
              code={comment.snippet}
              maxHeightClassName="max-h-60"
            />
          </Disclosure>
        )}
      </ListItem>
    </Panel>
  );
}

export function CodeCommentCards({
  comments,
}: {
  comments: readonly CodeComment[];
}) {
  return (
    <List
      aria-label="Code comments"
      className="flex w-full flex-col gap-1.5 self-end"
      style={messageWidth}
    >
      {comments.map(comment => (
        <CodeCommentCard key={comment.id} comment={comment} />
      ))}
    </List>
  );
}
