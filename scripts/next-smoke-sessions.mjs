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

const pick = async (page, label, option) => {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

const options = async (page, label) => {
  await page.getByRole('combobox', { name: label }).click();
  const names = await page.getByRole('option').allInnerTexts();
  await page.keyboard.press('Escape');
  return names.map(name => name.trim());
};

const status = page => page.getByRole('status', { name: 'Session status' });
const conversation = page => page.getByRole('region', { name: 'Conversation' });
const composer = page => page.getByRole('textbox', { name: 'Message' });

const sendInConversation = async (page, text) => {
  await composer(page).fill(text);
  await page.getByRole('button', { name: 'Send message' }).click();
};

const startSession = async (page, { provider, folder, text, model }) => {
  await page.getByRole('button', { name: 'New session' }).click();
  const form = page.getByRole('region', { name: 'New session' });
  await form.waitFor();
  await pick(page, 'Provider', provider);
  if (model) await pick(page, 'Model', model);
  else
    await page
      .getByRole('combobox', { name: 'Model' })
      .and(page.locator(':not([data-disabled])'))
      .waitFor();
  await form.getByLabel('Folder').fill(folder);
  await composer(page).fill(text);
  await page.getByRole('button', { name: 'Send message' }).click();
};

export const smokeSessions = async () => {
  const profile = temporaryProfile();
  let { app, page } = await launch(profile.environment);
  try {
    await step(
      'P1-1 P1-2 the new session form offers only reported models and marks defaults',
      async () => {
        await page.getByRole('region', { name: 'New session' }).waitFor();
        await page
          .getByRole('combobox', { name: 'Model' })
          .and(page.locator(':not([data-disabled])'))
          .waitFor();
        assert.deepEqual(await options(page, 'Model'), [
          'Default (recommended) (default)',
          'Opus',
          'Sonnet',
          'Haiku',
        ]);
        await pick(page, 'Model', 'Opus');
        assert.deepEqual(await options(page, 'Effort'), [
          'low',
          'medium',
          'high (default)',
          'xhigh',
          'max',
        ]);
        await pick(page, 'Provider', 'Codex');
        await page
          .getByRole('combobox', { name: 'Model' })
          .getByText('Codex fixture (default)')
          .waitFor();
        assert.deepEqual(await options(page, 'Model'), [
          'Codex fixture (default)',
          'Codex fixture mini',
        ]);
        assert.deepEqual(await options(page, 'Effort'), [
          'low',
          'medium (default)',
          'high',
        ]);
      },
    );
    await step('P1-3 an invalid folder keeps the draft on screen', async () => {
      const form = page.getByRole('region', { name: 'New session' });
      await pick(page, 'Provider', 'Claude Code');
      await form
        .getByLabel('Folder')
        .fill(join(profile.base, 'missing-folder'));
      await composer(page).fill('Summarise the project\nwith details');
      await page.getByRole('button', { name: 'Send message' }).click();
      await page
        .getByRole('alert')
        .getByText(/folder does not exist or cannot be read/)
        .waitFor();
      assert.equal(
        await composer(page).inputValue(),
        'Summarise the project\nwith details',
      );
      assert.equal(
        await form.getByLabel('Folder').inputValue(),
        join(profile.base, 'missing-folder'),
      );
      assert.equal(runs(profile).length, 0);
      await form.getByLabel('Folder').fill(profile.workspace);
      await page.getByRole('button', { name: 'Send message' }).click();
      await conversation(page)
        .getByRole('heading', { name: 'Summarise the project' })
        .waitFor();
    });
    await step(
      'P1-4 P1-5 the first message creates the session and the reply streams in',
      async () => {
        await conversation(page)
          .getByRole('article', { name: 'Agent message' })
          .getByText('Fixture initial reply.')
          .waitFor();
        await status(page).getByText('Done').waitFor();
        const row = page
          .getByRole('complementary', { name: 'Sessions' })
          .getByRole('button', { name: /Summarise the project/ });
        await row.getByText('Done').waitFor();
        const [run] = runs(profile);
        assert.equal(run.permissionMode, 'plan');
        assert.equal(run.cwd, profile.workspace);
      },
    );
    await step(
      'P1-5 Codex streams text and tool activity in order',
      async () => {
        await startSession(page, {
          provider: 'Codex',
          folder: profile.workspace,
          text: 'fixture:stream',
        });
        await conversation(page)
          .getByText('Codex fixture streamed reply in order.')
          .waitFor();
        await status(page).getByText('Done').waitFor();
        const articles = await conversation(page)
          .getByRole('article')
          .evaluateAll(nodes =>
            nodes.map(node => node.getAttribute('aria-label')),
          );
        assert.deepEqual(articles, [
          'Your message',
          'Agent message',
          'Tool activity',
          'Agent message',
        ]);
        await conversation(page)
          .getByRole('article', { name: 'Tool activity' })
          .getByText('cat README.md')
          .waitFor();
        assert.equal(runs(profile).at(-1).sandbox, 'readOnly');
      },
    );
    await step(
      'P1-7 a message sent during an active turn is refused with a clear reason',
      async () => {
        await sendInConversation(page, 'fixture:hold');
        await conversation(page)
          .getByText('Codex fixture is waiting.')
          .waitFor();
        await status(page).getByText('Working').waitFor();
        await sendInConversation(page, 'Are you still there?');
        await page
          .getByRole('alert')
          .getByText(/still working on the previous message/)
          .waitFor();
        assert.equal(await composer(page).inputValue(), 'Are you still there?');
      },
    );
    await step(
      'P1-6 Stop ends the turn and the next message is accepted',
      async () => {
        await page.getByRole('button', { name: 'Stop' }).click();
        await status(page).getByText('Stopped').waitFor();
        await conversation(page)
          .getByRole('article', { name: 'Notice' })
          .getByText(/Stopped/)
          .waitFor();
        await page.getByRole('button', { name: 'Send message' }).click();
        await conversation(page)
          .getByText('Codex fixture resumed reply.')
          .waitFor();
        await status(page).getByText('Done').waitFor();
      },
    );
    await step(
      'P1-10 a provider failure shows its cause and the session stays usable',
      async () => {
        await sendInConversation(page, 'fixture:fail');
        await conversation(page)
          .getByRole('article', { name: 'Error' })
          .getByText(/Fixture upstream is overloaded/)
          .waitFor();
        await status(page).getByText('Failed').waitFor();
        await sendInConversation(page, 'Once more');
        await status(page).getByText('Done').waitFor();
      },
    );
    await step(
      'P1-11 agent Markdown cannot run scripts or load remote content',
      async () => {
        const requests = [];
        page.on('request', request => requests.push(request.url()));
        await startSession(page, {
          provider: 'Claude Code',
          folder: profile.workspace,
          text: 'fixture:markdown',
        });
        const agent = conversation(page).getByRole('article', {
          name: 'Agent message',
        });
        await agent.getByRole('heading', { name: 'Report' }).waitFor();
        await agent
          .locator('pre code')
          .getByText('const answer = 42;')
          .waitFor();
        assert.equal(await agent.locator('script, img, iframe').count(), 0);
        assert.equal(
          await page.evaluate(() => window.__markdownScriptRan),
          undefined,
        );
        assert.equal(
          await agent
            .getByRole('link', { name: 'safe link' })
            .getAttribute('href'),
          'https://example.com/docs',
        );
        assert.equal(
          await agent.getByRole('link', { name: 'unsafe link' }).count(),
          0,
        );
        assert.ok(!requests.some(url => url.includes('example.com')));
      },
    );
    await step(
      'P1-8 history and selection survive a desktop reload',
      async () => {
        const before = await conversation(page).getByRole('article').count();
        await page.reload();
        await conversation(page)
          .getByRole('heading', { name: 'fixture:markdown' })
          .waitFor();
        assert.equal(
          await conversation(page).getByRole('article').count(),
          before,
        );
        const rows = page
          .getByRole('complementary', { name: 'Sessions' })
          .getByRole('listitem');
        assert.deepEqual(
          (await rows.allInnerTexts()).map(text => text.split('\n')[0]),
          ['fixture:markdown', 'fixture:stream', 'Summarise the project'],
        );
      },
    );
    await step(
      'P1-8 P1-9 a host restart keeps history and marks a cut-off turn interrupted',
      async () => {
        await page
          .getByRole('complementary', { name: 'Sessions' })
          .getByRole('button', { name: /fixture:stream/ })
          .click();
        await sendInConversation(page, 'fixture:hold');
        await conversation(page)
          .getByText('Codex fixture is waiting.')
          .waitFor();
        const before = runs(profile).length;
        await page.evaluate(() => window.nesvoNext.connection.retry());
        await page.getByText('Connected to the host').waitFor();
        await conversation(page)
          .getByRole('heading', { name: 'fixture:stream' })
          .waitFor();
        await status(page).getByText('Interrupted').waitFor();
        await conversation(page)
          .getByRole('article', { name: 'Notice' })
          .getByText(/Nothing was replayed/)
          .waitFor();
        await page.waitForTimeout(500);
        assert.equal(runs(profile).length, before);
        await sendInConversation(page, 'Continue after restart');
        await conversation(page).getByText('Continue after restart').waitFor();
        await status(page).getByText('Done').waitFor();
        const last = runs(profile).at(-1);
        assert.equal(last.resume, true);
        assert.equal(
          last.threadId,
          runs(profile).find(run => run.prompt === 'fixture:stream').threadId,
        );
      },
    );
    await app.close();
    ({ app, page } = await launch(profile.environment));
    await step(
      'P1-8 history, selection and status survive an app restart',
      async () => {
        await conversation(page)
          .getByRole('heading', { name: 'fixture:stream' })
          .waitFor();
        await status(page).getByText('Done').waitFor();
        await conversation(page).getByText('Continue after restart').waitFor();
      },
    );
  } finally {
    await app.close();
    profile.remove();
  }
};
