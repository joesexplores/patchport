import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { redact } from './privacy.js';

// Linked worktrees each have their own Git directory and therefore baseline.
export function location(root) {
  const dir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], {
    cwd: root, encoding: 'utf8', timeout: 10000
  }).replace(/\r?\n$/, '');
  return join(dir, 'patchport.json');
}

export function save({root, branch, head, files, exclude = []}) {
  const target = location(root);
  const temp = target + '.' + randomUUID();
  const snapshot = {branch, head, exclude, files: files.map(({path, status, hash}) => ({path, status, hash}))};
  try {
    writeFileSync(temp, JSON.stringify(snapshot), {flag: 'wx', mode: 0o600});
    renameSync(temp, target);
  } finally {
    rmSync(temp, {force: true});
  }
}

export function loadBaseline(cwd) {
  const target = location(cwd);
  let previous;
  try {
    previous = JSON.parse(readFileSync(target, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') throw Error('No baseline yet. Run patchport to create a handoff first.');
    if (error instanceof SyntaxError) throw Error('Invalid baseline. Run patchport to refresh it.');
    throw error;
  }
  return previous;
}

export function check({branch, head, files}, previous) {
  const old = new Map(previous.files.map(file => [file.path, file]));
  const changes = [];
  if (previous.branch !== branch) changes.push({type:'branch'});
  if (previous.head !== head) changes.push({type:'head'});
  for (const file of files) {
    const before = old.get(file.path);
    if (!before) changes.push({type:'new', path:redact(file.path)});
    else if (before.hash !== file.hash || before.status !== file.status) {
      changes.push({type:'changed', path:redact(file.path)});
    }
    old.delete(file.path);
  }
  for (const path of old.keys()) changes.push({type:'cleared', path:redact(path)});
  return changes;
}
