import { on } from 'node:events';
import { resolveDataDirectory, startHost } from '@nesvo/host-next';

const port = process.parentPort;

async function* incoming() {
  for await (const [event] of on(port, 'message', { close: ['close'] }))
    yield (event as { data: unknown }).data;
}

const fail = (error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(2);
};

try {
  const host = startHost({
    directory: resolveDataDirectory(),
    transport: {
      incoming: incoming(),
      send: message => port.postMessage(message),
    },
  });
  process.once('SIGTERM', () => {
    void host.shutdown().then(() => process.exit(0));
  });
  host.done.then(() => process.exit(0), fail);
} catch (error) {
  fail(error);
}
