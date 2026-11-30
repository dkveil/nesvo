import { TerminalEnvironment, type Launch } from './source';

export { HANDOVER_VARIABLE, terminalEnvironment } from './source';

export const prepareDesktopEnvironment = async (launch: Launch) => {
  const source = new TerminalEnvironment().reset(process.env);
  await source.refresh('start');
  return source.handover(launch);
};
