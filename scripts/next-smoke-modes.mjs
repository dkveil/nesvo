import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, step, temporaryProfile } from './next-smoke-support.mjs';

const runs = profile => {
  const file = join(profile.environment.NESVO_NEXT_FIXTURE_STATE, 'runs.jsonl');
  return existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map(line => JSON.parse(line))
    : [];
};

const modeOptions = async page => {
  await page.getByRole('combobox', { name: 'Mode', exact: true }).click();
  const names = await page.getByRole('option').allInnerTexts();
  await page.keyboard.press('Escape');
  return names.map(name => name.trim());
};

const pickMode = async (page, mode) => {
  await page.getByRole('combobox', { name: 'Mode', exact: true }).click();
  await page.getByRole('option', { name: mode, exact: true }).click();
};

const pick = async (page, label, option) => {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

const status = page => page.getByRole('status', { name: 'Session status' });
const conversation = page => page.getByRole('region', { name: 'Conversation' });
const composer = page => page.getByRole('textbox', { name: 'Message' });
const sessionRow = (page, title) =>
  page
    .getByRole('complementary', { name: 'Sessions' })
    .getByRole('button', { name: new RegExp(title) });

const send = async (page, text) => {
  await composer(page).fill(text);
  await page.getByRole('button', { name: 'Send message' }).click();
};

const waitForRun = async (profile, count) => {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const logged = runs(profile);
    if (logged.length >= count) return logged[count - 1];
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  throw new Error(`Run ${count} did not start.`);
};

const pendingApproval = page =>
  conversation(page).locator('[data-approval-status="pending"]');

export const smokeModes = async () => {
  const profile = temporaryProfile();
  profile.environment.NESVO_NEXT_FIXTURE_FULL_ACCESS = '1';
  const { app, page } = await launch(profile.environment);
  try {
    await step(
      'P1-12 the mode picker offers exactly the modes each CLI reports',
      async () => {
        await page.getByRole('region', { name: 'New session' }).waitFor();
        await page
          .getByRole('combobox', { name: 'Model' })
          .and(page.locator(':not([data-disabled])'))
          .waitFor();
        assert.deepEqual(await modeOptions(page), [
          'Plan',
          'Supervised',
          'Accept edits',
          'Auto',
          'Full access',
        ]);
        await page
          .getByLabel('Mode description')
          .getByText('Plan: Reads and searches files')
          .waitFor();
        await pick(page, 'Provider', 'Codex');
        await page
          .getByRole('combobox', { name: 'Model' })
          .getByText('Codex fixture (default)')
          .waitFor();
        assert.deepEqual(await modeOptions(page), [
          'Read-only',
          'Workspace edits',
          'Full access',
        ]);
        await pick(page, 'Provider', 'Claude Code');
      },
    );
    await step(
      'P1-13 Shift+Tab cycles the mode, the change applies from the next turn and shows a divider',
      async () => {
        await page
          .getByRole('region', { name: 'New session' })
          .getByLabel('Folder')
          .fill(profile.workspace);
        await send(page, 'Look around');
        await status(page).getByText('Done').waitFor();
        await composer(page).focus();
        await page.keyboard.press('Shift+Tab');
        await page
          .getByRole('combobox', { name: 'Mode', exact: true })
          .getByText('Supervised')
          .waitFor();
        assert.equal(runs(profile).at(-1).permissionMode, 'plan');
        await send(page, 'Edit now');
        await waitForRun(profile, 2);
        await status(page).getByText('Done').waitFor();
        await conversation(page)
          .getByRole('separator', { name: 'Mode change' })
          .getByText('Mode: Supervised')
          .waitFor();
        const last = runs(profile)[1];
        assert.equal(last.permissionMode, 'manual');
        assert.equal(last.permissionPrompts, 'host');
      },
    );
    await step(
      'P1-14 P1-15 an operation waits, the row needs you, Allow once lets it through',
      async () => {
        await send(page, 'fixture:approve\nCreate a marker');
        await pendingApproval(page)
          .getByText('touch nesvo-fixture-marker')
          .waitFor();
        await sessionRow(page, 'Look around').getByText('Needs you').waitFor();
        await status(page).getByText('Needs you').waitFor();
        await pendingApproval(page)
          .getByRole('button', { name: 'Allow once' })
          .click();
        await conversation(page).getByText('Allowed once').waitFor();
        await conversation(page).getByText('Fixture action allowed.').waitFor();
        await status(page).getByText('Done').waitFor();
        assert.ok(
          existsSync(join(profile.workspace, '.nesvo-next-approved-1')),
        );
      },
    );
    await step(
      'P1-15 Decline refuses the call and the agent continues',
      async () => {
        await send(page, 'fixture:approve\nTry again');
        await pendingApproval(page)
          .getByRole('button', { name: 'Decline' })
          .click();
        await conversation(page)
          .getByText(/Fixture action denied: The operator denied this action./)
          .waitFor();
        await status(page).getByText('Done').waitFor();
      },
    );
    await step(
      'P1-16 a pending approval survives a desktop reload',
      async () => {
        await send(page, 'fixture:approve\nAfter reload');
        await pendingApproval(page).waitFor();
        await page.reload();
        await pendingApproval(page)
          .getByText('touch nesvo-fixture-marker')
          .waitFor();
        await pendingApproval(page)
          .getByRole('button', { name: 'Allow once' })
          .click();
        await status(page).getByText('Done').waitFor();
      },
    );
    await step(
      'P1-18 Full access needs the host switch and a session confirmation, and warns',
      async () => {
        await pickMode(page, 'Full access');
        await page
          .getByRole('alertdialog')
          .getByText('Allow Full access on this computer?')
          .waitFor();
        await page.getByRole('button', { name: 'Cancel' }).click();
        await page
          .getByRole('combobox', { name: 'Mode', exact: true })
          .getByText('Supervised')
          .waitFor();
        assert.equal(
          (await page.evaluate(() => window.nesvoNext.settings.get({})))
            .fullAccessEnabled,
          false,
        );
        await pickMode(page, 'Full access');
        await page.getByRole('button', { name: 'Allow Full access' }).click();
        await page
          .getByRole('alertdialog')
          .getByText('Use Full access in this session?')
          .waitFor();
        await page.getByRole('button', { name: 'Use Full access' }).click();
        await page.getByRole('note', { name: 'Full access warning' }).waitFor();
        const before = runs(profile).length;
        await send(page, 'Run with full access');
        const run = await waitForRun(profile, before + 1);
        assert.equal(run.permissionMode, 'bypassPermissions');
        await status(page).getByText('Done').waitFor();
        await sessionRow(page, 'Look around')
          .getByRole('img', { name: 'Full access' })
          .waitFor();
      },
    );
  } finally {
    await app.close();
    profile.remove();
  }
};
