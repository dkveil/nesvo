import {
  byText,
  press,
  query,
  queryAll,
  settle,
  waitFor,
} from '../scenario-play';

const MAX_MOVES = 12;
const NEXT_LABELS = ['Get started', 'Continue', 'Skip import'];

const currentStep = (root: HTMLElement) =>
  query(root, '[data-onboarding-step]')?.dataset.onboardingStep;

const nextButton = (root: HTMLElement) =>
  queryAll(root, 'nav[aria-label="Guide navigation"] button').find(
    button =>
      !button.hasAttribute('disabled') &&
      NEXT_LABELS.some(label => button.textContent?.includes(label)),
  );

export const goToStep = async (root: HTMLElement, step: string) => {
  for (let move = 0; move < MAX_MOVES; move += 1) {
    await waitFor(() => query(root, '[data-onboarding-step]'));
    const from = currentStep(root);
    if (from === step) return settle();
    press(await waitFor(() => nextButton(root)));
    await waitFor(() =>
      currentStep(root) !== from ? query(root, '[data-onboarding-step]') : null,
    );
  }
};

export const pressText = async (
  root: ParentNode,
  selector: string,
  text: string,
) => {
  const element = await waitFor(() => byText(root, selector, text));
  press(element);
  await settle();
};

export const pressInDocument = (selector: string, text: string) =>
  pressText(document, selector, text);

export const reveal = async (root: HTMLElement, selector: string) => {
  (await waitFor(() => query(root, selector)))?.scrollIntoView({
    block: 'center',
  });
  await settle();
};
