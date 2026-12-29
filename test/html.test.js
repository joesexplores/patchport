import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderHtml } from '../src/html.js';

const special = '"></textarea><script>bad()</script><img src=x onerror="bad()">';
const markdown = '# Héllo 🧭\n\n```diff\n+' + special + '\n+ &amp; "a" <b>\n```\n';
const html = renderHtml({
  branch: special, head: '', goal: special, next: special, markdown,
  files: [{ path: special, status: 'M', diff: '@@ -1 +1 @@\n-before\n+' + special }]
});

test('viewer treats handoff fields as text and blocks remote resources', () => {
  assert.equal(html.match(/<script\b/g)?.length, 1);
  assert.equal(html.match(/<\/textarea>/g)?.length, 1);
  assert.doesNotMatch(html, /<img\b|<script[^>]+src=/i);
  assert.match(html, /aria-label="Diff for &quot;&gt;&lt;\/textarea&gt;/);
  assert.match(html, /default-src 'none'/);
});

test('preview and both clipboard buttons preserve the exact Markdown', async () => {
  // HTML consumes the initial textarea newline, then decodes entities once.
  const encoded = html.match(/<textarea[^>]*>\n([\s\S]*?)<\/textarea>/)[1];
  const value = encoded.replaceAll('&lt;', '<').replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"').replaceAll('&amp;', '&');
  assert.equal(value, markdown);
  const nodes = { markdown: { value }, preview: { close() {} } };
  const copied = [];
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], {
    document: { querySelectorAll: () => [], getElementById: id => nodes[id] ??= {} },
    navigator: { clipboard: { writeText: text => copied.push(text) } },
    setTimeout() {}, clearTimeout() {}
  });
  await nodes.copy.onclick();
  await nodes.copyAgain.onclick();
  assert.deepEqual(copied, [markdown, markdown]);
});

test('budget omissions remain visible outside the Markdown preview', () => {
  const partial = renderHtml({ files: [], markdown: '\n_2 more file(s) omitted to fit the budget._\n' });
  assert.match(partial.split('</main>')[0], /2 more files were omitted/);
});
