import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const stateDirectory = () => {
  const directory = process.env.NESVO_NEXT_FIXTURE_STATE;
  if (!directory) throw new Error('NESVO_NEXT_FIXTURE_STATE is required');
  return directory;
};

export const logRun = entry =>
  appendFileSync(
    join(stateDirectory(), 'runs.jsonl'),
    `${JSON.stringify(entry)}\n`,
  );

export const logDecision = entry =>
  appendFileSync(
    join(stateDirectory(), 'decisions.jsonl'),
    `${JSON.stringify(entry)}\n`,
  );

export const APPROVED_MARKER = '.nesvo-next-approved';

export const threadFile = (provider, id) =>
  join(stateDirectory(), `${provider}-thread-${id}.json`);

export const markThread = (provider, id) =>
  writeFileSync(threadFile(provider, id), JSON.stringify({ id }));

export const threadExists = (provider, id) =>
  existsSync(threadFile(provider, id));

export const writeHold = (provider, data) =>
  writeFileSync(
    join(stateDirectory(), `${provider}-hold.json`),
    JSON.stringify({ pid: process.pid, ...data }),
  );

export const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export const scenarioOf = prompt => {
  const first = prompt.split('\n')[0].trim();
  return first.startsWith('fixture:')
    ? first.slice('fixture:'.length).split(/\s+/)[0]
    : 'default';
};

export const MARKDOWN_ATTACK = [
  '# Report',
  'Plain **bold** text with `inline code`.',
  '```js\nconst answer = 42;\n```',
  '<script>window.__markdownScriptRan = true</script>',
  '<img src="https://example.com/tracker.png" onerror="window.__markdownScriptRan = true">',
  '![remote](https://example.com/remote.png)',
  '[unsafe link](javascript:window.__markdownScriptRan=true)',
  '[safe link](https://example.com/docs)',
  '<iframe src="https://example.com"></iframe>',
].join('\n\n');
