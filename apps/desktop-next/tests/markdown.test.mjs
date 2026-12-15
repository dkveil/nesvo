import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Markdown from 'react-markdown';
import {
  markdownOptions,
  safeUrl,
} from '../src/renderer/src/features/conversation/markdown-options.ts';
import { isExternalLink } from '../src/shared/links.ts';

const render = source =>
  renderToStaticMarkup(createElement(Markdown, markdownOptions, source));

const ATTACK = [
  '# Report',
  '```js\nconst answer = 42;\n```',
  '<script>window.__markdownScriptRan = true</script>',
  '<img src="https://example.com/tracker.png" onerror="window.__markdownScriptRan = true">',
  '<iframe src="https://example.com"></iframe>',
  '<a href="https://example.com" onclick="alert(1)">raw link</a>',
  '<style>body { display: none }</style>',
  '![remote](https://example.com/remote.png)',
  '![data](data:image/png;base64,iVBORw0KGgo=)',
  '[unsafe link](javascript:window.__markdownScriptRan=true)',
  '[data link](data:text/html,<script>alert(1)</script>)',
  '[file link](file:///etc/passwd)',
  '[safe link](https://example.com/docs)',
  '<https://example.com/autolink>',
].join('\n\n');

test('P1-11 agent Markdown cannot run scripts or embed active HTML', () => {
  const html = render(ATTACK);
  for (const forbidden of [
    '<script',
    '<iframe',
    '<style',
    'onerror',
    'onclick',
    'javascript:',
    'data:text',
    'file:',
  ])
    assert.ok(!html.includes(forbidden), `rendered ${forbidden}`);
  assert.match(html, /<p>raw link<\/p>/);
});

test('P1-11 agent Markdown never loads remote or inline images', () => {
  const html = render(ATTACK);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('tracker.png'));
  assert.ok(!html.includes('remote.png'));
  assert.ok(html.includes('[image: remote]'));
  assert.ok(html.includes('[image: data]'));
});

test('P1-11 safe Markdown keeps headings, code blocks and http links', () => {
  const html = render(ATTACK);
  assert.match(html, /<h1>Report<\/h1>/);
  assert.match(
    html,
    /<pre[^>]*><code class="language-js">const answer = 42;\n<\/code><\/pre>/,
  );
  assert.match(
    html,
    /<a href="https:\/\/example.com\/docs" rel="noreferrer noopener"[^>]*>safe link<\/a>/,
  );
  assert.match(html, /<a href="https:\/\/example.com\/autolink"/);
  assert.match(html, /<span>unsafe link<\/span>|>unsafe link</);
});

test('P1-11 only http and https links can be opened externally', () => {
  assert.equal(safeUrl('https://example.com', 'href'), 'https://example.com');
  assert.equal(safeUrl('mailto:a@example.com', 'href'), 'mailto:a@example.com');
  assert.equal(safeUrl('javascript:alert(1)', 'href'), '');
  assert.equal(safeUrl('https://example.com/a.png', 'src'), '');
  assert.equal(isExternalLink('https://example.com/docs'), true);
  assert.equal(isExternalLink('http://localhost:3000'), true);
  for (const url of [
    'javascript:alert(1)',
    'file:///etc/passwd',
    'mailto:a@example.com',
    'not a url',
    `https://example.com/${'a'.repeat(2100)}`,
  ])
    assert.equal(isExternalLink(url), false, url);
});
