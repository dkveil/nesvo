import {
  HostRequestError,
  RequestEnvelope,
  isMethodName,
  methods,
  type MethodName,
  type ResponseEnvelope,
} from '@nesvo/contracts-next';
import { z } from 'zod';

export type Handler<M extends MethodName> = (
  params: z.infer<(typeof methods)[M]['params']>,
) => Promise<z.input<(typeof methods)[M]['result']>>;

export type DomainRouter = {
  domain: string;
  handlers: { [M in MethodName]?: Handler<M> };
};

export type Diagnostics = (message: string) => void;

const failure = (
  id: string | null,
  code: HostRequestError['code'],
  message: string,
): ResponseEnvelope => ({
  type: 'response',
  id,
  ok: false,
  error: { code, message },
});

const requestId = (raw: unknown): string | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const id = (raw as { id?: unknown }).id;
  return typeof id === 'string' && id.length <= 128 ? id : null;
};

export const createRouter = (
  routers: readonly DomainRouter[],
  diagnostics: Diagnostics,
) => {
  const byDomain = new Map(routers.map(router => [router.domain, router]));
  return async (raw: unknown): Promise<ResponseEnvelope> => {
    const envelope = RequestEnvelope.safeParse(raw);
    if (!envelope.success)
      return failure(
        requestId(raw),
        'invalid_request',
        'The request is not a valid Nesvo Next request envelope.',
      );
    const { id, method } = envelope.data;
    if (!isMethodName(method))
      return failure(id, 'unknown_method', `Unknown method: ${method}.`);
    const domain = byDomain.get(method.split('.')[0] ?? '');
    const handler = domain?.handlers[method] as
      ((params: unknown) => Promise<unknown>) | undefined;
    if (!handler)
      return failure(id, 'unknown_method', `Unknown method: ${method}.`);
    const params = methods[method].params.safeParse(envelope.data.params ?? {});
    if (!params.success)
      return failure(
        id,
        'invalid_params',
        `Invalid parameters for ${method}: ${z.prettifyError(params.error)}`,
      );
    try {
      const result = methods[method].result.parse(await handler(params.data));
      return { type: 'response', id, ok: true, result };
    } catch (error) {
      if (error instanceof HostRequestError)
        return failure(id, error.code, error.message);
      diagnostics(
        `Request ${method} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return failure(id, 'internal', `The host could not complete ${method}.`);
    }
  };
};
