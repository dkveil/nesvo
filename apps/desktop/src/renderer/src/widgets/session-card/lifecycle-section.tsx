import { sessionLastActivityAt, type Session } from '@/entities/session';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { RelativeTime } from '@/shared/ui/relative-time';

type Props = { session: Session };

export function LifecycleSection({ session }: Props) {
  const lastActivity = sessionLastActivityAt(session);
  return (
    <section
      aria-label="Lifecycle"
      data-session-lifecycle-section=""
      className="px-1.5 py-2"
    >
      <KeyValueList
        className="px-2.5"
        entries={[
          {
            key: 'created',
            label: 'Created',
            value: <RelativeTime at={session.createdAt} ago />,
          },
          {
            key: 'last-activity',
            label: 'Last activity',
            value: <RelativeTime at={lastActivity} ago />,
          },
          ...(session.archivedAt
            ? [
                {
                  key: 'archived',
                  label: 'Archived',
                  value: <RelativeTime at={session.archivedAt} ago />,
                },
              ]
            : []),
        ]}
      />
    </section>
  );
}
