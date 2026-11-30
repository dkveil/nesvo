const WAIT_TIMEOUT_MS = 2000;
const WAIT_STEP_MS = 50;

const pause = (ms: number) =>
  new Promise<void>(resolve => window.setTimeout(resolve, ms));

export const settle = () => pause(WAIT_STEP_MS);

export const waitFor = async (
  find: () => Element | null | undefined,
): Promise<HTMLElement | null> => {
  for (let waited = 0; waited < WAIT_TIMEOUT_MS; waited += WAIT_STEP_MS) {
    const element = find();
    if (element instanceof HTMLElement) return element;
    await pause(WAIT_STEP_MS);
  }
  return null;
};

export const query = (
  root: ParentNode,
  selector: string,
  index = 0,
): HTMLElement | null =>
  root.querySelectorAll<HTMLElement>(selector)[index] ?? null;

export const byLabel = (root: ParentNode, label: string, index = 0) =>
  query(root, `[aria-label="${label}"]`, index);

export const byText = (root: ParentNode, selector: string, text: string) =>
  [...root.querySelectorAll<HTMLElement>(selector)].find(element =>
    element.textContent?.includes(text),
  ) ?? null;

export const typeInto = (element: Element | null, value: string) => {
  if (
    !(element instanceof HTMLInputElement) &&
    !(element instanceof HTMLTextAreaElement)
  )
    return;
  const prototype = Object.getPrototypeOf(element) as object;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
};

export const press = (element: Element | null) => {
  if (!(element instanceof HTMLElement)) return;
  element.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      button: 0,
      pointerType: 'mouse',
    }),
  );
  element.click();
};

export const pressKey = (element: Element | null, key: string) => {
  element?.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  );
};

export const openMenu = (trigger: Element | null) => pressKey(trigger, 'Enter');

export const previewHover = (element: Element | null) => {
  element?.setAttribute('data-preview-hover', '');
};

export const focusVisible = (element: Element | null) => {
  if (!(element instanceof HTMLElement)) return;
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }),
  );
  element.focus({ focusVisible: true } as FocusOptions);
};

export const contextMenu = (element: Element | null) => {
  element?.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: 120,
      clientY: 160,
    }),
  );
};

export const queryAll = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];
