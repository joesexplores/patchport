import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdirSync, unlinkSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { redact } from './privacy.js';

// Linked worktrees each have their own Git directory and therefore baseline.
export function location(root) {
  const dir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], {
    cwd: root, encoding: 'utf8', timeout: 10000
  }).replace(/\r?\n$/, '');
  return join(dir, 'patchport.json');
}

const validName = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const prefix = 'patchport.checkpoint.';

export function validateName(name) {
  if (!validName.test(name)) throw Error('Use 1–48 lowercase letters, digits, underscores or hyphens. Start with a letter or digit.');
}

function baselinePath(cwd, name) {
  if (name === undefined) return location(cwd);
  validateName(name);
  return join(dirname(location(cwd)), prefix + name + '.json');
}

export function listCheckpoints(cwd) {
  return readdirSync(dirname(location(cwd)), {withFileTypes:true})
    .filter(entry => entry.isFile() && entry.name.startsWith(prefix) && entry.name.endsWith('.json'))
    .map(entry => entry.name.slice(prefix.length, -5))
    .filter(name => validName.test(name)).sort();
}

export function deleteCheckpoint(cwd, name) {
  if (name === undefined) throw Error('Supply a checkpoint name.');
  unlinkSync(baselinePath(cwd, name));
}

export function save({root, branch, head, files, exclude = []}, name) {
  const target = baselinePath(root, name);
  const temp = target + '.' + randomUUID();
  const snapshot = {branch, head, exclude, files: files.map(({path, status, hash}) => ({path, status, hash}))};
  try {
    writeFileSync(temp, JSON.stringify(snapshot), {flag: 'wx', mode: 0o600});
    renameSync(temp, target);
  } finally {
    rmSync(temp, {force: true});
  }
}

export function loadBaseline(cwd, name) {
  const target = baselinePath(cwd, name);
  let previous;
  try {
    previous = JSON.parse(readFileSync(target, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && name) throw Error('No checkpoint named ' + name + ' in this worktree.');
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
