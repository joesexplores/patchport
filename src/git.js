import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { isSensitive } from './privacy.js';

const maxBytes = 1024 * 1024;
const maxFiles = 200;
const maxDiff = 48 * 1024;

// Do not follow a link even if it replaced a directory containing tracked files.
function inspect(root, path) {
  let name = root;
  let stat;
  for (const segment of path.split('/')) {
    name = join(name, segment);
    stat = lstatSync(name, { throwIfNoEntry: false });
    if (!stat) return null;
    if (stat.isSymbolicLink()) return false;
  }
  return stat.isFile() ? stat : false;
}

function formatNew(path, text) {
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  return ['--- /dev/null', '+++ b/' + path, '@@ -0,0 +1,' + lines.length + ' @@',
    ...lines.map(line => '+' + line)].join('\n');
}

function normalizeExclusion(value) {
  const path = value.replace(/^\.\//, '').replace(/\/$/, '');
  if (/^[a-z]:/i.test(path) || /[\\*?\[\]\x00-\x1f\x7f]/.test(path) ||
      path.split('/').some(part => !part || part === '.' || part === '..')) {
    throw Error('Use literal repository-relative paths with / for --exclude. No globs or parent paths.');
  }
  return path.normalize('NFC').toLowerCase();
}

export function collect(cwd = process.cwd(), exclusions = [], preview = false, log) {
  const exclude = [...new Set(exclusions.map(normalizeExclusion))];
  const skipped = new Set();
  let root = cwd;
  const git = (...args) => execFileSync('git', [
    '--literal-pathspecs', '-c', 'core.fsmonitor=false', '--no-optional-locks', ...args
  ], {
    cwd: root, encoding: 'utf8', maxBuffer: 4 * maxBytes, timeout: 15000,
    stdio: ['ignore', 'pipe', 'pipe']
  }).replace(/\n$/, '');

  root = git('rev-parse', '--show-toplevel');
  // Avoid including the raw log a second time as a changed source file.
  if (log) {
    const local = relative(root, realpathSync(log)).split(sep).join('/');
    if (local !== '..' && !local.startsWith('../')) {
      const key = normalizeExclusion(local);
      if (exclude.some(rule => key === rule || key.startsWith(rule + '/')))
        throw Error('Test output conflicts with --exclude.');
      exclude.push(key);
    }
  }
  const branch = git('branch', '--show-current') || 'HEAD';
  const head = git('rev-parse', '--revs-only', 'HEAD');
  const entries = git('status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all');
  const paths = new Map();
  for (const entry of entries.split('\0')) {
    const path = entry.slice(3);
    if (!path || /[\x00-\x1f\x7f\ufffd]/u.test(path) || isSensitive(path)) continue;
    const key = path.normalize('NFC').toLowerCase();
    if (exclude.some(rule => key === rule || key.startsWith(rule + '/'))) {
      if (preview) skipped.add(path);
      continue;
    }
    if (preview) continue;
    // A staged deletion can reappear as an untracked file of the same name.
    const [index, worktree] = entry;
    const status = paths.has(path) ? 'M' : index === 'A' ? 'A' : worktree.trim() || index;
    paths.set(path, status);
    if (paths.size > maxFiles) throw new Error('More than 200 changed files. Narrow your changes before collecting.');
  }

  const files = [];
  for (const [path, status] of paths) {
    const stat = inspect(root, path);
    if (stat === false) continue;
    if (stat && stat.size > maxBytes) {
      // Metadata only for oversized files. Never read their contents into a handoff.
      files.push({ path, status, hash: 'large:' + stat.size + ':' + stat.mtimeMs,
        diff: '[File exceeds 1 MiB; contents omitted]' });
      continue;
    }
    const data = stat ? readFileSync(join(root, path)) : null;
    const hash = data ? createHash('sha256').update(data).digest('hex') : 'deleted';
    let diff;
    if (data?.includes(0)) {
      diff = '[Binary file omitted]';
    } else if (!head || status === '?' || status === 'A') {
      if (!data) continue;
      diff = formatNew(path, data.toString('utf8'));
    } else {
      try {
        diff = git('diff', '--no-ext-diff', '--no-textconv', '--no-color', '--no-renames',
          '--unified=3', 'HEAD', '--', path);
      } catch (error) {
        if (error.code !== 'ENOBUFS') throw error;
        diff = '[Diff too large; contents omitted]';
      }
    }
    if (diff.length > maxDiff) diff = diff.slice(0, maxDiff) + '\n[Diff truncated]';
    files.push({ path, status: data ? status : 'D', diff, hash });
  }
  return { branch, head, root, files, exclude, skipped:[...skipped] };
}
