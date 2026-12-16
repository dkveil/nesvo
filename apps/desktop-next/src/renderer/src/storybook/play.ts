import { userEvent, within } from 'storybook/test';

const page = (canvasElement: HTMLElement) =>
  within(canvasElement.ownerDocument.body);

export const chooseOption = async (
  canvasElement: HTMLElement,
  label: string,
  option: string,
) => {
  const screen = page(canvasElement);
  await userEvent.click(await screen.findByRole('combobox', { name: label }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

export const openSelect = async (canvasElement: HTMLElement, label: string) => {
  const screen = page(canvasElement);
  await userEvent.click(await screen.findByRole('combobox', { name: label }));
  await screen.findByRole('listbox');
};

export const clickButton = async (canvasElement: HTMLElement, name: string) => {
  const screen = page(canvasElement);
  await userEvent.click(await screen.findByRole('button', { name }));
};

export const typeInto = async (
  canvasElement: HTMLElement,
  label: string,
  text: string,
) => {
  const screen = page(canvasElement);
  await userEvent.type(await screen.findByLabelText(label), text);
};

export const waitForText = async (canvasElement: HTMLElement, text: string) => {
  await page(canvasElement).findByText(text);
};
