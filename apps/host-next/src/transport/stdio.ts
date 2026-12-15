import { createInterface } from 'node:readline';
import { MALFORMED, type HostTransport } from './transport.ts';

const MAX_LINE = 1024 * 1024;

export const stdioTransport = (): HostTransport => {
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  async function* incoming() {
    for await (const line of lines) {
      if (!line.trim()) continue;
      if (line.length > MAX_LINE) {
        yield MALFORMED;
        continue;
      }
      try {
        yield JSON.parse(line) as unknown;
      } catch {
        yield MALFORMED;
      }
    }
  }
  return {
    incoming: incoming(),
    send: message => {
      process.stdout.write(`${JSON.stringify(message)}\n`);
    },
  };
};
