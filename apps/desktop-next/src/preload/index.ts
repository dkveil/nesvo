import { contextBridge, ipcRenderer } from 'electron';
import {
  HostEvent,
  HostRequestError,
  methods,
  type MethodParams,
  type MethodResult,
} from '@nesvo/contracts-next';
import {
  CHANNEL_PREFIX,
  CONNECTION_CHANNEL,
  ConnectionState,
  EVENT_CHANNEL,
  IpcResult,
} from '../shared/connection.ts';
import { ExternalLink } from '../shared/links.ts';
import type { RendererMethod } from '../shared/renderer-methods.ts';

const unwrap = async (channel: string, params?: unknown) => {
  const result = IpcResult.parse(
    await ipcRenderer.invoke(`${CHANNEL_PREFIX}${channel}`, params),
  );
  if (!result.ok)
    throw new HostRequestError(
      result.code as HostRequestError['code'],
      result.message,
    );
  return result.value;
};

const call =
  <M extends RendererMethod>(method: M) =>
  async (params: MethodParams<M>): Promise<MethodResult<M>> =>
    methods[method].result.parse(
      await unwrap(method, methods[method].params.parse(params)),
    ) as MethodResult<M>;

const api = {
  connection: {
    state: async () => ConnectionState.parse(await unwrap('connection.state')),
    retry: async () => ConnectionState.parse(await unwrap('connection.retry')),
    onChange: (listener: (state: ConnectionState) => void) => {
      const receive = (_event: unknown, payload: unknown) => {
        const parsed = ConnectionState.safeParse(payload);
        if (parsed.success) listener(parsed.data);
      };
      ipcRenderer.on(CONNECTION_CHANNEL, receive);
      return () => {
        ipcRenderer.off(CONNECTION_CHANNEL, receive);
      };
    },
  },
  host: {
    health: call('host.health'),
  },
  providers: {
    status: call('providers.status'),
    catalog: call('providers.catalog'),
    modes: call('providers.modes'),
  },
  sessions: {
    list: call('sessions.list'),
    create: call('sessions.create'),
    get: call('sessions.get'),
    send: call('sessions.send'),
    stop: call('sessions.stop'),
  },
  approvals: {
    decide: call('approvals.decide'),
  },
  settings: {
    get: call('settings.get'),
    setFullAccess: call('settings.setFullAccess'),
  },
  view: {
    get: call('view.get'),
    select: call('view.select'),
  },
  links: {
    open: async (url: string) => {
      await unwrap('links.open', ExternalLink.parse(url));
    },
  },
  events: {
    subscribe: (listener: (event: HostEvent) => void) => {
      const receive = (_event: unknown, payload: unknown) => {
        const parsed = HostEvent.safeParse(payload);
        if (parsed.success) listener(parsed.data);
      };
      ipcRenderer.on(EVENT_CHANNEL, receive);
      return () => {
        ipcRenderer.off(EVENT_CHANNEL, receive);
      };
    },
  },
};

export type NesvoNextApi = typeof api;

contextBridge.exposeInMainWorld('nesvoNext', api);
