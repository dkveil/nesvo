import { resolveDataDirectory, startHost } from './host.ts';
import { stdioTransport } from './transport/stdio.ts';

const fail = (error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(2);
};

try {
  const host = startHost({
    directory: resolveDataDirectory(),
    transport: stdioTransport(),
  });
  const stop = () => {
    void host.shutdown().then(() => process.exit(0));
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  process.stderr.write('nesvo-next host ready\n');
  host.done.then(() => process.exit(0), fail);
} catch (error) {
  fail(error);
}
