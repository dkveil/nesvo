import {
  byLabel,
  openMenu,
  press,
  pressKey,
  queryAll,
  typeInto,
} from '../scenario-play';
import type { ScenarioPlay } from '../scenario';

type Locator = () => HTMLElement | null;

const waitForElement = async (label: string, locate: Locator) => {
  for (let attempt = 0; attempt < 100; attempt++) {
    const element = locate();
    if (element && !element.matches(':disabled,[aria-disabled="true"]'))
      return element;
    await new Promise(resolve => window.setTimeout(resolve, 40));
  }
  throw new Error(`Could not interact with ${label}`);
};

export const findText = (root: ParentNode, selector: string, text: string) =>
  queryAll(root, selector).find(
    element => element.textContent?.trim() === text,
  ) ?? null;

export const click = async (
  root: ParentNode,
  text: string,
  selector = 'button',
) => press(await waitForElement(text, () => findText(root, selector, text)));

export const clickLabel = async (root: ParentNode, label: string) =>
  press(await waitForElement(label, () => byLabel(root, label)));

export const menu = async (root: ParentNode, label: string) =>
  openMenu(await waitForElement(label, () => byLabel(root, label)));

export const fill = async (root: ParentNode, label: string, value: string) =>
  typeInto(await waitForElement(label, () => byLabel(root, label)), value);

export const activate = async (root: ParentNode, selector: string, index = 0) =>
  press(
    await waitForElement(
      selector,
      () => queryAll(root, selector)[index] ?? null,
    ),
  );

export const chooseTab = async (root: ParentNode, value: string) =>
  pressKey(
    await waitForElement(value, () =>
      root.querySelector<HTMLElement>(`[role="tab"][data-tab="${value}"]`),
    ),
    'Enter',
  );

export const sequence =
  (...steps: ScenarioPlay[]): ScenarioPlay =>
  async root => {
    for (const step of steps) await step(root);
  };

export const nothing = () => undefined;
export const pending = () => new Promise<never>(() => undefined);
export const fail = (message: string) => Promise.reject(new Error(message));
