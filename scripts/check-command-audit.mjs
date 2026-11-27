import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export async function checkCommandAudit(path) {
  const lines = (await readFile(path, 'utf8')).trim().split(/\r?\n/);
  for (const line of lines) {
    const command = JSON.parse(line);
    assert.equal(typeof command.executable, 'string');
    assert.equal(command.forbidden, false, 'A forbidden command was attempted.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await checkCommandAudit(process.argv[2]);
