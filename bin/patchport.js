#!/usr/bin/env node
import { readTestOutput } from '../src/log.js';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { collect } from '../src/git.js';
import { buildBrief } from '../src/brief.js';
import { renderHtml } from '../src/html.js';
import { redact } from '../src/privacy.js';
import { save, check, loadBaseline, listCheckpoints, deleteCheckpoint, validateName } from '../src/snapshot.js';
import { setup, saveNotes, resume } from '../src/agent.js';
import { demo } from '../src/demo.js';

const usage = `PatchPort · Move work between AI coding agents

  patchport [--goal TEXT] [--next TEXT] [--budget N] [--out FILE] [--html FILE]
  patchport setup    Install personal skills for Codex and Claude Code
  patchport save --goal TEXT --next TEXT
  patchport resume   Show local notes and current changes
  patchport check [--json] [--checkpoint NAME]
  patchport checkpoints [--delete NAME]
  patchport demo [--html FILE]

By default, prints Markdown and saves a local drift baseline inside Git.
  --goal     Describe the task
  --next     Give the receiving agent a first step
  --test-output FILE   Include a local UTF-8 test log when creating a handoff
  --test-budget N      Limit its Markdown block (default 2000, at most half the total)
  --budget   Maximum Markdown characters (1000–200000, default 12000)
  --out      Write Markdown to a new file instead of stdout
  --html     Also create an offline review page
  --exclude PATH   Skip a repo-relative file or folder (repeatable, create/resume)
  --list-skipped   Preview only paths matched by --exclude without saving
  --checkpoint NAME  Save or check a separate baseline in this worktree
  --no-save  Skip updating the drift baseline
  --force    Replace existing output files
  --json     Print structured drift results for check
  --version  Print the installed version

Review before sharing. Redaction is best effort. Write outputs outside the repo.
Check exits with 0 if unchanged, 1 for drift, 2 for errors.`;

function run() {
  const str = {type:'string'}, flag = {type:'boolean'};
  const { values: v, positionals: args } = parseArgs({
    allowPositionals:true,
    options:{'test-output':str, 'test-budget':str, checkpoint:str, delete:str, goal:str, next:str, budget:str, html:str, out:str, force:flag, json:flag,
      exclude:{...str,multiple:true}, 'list-skipped':flag, 'no-save':flag, help:{...flag, short:'h'}, version:{...flag, short:'v'}}
  });
  if (v.help) return console.log(usage);
  if (v.version) return console.log(JSON.parse(readFileSync(new URL('../package.json',import.meta.url))).version);
  const [cmd = 'create'] = args;
  if (args.length > 1 || !['create','check','checkpoints','demo','setup','save','resume'].includes(cmd)) throw Error(usage);
  if (cmd === 'checkpoints') {
    if (Object.keys(v).some(key => key !== 'delete')) throw Error(usage);
    if (v.delete !== undefined) {
      deleteCheckpoint(process.cwd(), v.delete);
      return console.log('Deleted checkpoint ' + v.delete);
    }
    return console.log(listCheckpoints(process.cwd()).join('\n') || 'No named checkpoints.');
  }
  if (v.delete !== undefined) throw Error('--delete requires the checkpoints command.');
  if (v.checkpoint !== undefined) {
    validateName(v.checkpoint);
    if (!['create','check'].includes(cmd) || v['no-save'] || v['list-skipped'])
      throw Error('Use --checkpoint when creating or checking a handoff.');
  }
  if (v.json && cmd !== 'check') throw Error('--json is only supported by patchport check.');
  const preview = v['list-skipped'];
  if ((v.exclude || preview) && !['create','resume'].includes(cmd))
    throw Error('Exclusions apply to create and resume. Check reuses the saved rules.');
  if (preview && (!v.exclude || v.out || v.html))
    throw Error('--list-skipped requires --exclude and cannot write exports.');
  const log = v['test-output'];
  if ((log !== undefined || v['test-budget'] !== undefined) && (!log || cmd !== 'create' || preview))
    throw Error('Use --test-output FILE when creating a handoff.');
  if (cmd === 'setup') return setup();
  const budget = Number(v.budget ?? 12000);
  if (!Number.isInteger(budget) || budget < 1000 || budget > 200000) throw Error('Budget must be 1000–200000 characters.');
  const maxLog = Math.floor(budget / 2);
  const testBudget = Number(v['test-budget'] ?? Math.min(2000, maxLog));
  if (!Number.isInteger(testBudget) || testBudget < 100 || testBudget > maxLog)
    throw Error('Test budget must be between 100 and ' + maxLog + ' characters.');
  if (log && [v.out, v.html].some(path => path && resolve(path) === resolve(log)))
    throw Error('Choose a different file for the export and test output.');
  const testOutput = log ? readTestOutput(log) : cmd === 'demo' ? demo.testOutput : '';
  const previous = cmd === 'check' ? loadBaseline(process.cwd(), v.checkpoint) : undefined;
  const state = cmd === 'demo' ? demo : collect(process.cwd(), previous?.exclude ?? v.exclude, preview, log);
  if (preview) {
    console.log(state.skipped.length ? state.skipped.map(redact).join('\n') : 'No eligible changes matched.');
    return;
  }
  if (cmd === 'save') return saveNotes(state,v);
  if (cmd === 'resume') return process.stdout.write(resume(state,budget));
  if (cmd === 'check') {
    const changes = check(state, previous);
    const drift = changes.length > 0;
    if (v.json) {
      console.log(JSON.stringify({drift, changes}));
    } else {
      const labels = {branch:'Branch changed', head:'HEAD changed', new:'New change',
        changed:'Changed', cleared:'No longer in changes'};
      const lines = changes.map(({type, path}) => path ? labels[type] + ': ' + path : labels[type]);
      console.log(drift ? lines.join('\n') : 'Up to date. No drift detected.');
    }
    process.exitCode = drift ? 1 : 0;
    return;
  }
  const data = buildBrief(state, {goal:v.goal ?? state.goal ?? '', next:v.next ?? state.next ?? '', budget, testOutput, testBudget});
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
  if (cmd === 'create' && !v['no-save']) save(state, v.checkpoint);
}
try { run(); } catch (error) {
  console.error('PatchPort:', error.code === 'EEXIST' ? 'Output exists. Choose a new filename or pass --force.' : error.message);
  process.exitCode = 2;
}
