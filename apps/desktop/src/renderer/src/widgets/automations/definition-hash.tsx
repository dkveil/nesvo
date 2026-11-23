import { shortHash } from '@/features/edit-automation';
import { Hint } from '@/shared/ui/tooltip';

export function DefinitionHash({ hash }: { hash: string }) {
  return (
    <Hint label={hash}>
      <span className="font-mono">{shortHash(hash)}</span>
    </Hint>
  );
}
