import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/shared/ui/button';
import { Panel } from '@/shared/ui/panel';
import { StatusMessage } from '@/shared/ui/status-message';

type Props = { children: ReactNode };

type State = {
  error: Error | null;
  componentStack: string;
  copy: 'idle' | 'copied' | 'failed' | 'logs-failed';
};

const MAX_DETAIL_CHARACTERS = 16_000;

export class AppErrorBoundary extends Component<Props, State> {
  override state: State = { error: null, componentStack: '', copy: 'idle' };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return {
      error: error instanceof Error ? error : new Error(String(error)),
      copy: 'idle',
    };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    const failure = error instanceof Error ? error : new Error(String(error));
    const componentStack = (info.componentStack ?? '').slice(
      0,
      MAX_DETAIL_CHARACTERS,
    );
    this.setState({ componentStack });
    try {
      window.nesvo?.reportError({
        kind: 'render',
        message: failure.message.slice(0, 2000),
        stack: failure.stack?.slice(0, MAX_DETAIL_CHARACTERS),
        componentStack,
      });
    } catch {
      return;
    }
  }

  private details() {
    const { error, componentStack } = this.state;
    return [
      `Nesvo window error: ${error?.message ?? 'Unknown error'}`,
      error?.stack ?? '',
      componentStack,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  private copyDetails = () => {
    void navigator.clipboard.writeText(this.details()).then(
      () => this.setState({ copy: 'copied' }),
      () => this.setState({ copy: 'failed' }),
    );
  };

  private openLogs = () => {
    this.setState({ copy: 'idle' });
    void window.nesvo
      ?.openLogs()
      .catch(() => this.setState({ copy: 'logs-failed' }));
  };

  override render() {
    if (!this.state.error) return this.props.children;
    const { copy } = this.state;
    return (
      <Panel asChild>
        <main className="h-screen items-center justify-center gap-2">
          <StatusMessage
            tone="error"
            variant="notice"
            className="w-full max-w-2xl"
            title="Something went wrong in this window"
            actions={
              <>
                <Button size="md" onClick={() => window.location.reload()}>
                  Reload window
                </Button>
                <Button size="md" variant="outline" onClick={this.copyDetails}>
                  Copy details
                </Button>
                {window.nesvo && (
                  <Button size="md" variant="ghost" onClick={this.openLogs}>
                    Open logs
                  </Button>
                )}
              </>
            }
          >
            Work on your computers keeps running. Reload the window to continue,
            or copy the details to report the problem.
          </StatusMessage>
          {copy !== 'idle' && (
            <StatusMessage tone={copy === 'copied' ? 'success' : 'error'}>
              {copy === 'copied'
                ? 'Details copied.'
                : copy === 'logs-failed'
                  ? 'The logs folder could not be opened.'
                  : 'The details could not be copied.'}
            </StatusMessage>
          )}
        </main>
      </Panel>
    );
  }
}
