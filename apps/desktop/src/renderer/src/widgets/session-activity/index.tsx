import { Text } from '@/shared/ui/text';
import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  CircleAlert,
  FilePenLine,
  Search,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { Session } from '@nesvo/contracts';
import {
  activityBatches,
  activityStatusLabels,
  activitySummary,
  batchLabel,
  elapsedLabel,
  runLabel,
  type SessionActivity as Activity,
} from '@/entities/activity';
import { CodeBlock } from '@/shared/ui/code-block';
import { Disclosure } from '@/shared/ui/disclosure';
import { List, ListItem } from '@/shared/ui/list';

export type SessionActivityProps = {
  runId: string;
  items: Activity[];
  startedAt: string | null;
  completedAt: string | null;
  status: Session['status'];
  live: boolean;
  waiting?: boolean;
  truncated: boolean;
  offline?: boolean;
};

const icons = {
  command: Terminal,
  'file-change': FilePenLine,
  read: BookOpen,
  search: Search,
  tool: Wrench,
  thinking: Brain,
};

function ActivityItem({ item }: { item: Activity }) {
  const failed = item.status === 'failed';
  const Icon = failed ? CircleAlert : icons[item.kind];
  return (
    <Disclosure
      mode="native"
      lazyContent
      data-activity-id={item.id}
      data-activity-kind={item.kind}
      data-activity-status={item.status}
      triggerLabel={`Activity: ${item.title}`}
      icon={
        failed ? (
          <Text tone="error" className="flex">
            <Icon />
          </Text>
        ) : (
          <Icon />
        )
      }
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{item.title}</span>
          <Text tone="muted" className="shrink-0">
            {activityStatusLabels[item.status]}
          </Text>
        </span>
      }
      contentClassName="space-y-2 pt-1 pb-2 pl-12"
    >
      <ActivityDetails item={item} />
    </Disclosure>
  );
}

function ActivityDetails({ item }: { item: Activity }) {
  return (
    <>
      {item.completedAt && (
        <Text as="p" size="2xs" tabular>
          {elapsedLabel(item.startedAt, item.completedAt, 0)}
        </Text>
      )}
      {item.paths.length > 0 && (
        <List className="space-y-1">
          {[...new Set(item.paths)].filter(Boolean).map(path => (
            <ListItem key={path}>
              <Text breakAnywhere>{path}</Text>
            </ListItem>
          ))}
        </List>
      )}
      {item.detail && item.kind === 'thinking' && (
        <Text
          as="p"
          aria-label="Thinking"
          size="xs"
          relaxed
          breakAnywhere
          className="max-h-48 overflow-auto whitespace-pre-wrap"
        >
          {item.detail}
        </Text>
      )}
      {item.detail &&
        item.kind !== 'thinking' &&
        !item.paths.includes(item.detail) && (
          <CodeBlock
            aria-label="Activity details"
            code={item.detail}
            wrap
            maxHeightClassName="max-h-48"
          />
        )}
      {item.output && (
        <CodeBlock
          aria-label="Command output"
          code={item.output}
          wrap
          maxHeightClassName="max-h-56"
        />
      )}
      {item.truncated && (
        <Text as="p" size="2xs">
          Only a bounded part of this activity was saved.
        </Text>
      )}
    </>
  );
}

export function SessionActivity({
  runId,
  items,
  startedAt,
  completedAt,
  status,
  live,
  waiting,
  truncated,
  offline = false,
}: SessionActivityProps) {
  const region = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const element = region.current;
    if (!element) return;
    let intersecting = false;
    const updateVisibility = () =>
      setVisible(intersecting && document.visibilityState === 'visible');
    const observer = new IntersectionObserver(entries => {
      intersecting = entries.some(entry => entry.isIntersecting);
      updateVisibility();
    });
    observer.observe(element);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, [live]);
  useEffect(() => {
    if (!live || !visible) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [live, visible]);
  const elapsed =
    startedAt && (completedAt || live)
      ? elapsedLabel(startedAt, completedAt, now)
      : '';
  const label = offline
    ? `Last known: ${status === 'stopping' ? 'Stopping' : 'Working'}`
    : waiting
      ? 'Waiting for children'
      : runLabel(status, elapsed, live);
  const completedTime =
    !live && !offline && completedAt
      ? new Date(completedAt).toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
  const running = live
    ? items.findLast(item => item.status === 'running')
    : undefined;
  const failures = items.filter(item => item.status === 'failed').length;
  const summary = live ? '' : activitySummary(items);

  return (
    <section
      ref={region}
      aria-label={`Activity for run ${runId}`}
      data-run-id={runId}
      className="min-w-0"
    >
      <Text as="div" tone="muted">
        <Disclosure
          mode="native"
          lazyContent
          triggerLabel="Toggle activity"
          title={
            <Text tone={live ? 'default' : 'muted'}>
              {summary && (
                <Text tone="default" weight="medium" className="mr-2">
                  Activity · {summary}
                </Text>
              )}
              <Text
                tabular
                className="activity-shimmer"
                data-animate={live && visible && !waiting}
              >
                {label}
              </Text>
              {completedTime && (
                <Text size="2xs" tabular className="ml-2">
                  {completedTime}
                </Text>
              )}
              {running && (
                <Text size="xs" className="ml-2" data-activity-current>
                  · {running.title}
                </Text>
              )}
              {failures > 0 && (
                <Text size="2xs" tone="error" className="ml-2">
                  {failures} failed
                </Text>
              )}
            </Text>
          }
          contentClassName="max-h-80 space-y-px overflow-y-auto pt-1 pl-2"
        >
          <ActivityRows items={items} truncated={truncated} />
        </Disclosure>
      </Text>
    </section>
  );
}

function ActivityRows({
  items,
  truncated,
}: Pick<SessionActivityProps, 'items' | 'truncated'>) {
  const batches = activityBatches(items);
  return (
    <>
      {batches.map(batch => {
        if (batch.items.length === 1)
          return <ActivityItem key={batch.id} item={batch.items[0]!} />;
        const Icon = icons[batch.kind];
        return (
          <Disclosure
            mode="native"
            lazyContent
            key={batch.id}
            triggerLabel={`Toggle ${batch.kind} activity`}
            icon={<Icon />}
            title={batchLabel(batch)}
            contentClassName="space-y-px py-0 pl-5"
          >
            {batch.items.map(item => (
              <ActivityItem key={item.id} item={item} />
            ))}
          </Disclosure>
        );
      })}
      {items.length === 0 && (
        <p className="px-2 py-1">No saved tool activity for this turn.</p>
      )}
      {truncated && (
        <Text as="p" size="2xs" className="px-2 py-1">
          Some session activity was omitted by the saved-history limit.
        </Text>
      )}
    </>
  );
}
