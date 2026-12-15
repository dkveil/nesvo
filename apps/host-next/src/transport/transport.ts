export type HostTransport = {
  incoming: AsyncIterable<unknown>;
  send: (message: unknown) => void;
};

export const MALFORMED = Symbol('malformed');
