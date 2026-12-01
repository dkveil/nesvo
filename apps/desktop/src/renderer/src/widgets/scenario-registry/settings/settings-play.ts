import {
  openMenu,
  press,
  pressKey,
  settle,
  typeInto,
  waitFor,
} from '../scenario-play';

const matches = (element: Element, text: string | RegExp) => {
  const content = element.textContent?.trim() ?? '';
  return typeof text === 'string' ? content === text : text.test(content);
};

export const findButton = (text: string | RegExp, scope = 'body') =>
  waitFor(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        `${scope} button, ${scope} [role="menuitem"]`,
      ),
    ].find(element => matches(element, text)),
  );

export const findLabelled = (label: string) =>
  waitFor(() => document.querySelector(`[aria-label="${label}"]`));

export const findById = (id: string) =>
  waitFor(() => document.getElementById(id));

export const clickButton = async (text: string | RegExp, scope?: string) => {
  press(await findButton(text, scope));
  await settle();
};

export const clickLabelled = async (label: string) => {
  press(await findLabelled(label));
  await settle();
};

export const openLabelledMenu = async (label: string) => {
  openMenu(await findLabelled(label));
  await settle();
};

export const chooseMenuItem = async (text: string | RegExp) => {
  const item = await waitFor(() =>
    [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      element => matches(element, text),
    ),
  );
  item?.click();
  await settle();
};

export const fillField = async (selector: string, value: string) => {
  typeInto(await waitFor(() => document.querySelector(selector)), value);
  await settle();
};

export const chooseOption = async (trigger: string, option: string) => {
  openMenu(await waitFor(() => document.querySelector(trigger)));
  const item = await waitFor(() =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
      element => matches(element, option),
    ),
  );
  pressKey(item, 'Enter');
  await settle();
};

export const waitForText = (text: string) =>
  waitFor(() =>
    [...document.querySelectorAll<HTMLElement>('body *')].find(
      element =>
        element.children.length === 0 && !!element.textContent?.includes(text),
    ),
  );

export const scrollToText = async (text: string) => {
  const element = await waitForText(text);
  element?.scrollIntoView({ block: 'start' });
  await settle();
};

export const openSelect = async (trigger: string) => {
  openMenu(await waitFor(() => document.querySelector(trigger)));
  await waitFor(() => document.querySelector('[role="option"]'));
  await settle();
};

export const clickButtonAt = async (text: string, index: number) => {
  const button = await waitFor(
    () =>
      [...document.querySelectorAll<HTMLElement>('body button')].filter(
        element => matches(element, text),
      )[index],
  );
  press(button);
  await settle();
};

export const clickSelector = async (selector: string) => {
  press(await waitFor(() => document.querySelector(selector)));
  await settle();
};
