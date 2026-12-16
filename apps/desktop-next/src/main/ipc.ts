import {
  ipcMain,
  shell,
  type IpcMainInvokeEvent,
  type WebContents,
} from 'electron';
import { HostRequestError, type MethodName } from '@nesvo/contracts-next';
import { ZodError } from 'zod';
import { CHANNEL_PREFIX, type IpcResult } from '../shared/connection.ts';
import { ExternalLink } from '../shared/links.ts';
import { RENDERER_METHODS } from '../shared/renderer-methods.ts';
import type { HostConnection } from './host-connection.ts';

const toResult = async (work: () => Promise<unknown>): Promise<IpcResult> => {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof HostRequestError)
      return { ok: false, code: error.code, message: error.message };
    if (error instanceof ZodError)
      return {
        ok: false,
        code: 'invalid_params',
        message:
          'Nesvo received invalid data for this action. Reload the window and try again.',
      };
    return { ok: false, code: 'internal', message: 'This action failed.' };
  }
};

export const registerIpc = (
  window: () => WebContents | null,
  host: HostConnection,
) => {
  const authorized = (event: IpcMainInvokeEvent) => {
    const contents = window();
    return (
      contents !== null &&
      event.sender === contents &&
      event.senderFrame === contents.mainFrame
    );
  };
  const handle = (name: string, work: (params: unknown) => Promise<unknown>) =>
    ipcMain.handle(`${CHANNEL_PREFIX}${name}`, (event, params: unknown) =>
      authorized(event)
        ? toResult(() => work(params))
        : {
            ok: false,
            code: 'invalid_request',
            message: 'Unauthorized caller.',
          },
    );
  handle('connection.state', async () => host.state());
  handle('connection.retry', async () => {
    await host.retry();
    return host.state();
  });
  handle('links.open', async url => {
    await shell.openExternal(ExternalLink.parse(url));
    return null;
  });
  for (const method of RENDERER_METHODS)
    handle(method, params =>
      host.request(method as MethodName, params as never),
    );
};
