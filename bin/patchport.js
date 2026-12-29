#!/usr/bin/env node
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { collect } from '../src/git.js';
import { buildBrief } from '../src/brief.js';
import { renderHtml } from '../src/html.js';
import { save, check } from '../src/snapshot.js';
import { setup, saveNotes, resume } from '../src/agent.js';
import { demo } from '../src/demo.js';

const usage = `PatchPort · Move work between AI coding agents

  patchport [--goal TEXT] [--next TEXT] [--budget N] [--out FILE] [--html FILE]
  patchport setup    Install personal skills for Codex and Claude Code
  patchport save --goal TEXT --next TEXT
  patchport resume   Show local notes and current changes
  patchport check
  patchport demo [--html FILE]

By default, prints Markdown and saves a local drift baseline inside Git.
  --goal     Describe the task
  --next     Give the receiving agent a first step
  --budget   Maximum Markdown characters (1000–200000, default 12000)
  --out      Write Markdown to a new file instead of stdout
  --html     Also create an offline review page
  --no-save  Skip updating the drift baseline
  --force    Replace existing output files
  --version  Print the installed version

Review before sharing. Redaction is best effort. Write outputs outside the repo.
Check exits with 0 if unchanged, 1 for drift, 2 for errors.`;

function run() {
  const str = {type:'string'}, flag = {type:'boolean'};
  const { values: v, positionals: args } = parseArgs({
    allowPositionals:true,
    options:{goal:str, next:str, budget:str, html:str, out:str, force:flag,
      'no-save':flag, help:{...flag, short:'h'}, version:{...flag, short:'v'}}
  });
  if (v.help) return console.log(usage);
  if (v.version) return console.log(JSON.parse(readFileSync(new URL('../package.json',import.meta.url))).version);
  const [cmd = 'create'] = args;
  if (args.length > 1 || !['create','check','demo','setup','save','resume'].includes(cmd)) throw Error(usage);
  if (cmd === 'setup') return setup();
  const budget = Number(v.budget ?? 12000);
  if (!Number.isInteger(budget) || budget < 1000 || budget > 200000) throw Error('Budget must be 1000–200000 characters.');
  const state = cmd === 'demo' ? demo : collect(process.cwd());
  if (cmd === 'save') return saveNotes(state,v);
  if (cmd === 'resume') return process.stdout.write(resume(state,budget));
  if (cmd === 'check') {
    const changes = check(state);
    console.log(changes.length ? changes.join('\n') : 'Up to date. No drift detected.');
    process.exitCode = changes.length ? 1 : 0;
    return;
  }
  const data = buildBrief(state, {goal:v.goal ?? state.goal ?? '', next:v.next ?? state.next ?? '', budget});
  const outputs = [v.out, v.html].filter(path => path !== undefined);
  if (new Set(outputs.map(path => resolve(path))).size !== outputs.length) throw Error('Choose separate Markdown and HTML files.');
  for (const path of outputs) {
    const info = lstatSync(path, {throwIfNoEntry:false});
    if (info && !v.force) throw Error('Output exists. Choose a new filename or pass --force.');
    if (info && (!info.isFile() || info.nlink > 1)) throw Error('Refusing to overwrite a link or special file.');
  }
  const write = (path, text) => writeFileSync(path, text, {flag:v.force?'w':'wx', mode:0o600});
  if (v.html) write(v.html, renderHtml(data));
  if (v.out) write(v.out, data.markdown);
  else process.stdout.write(data.markdown);
  if (cmd === 'create' && !v['no-save']) save(state);
}
try { run(); } catch (error) {
  console.error('PatchPort:', error.code === 'EEXIST' ? 'Output exists. Choose a new filename or pass --force.' : error.message);
  process.exitCode = 2;
}
