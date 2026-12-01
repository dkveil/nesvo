import { Text } from '@/shared/ui/text';
import { useEffect, useRef } from 'react';
import { SquareTerminal } from 'lucide-react';
import type { Session } from '@/entities/session';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { PanelBody } from '@/shared/ui/panel';
import { SidePanel, SidePanelHeader } from '@/shared/ui/side-panel';
import { StatusMessage } from '@/shared/ui/status-message';
import { CodeBlock } from '@/shared/ui/code-block';

export function ClaudeTerminal({
  session,
  connected,
  onClose,
}: {
  session: Session;
  connected: boolean;
  onClose: () => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const items = session.activities.filter(item => item.kind !== 'thinking');
  useEffect(() => {
    const node = viewport.current;
    if (node && follow.current) node.scrollTop = node.scrollHeight;
  }, [session.activities]);
  const live = session.status === 'running' || session.status === 'stopping';
  return (
    <SidePanel
      kind="terminal"
      resizeLabel="Resize Claude terminal"
      aria-label="Claude terminal"
      focusOnOpen
      onEscape={onClose}
    >
      <SidePanelHeader
        icon={SquareTerminal}
        title="Claude terminal"
        meta={connected ? (live ? 'Live · Read-only' : 'Read-only') : 'Offline'}
        closeLabel="Close Claude terminal"
        onClose={onClose}
      />
      <PanelBody
        ref={viewport}
        onScroll={event => {
          const node = event.currentTarget;
          follow.current =
            node.scrollHeight - node.scrollTop - node.clientHeight < 32;
        }}
        className="px-3 py-4"
      >
        <Text as="div" mono size="xs" className="space-y-3">
          {!items.length && (
            <StatusMessage tone="info">
              Tool calls and output appear here as Claude works.
            </StatusMessage>
          )}
          {session.activityTruncatedRunIds.length > 0 && (
            <StatusMessage tone="info">
              Some activity was truncated.
            </StatusMessage>
          )}
          {items.map(item => (
            <div key={item.runId + '/' + item.id} className="space-y-1">
              <Text
                as="div"
                tone="muted"
                className="flex items-baseline justify-between gap-2"
              >
                <span>{item.title}</span>
                <span>{item.status}</span>
              </Text>
              {item.detail && (
                <Text as="div" breakAnywhere className="whitespace-pre-wrap">
                  {item.kind === 'command' ? '$ ' : ''}
                  {item.kind === 'command'
                    ? item.detail
                    : item.detail
                        .split('\n')
                        .map((line, index) =>
                          item.paths.includes(line) ? (
                            <MiddleTruncatedText key={index} value={line} />
                          ) : (
                            <div key={index}>{line}</div>
                          ),
                        )}
                </Text>
              )}
              {item.output && (
                <CodeBlock
                  code={item.output}
                  variant="flat"
                  wrap
                  copyable={false}
                  maxHeightClassName={null}
                >
                  {item.kind === 'file-change'
                    ? item.output.split('\n').map((line, index) => (
                        <Text
                          key={index}
                          tone={
                            line.startsWith('+')
                              ? 'success'
                              : line.startsWith('-')
                                ? 'error'
                                : undefined
                          }
                        >
                          {line}
                          {'\n'}
                        </Text>
                      ))
                    : item.output}
                </CodeBlock>
              )}
              {item.truncated && <Text tone="muted">Output truncated</Text>}
            </div>
          ))}
        </Text>
      </PanelBody>
    </SidePanel>
  );
}
