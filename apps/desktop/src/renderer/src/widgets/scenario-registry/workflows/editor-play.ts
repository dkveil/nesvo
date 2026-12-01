import {
  byLabel,
  press,
  query,
  queryAll,
  settle,
  waitFor,
} from '../scenario-play';

export const buttonByText = (scope: ParentNode, text: string) =>
  queryAll(scope, 'button').find(
    button => button.textContent?.trim() === text,
  ) ?? null;

export const editorReady = async (root: HTMLElement) => {
  await waitFor(() =>
    query(root, '[data-editor-node], [data-add-first], [data-editor-start]'),
  );
  await settle();
};

export const pressButton = async (scope: ParentNode, text: string) => {
  press(await waitFor(() => buttonByText(scope, text)));
  await settle();
};

export const pressLabel = async (root: HTMLElement, label: string) => {
  press(await waitFor(() => byLabel(root, label)));
  await settle();
};

export const makeDirty = async (root: HTMLElement) => {
  await editorReady(root);
  await pressLabel(root, 'Tidy up');
};

export const saveWorkflow = (root: HTMLElement) => pressButton(root, 'Save');

export const selectNode = async (root: HTMLElement, id: string) => {
  await editorReady(root);
  press(await waitFor(() => query(root, `.react-flow__node[data-id="${id}"]`)));
  await settle();
};

export const pressShortcut = async (key: string) => {
  window.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    }),
  );
  await settle();
};

export const hoverEdgeLabel = async (root: HTMLElement, fragment: string) => {
  const label = await waitFor(() =>
    query(root, `[data-editor-edge-label*="${fragment}"]`),
  );
  label?.parentElement?.dispatchEvent(
    new MouseEvent('mouseover', { bubbles: true }),
  );
  await settle();
};
