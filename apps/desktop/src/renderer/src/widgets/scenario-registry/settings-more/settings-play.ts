import type { DesktopApi } from '@nesvo/contracts';
import { stubApi } from '../fixtures/stub-api';
import { press, pressKey, settle, typeInto, waitFor } from '../scenario-play';

const noop = () => undefined;

export const settingsApi = (overrides: Partial<DesktopApi> = {}) =>
  stubApi({ subscribe: () => noop, ...overrides });

const matches = (element: Element, text: string | RegExp) => {
  const content = element.textContent?.trim() ?? '';
  return typeof text === 'string' ? content === text : text.test(content);
};

export const findButton = (
  text: string | RegExp,
  scope: ParentNode = document,
) =>
  waitFor(() =>
    [...scope.querySelectorAll<HTMLButtonElement>('button')].find(
      button => matches(button, text) && !button.disabled,
    ),
  );

export const clickButton = async (
  text: string | RegExp,
  scope: ParentNode = document,
) => {
  press(await findButton(text, scope));
  await settle();
};

export const clickLabel = async (label: string) => {
  press(await waitFor(() => document.querySelector(`[aria-label="${label}"]`)));
  await settle();
};

export const openSelect = async (find: () => Element | null | undefined) => {
  pressKey(await waitFor(find), 'Enter');
  return waitFor(() => document.querySelector('[role="option"]'));
};

export const chooseOption = async (
  find: () => Element | null | undefined,
  text: string | RegExp,
) => {
  await openSelect(find);
  const option = await waitFor(() =>
    [...document.querySelectorAll('[role="option"]')].find(item =>
      matches(item, text),
    ),
  );
  pressKey(option, 'Enter');
  await settle();
};

export const typeField = async (selector: string, value: string) => {
  typeInto(await waitFor(() => document.querySelector(selector)), value);
  await settle();
};

export const waitForText = (text: string) =>
  waitFor(() =>
    [...document.querySelectorAll<HTMLElement>('body *')].find(
      element =>
        element.childElementCount === 0 && element.textContent?.includes(text),
    ),
  );

type ConfigurationErrorCode = Extract<
  Awaited<ReturnType<DesktopApi['setupProfile']>>,
  { ok: false }
>['code'];

export const configurationError = (
  message: string,
  code: ConfigurationErrorCode = 'unavailable',
) => ({ ok: false as const, code, message, issues: [] });

export const revealText = async (text: string) => {
  (await waitForText(text))?.scrollIntoView({ block: 'center' });
};
