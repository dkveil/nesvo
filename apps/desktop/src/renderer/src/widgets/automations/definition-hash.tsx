import { shortHash } from '@/features/edit-automation';
import { Text } from '@/shared/ui/text';
import { Hint } from '@/shared/ui/tooltip';

export function DefinitionHash({ hash }: { hash: string }) {
  return (
    <Hint label={hash}>
      <Text mono>{shortHash(hash)}</Text>
    </Hint>
  );
}
