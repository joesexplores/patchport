import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBrief } from '../src/brief.js';

const file = (path, diff) => ({path, status: 'M', diff, hash: 'private-hash'});
const state = {branch:'main', head:'', files:[]};

test('empty repository gives a useful brief', () => {
  const brief = buildBrief(state);
  assert.match(brief.markdown, /No commits yet/);
  assert.match(brief.markdown, /No shareable/);
});

test('budget covers headers, complete fences and omission notices', () => {
  const files = Array.from({length:200}, (_,i) => file('doc'+i, '+hello\n'.repeat(1000)));
  for (const budget of [1000, 1500, 12000]) {
    const brief = buildBrief({...state, files}, {budget, goal:'x'.repeat(9999)});
    assert.ok(brief.markdown.length <= budget);
    assert.match(brief.markdown, /omitted/);
    assert.match(brief.markdown, /truncated/);
    assert.ok(brief.files.length >= 2);
    for (const {diff} of brief.files) assert.ok(brief.markdown.includes(diff));
  }
});

test('redacts metadata and diffs before clipping, discards internal fields', () => {
  const token = 'ghp_' + 'a'.repeat(2000);
  const brief = buildBrief({...state,branch:token,files:[file(token, '+'+token)]},
    {goal:token,next:token,budget:1000});
  assert.doesNotMatch(JSON.stringify(brief), /ghp_|private-hash/);
  assert.match(brief.markdown, /REDACTED/);
});

test('embedded Markdown fences stay inside the diff', () => {
  const {markdown} = buildBrief({...state,files:[file('a.md',' ```\n test')]});
  assert.match(markdown, /~~~diff/);
});

test('test logs respect the total budget and cannot break out with Markdown fences', () => {
  const text = '```\n# untrusted\n' + 'a'.repeat(5000);
  const brief = buildBrief({...state,branch:'_'.repeat(64),files:[file('app.js','+x')]},
    {budget:1000,goal:'*'.repeat(500),next:'_'.repeat(500),testOutput:text});
  assert.ok(brief.markdown.length <= 1000);
  assert.ok(brief.markdown.includes('    ```\n    # untrusted'));
  assert.match(brief.testOutput,/truncated/);
});
