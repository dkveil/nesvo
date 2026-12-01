import { press, queryAll, settle, waitFor } from '../scenario-play';

export const openGroup = async (root: HTMLElement, title: string) => {
  const trigger = await waitFor(() =>
    queryAll(root, 'button[aria-expanded]').find(button =>
      button.textContent?.trim().startsWith(title),
    ),
  );
  if (trigger?.getAttribute('aria-expanded') === 'false') press(trigger);
  await settle();
};

export const chooseOption = async (trigger: Element | null, label: string) => {
  press(trigger);
  const option = await waitFor(() =>
    queryAll(document, '[role="option"]').find(
      item => item.textContent?.trim() === label,
    ),
  );
  option?.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }),
  );
  option?.click();
  await settle();
};

export const chooseRadio = async (root: HTMLElement, label: string) => {
  press(
    await waitFor(() =>
      queryAll(root, '[role="radio"]').find(
        item => item.textContent?.trim() === label,
      ),
    ),
  );
  await settle();
};
