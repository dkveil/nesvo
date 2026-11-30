import {
  byLabel,
  byText,
  contextMenu,
  openMenu,
  press,
  focusVisible,
  query,
  settle,
  typeInto,
  waitFor,
} from '../scenario-play';

const rowOf = (element: Element | null) =>
  element?.closest('[data-slot="list-row"]') ?? null;

export const sessionRow = (root: HTMLElement, title: string) =>
  rowOf(
    byText(root, '[data-session-id]', title) ??
      query(root, `[aria-label^="${title} ·"]`),
  );

export const groupRow = (root: HTMLElement, name: string) =>
  rowOf(byLabel(root, `Collapse ${name}`) ?? byLabel(root, `Expand ${name}`));

export const hoverSession = (title: string) => (root: HTMLElement) =>
  focusVisible(sessionRow(root, title)?.querySelector('button') ?? null);

export const hoverGroup = (name: string) => (root: HTMLElement) =>
  focusVisible(groupRow(root, name)?.querySelector('button') ?? null);

const menuItem = (label: string) =>
  waitFor(() =>
    [...document.querySelectorAll('[role="menuitem"]')].find(
      item => item.textContent?.trim() === label,
    ),
  );

export const openActions = (name: string) => async (root: HTMLElement) => {
  openMenu(byLabel(root, `Actions for ${name}`));
  await menuItem('Rename');
};

export const renameFromMenu = (name: string) => async (root: HTMLElement) => {
  openMenu(byLabel(root, `Actions for ${name}`));
  const item = await menuItem('Rename');
  press(item ?? null);
};

export const contextMenuOnSession = (title: string) => (root: HTMLElement) =>
  contextMenu(sessionRow(root, title));

export const contextMenuOnGroup = (name: string) => (root: HTMLElement) =>
  contextMenu(groupRow(root, name));

export const search = (value: string) => async (root: HTMLElement) => {
  typeInto(byLabel(root, 'Search sessions'), value);
  await settle();
};

export const expandArchived = async (root: HTMLElement) => {
  const archived = query(root, '[aria-label^="Archived ("]');
  if (archived?.getAttribute('aria-expanded') !== 'true') press(archived);
  await settle();
};

export const collapseGroup = (name: string) => (root: HTMLElement) =>
  press(byLabel(root, `Collapse ${name}`));

export const clickLabel =
  (label: string, exact = true) =>
  (root: HTMLElement) =>
    press(
      exact ? byLabel(root, label) : query(root, `[aria-label^="${label}"]`),
    );

export const dragSessionOnto =
  (
    source: string,
    target: (root: HTMLElement) => Element | null,
    ratio = 0.5,
  ) =>
  async (root: HTMLElement) => {
    const from = sessionRow(root, source);
    from?.dispatchEvent(
      new DragEvent('dragstart', {
        bubbles: true,
        dataTransfer: new DataTransfer(),
      }),
    );
    await settle();
    const to = target(root);
    if (!to) return;
    const box = to.getBoundingClientRect();
    to.dispatchEvent(
      new DragEvent('dragover', {
        bubbles: true,
        cancelable: true,
        dataTransfer: new DataTransfer(),
        clientX: box.left + box.width / 2,
        clientY: box.top + box.height * ratio,
      }),
    );
  };
