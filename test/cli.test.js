import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/patchport.js', import.meta.url));

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'patchport-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwd = join(dir, 'work tree');
  mkdirSync(cwd);
  const env = { ...process.env, GIT_CONFIG_GLOBAL: join(dir, 'no-global'), GIT_CONFIG_NOSYSTEM: '1' };
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR']) delete env[key];
  const options = { cwd, env, encoding: 'utf8' };
  const git = (...args) => execFileSync('git', args, options);
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.com');
  return {
    dir, cwd, git,
    write: (name, data) => writeFileSync(join(cwd, name), data),
    run(code, ...args) {
      const result = spawnSync(process.execPath, [cli, ...args], options);
      assert.equal(result.status, code, result.stderr || result.stdout);
      return result.stdout;
    }
  };
}

test('handoff captures staged and unstaged edits, new files and deletions', t => {
  const { git, write, run } = fixture(t);
  write('file one.txt', 'before\n');
  write('removed.txt', 'gone\n');
  git('add', '.');
  git('commit', '-qm', 'base');
  git('rm', '-q', 'removed.txt');
  write('file one.txt', 'staged\n');
  git('add', 'file one.txt');
  write('file one.txt', 'staged\nunstaged\n');
  write('new.txt', 'brand new\n');
  const result = run(0, '--goal', 'Finish editing', '--next', 'Run tests');
  for (const text of ['Finish editing', 'Run tests', 'file one.txt', '-before', '+staged', '+unstaged', '-gone', '+brand new']) {
    assert.ok(result.includes(text), text);
  }
});

test('check compares against the last saved handoff, including on an unborn branch', t => {
  const { run, write } = fixture(t);
  write('notes.txt', 'first');
  run(2, 'check');
  run(0);
  run(0, 'check');
  write('notes.txt', 'other');
  run(0, '--no-save');
  assert.match(run(1, 'check'), /notes\.txt/);
  run(0);
  run(0, 'check');
});

test('redaction applies to both exports and HTML escapes untrusted markup', t => {
  const { run, write, dir } = fixture(t);
  write('.env.local', 'never-share-this');
  write('app.js', 'const password = "hidden-value";\n</textarea><script>alert(42)</script>');
  const html = join(dir, 'review.html');
  const text = run(0, '--html', html, '--goal', 'token=private-goal');
  const page = readFileSync(html, 'utf8');
  for (const output of [text, page]) {
    assert.doesNotMatch(output, /never-share-this|hidden-value|private-goal|\.env\.local/);
    assert.match(output, /REDACTED/);
  }
  assert.doesNotMatch(page, /<script>alert\(42\)/);
  assert.match(page, /&lt;script&gt;/);
});

test('invalid budget and existing output leave the original file untouched', t => {
  const { dir, run } = fixture(t);
  const out = join(dir, 'existing.md');
  writeFileSync(out, 'keep me');
  run(2, '--out', out);
  run(2, '--out', out, '--force', '--budget', '999');
  assert.equal(readFileSync(out, 'utf8'), 'keep me');
  assert.equal(run(0, '--out', out, '--force'), '');
  assert.match(readFileSync(out, 'utf8'), /PatchPort handoff/);
});

test('resume includes fresh changes and branch-local redacted notes without replacing check baseline', t => {
  const { run, git, write, cwd } = fixture(t);
  write('cart.js','original');
  git('add','cart.js');
  git('commit','-qm','start');
  run(0);
  assert.match(run(0,'resume'),/No saved notes/);
  run(2,'save','--goal','incomplete');
  run(0,'save','--goal','Fix cart','--next','Check totals\ntoken=hidden-value');
  write('cart.js','live-edit');
  const report = run(0,'resume');
  assert.match(report,/Fix cart/);
  assert.match(report,/Check totals/);
  assert.match(report,/live-edit/);
  assert.doesNotMatch(report,/hidden-value/);
  assert.match(run(1,'check'),/cart.js/);
  git('commit','-qam','change');
  assert.match(run(0,'resume'),/HEAD changed/);
  git('checkout','-qb','elsewhere');
  assert.doesNotMatch(run(0,'resume'),/Fix cart/);
  git('checkout','-q','main');
  assert.match(run(0,'resume'),/Fix cart/);
  assert.equal(git('status','--porcelain'),'');
});

test('setup installs both personal skills, reruns safely and preserves user edits', t => {
  const { dir } = fixture(t);
  const setup = () => spawnSync(process.execPath,[cli,'setup'],{
    cwd:dir,env:{...process.env,HOME:dir,USERPROFILE:dir},encoding:'utf8'
  });
  assert.equal(setup().status,0);
  assert.equal(setup().status,0);
  for (const folder of ['.agents','.claude']) {
    const file = join(dir,folder,'skills','patchport','SKILL.md');
    assert.match(readFileSync(file,'utf8'),/patchport resume/);
  }
  const custom = join(dir,'.agents','skills','patchport','SKILL.md');
  writeFileSync(custom,'custom');
  assert.equal(setup().status,2);
  assert.equal(readFileSync(custom,'utf8'),'custom');
});

test('check --json reports file drift without exporting contents or changing the baseline', t => {
  const { run, write, git } = fixture(t);
  const check = code => run(code, 'check', '--json');
  assert.equal(check(2), '');
  assert.equal(run(2, '--json'), '');
  write('cart page.js', 'first');
  run(0, '--goal', 'private task');
  assert.deepEqual(JSON.parse(check(0)), {drift:false, changes:[]});
  write('cart page.js', 'second');
  write('new.js', 'private source');
  write('.env', 'private settings');
  const expected = {drift:true, changes:[
    {type:'changed', path:'cart page.js'}, {type:'new', path:'new.js'}
  ]};
  assert.deepEqual(JSON.parse(check(1)), expected);
  assert.equal(run(1,'check'), 'Changed: cart page.js\nNew change: new.js\n');
  git('add','cart page.js','new.js');
  git('commit','-qm','finish');
  git('checkout','-qb','next-task');
  assert.deepEqual(JSON.parse(check(1)), {drift:true, changes:[
    {type:'branch'}, {type:'head'}, {type:'cleared', path:'cart page.js'}
  ]});
});

test('check --json masks likely tokens in file names', t => {
  const { run, write } = fixture(t);
  run(0);
  write('ghp_abcdefghijklmnop.txt', 'data');
  const report = JSON.parse(run(1,'check','--json'));
  assert.equal(report.changes[0].path, '[REDACTED].txt');
});

test('exclude filters whole paths across preview, exports, resume and drift checks', t => {
  const {dir, cwd, write, run, git} = fixture(t);
  mkdirSync(join(cwd, 'team notes', 'nested'), {recursive:true});
  write('team notes/nested/private.txt', 'old content');
  git('add','team notes');
  git('commit','-qm','base');
  write('team notes/nested/private.txt','hidden edit');
  write('team notes/.env','hidden setting');
  write('local.txt','hidden draft');
  write('local.txt.bak','keep suffix');
  write('team notes.md','keep sibling');
  const flags = ['--exclude','./TEAM NOTES/', '--exclude','local.txt'];
  const preview = run(0,'--list-skipped',...flags);
  assert.deepEqual(preview.trim().split('\n').sort(), ['local.txt','team notes/nested/private.txt']);
  run(2,'check');
  const out = join(dir,'review.html');
  const text = run(0,...flags,'--html',out);
  for (const output of [text, readFileSync(out,'utf8'), run(0,'resume',...flags)]) {
    assert.match(output,/keep suffix/);
    assert.match(output,/keep sibling/);
    assert.doesNotMatch(output,/hidden edit|hidden draft|old content|private\.txt/);
  }
  write('team notes/new.txt','more');
  write('local.txt','changed');
  assert.deepEqual(JSON.parse(run(0,'check','--json')), {drift:false, changes:[]});
  write('team notes.md','visible change');
  assert.match(run(1,'check'),/team notes\.md/);
  assert.match(run(0,'--no-save'),/hidden edit/);
});

test('rejects unsafe or ambiguous exclusions before printing a handoff', t => {
  const {run, write} = fixture(t);
  write('app.js','example');
  for (const path of ['', '.', '../x', '/tmp', 'a/../b', '*.js', 'C:/test']) {
    assert.equal(run(2,'--exclude',path),'');
  }
  run(2,'check','--exclude','app.js');
  run(2,'--list-skipped');
});

test('named checkpoints track different handoffs and exclusion rules independently', t => {
  const {run, write, git} = fixture(t);
  write('cart.js','original');
  run(0);
  write('cart.js','second');
  run(0,'--checkpoint','review-2');
  run(0,'--checkpoint','agent_a','--exclude','cart.js');
  assert.equal(run(0,'checkpoints'), 'agent_a\nreview-2\n');
  assert.match(run(1,'check'), /cart.js/);
  run(0,'check','--checkpoint','review-2');
  write('cart.js','third');
  const report = JSON.parse(run(1,'check','--checkpoint','review-2','--json'));
  assert.deepEqual(report.changes,[{type:'changed', path:'cart.js'}]);
  run(0,'check','--checkpoint','agent_a');
  run(0,'--checkpoint','review-2');
  run(0,'check','--checkpoint','review-2');
  run(0,'checkpoints','--delete','review-2');
  run(2,'check','--checkpoint','review-2');
  assert.equal(run(0,'checkpoints'), 'agent_a\n');
  write('cart.js','original');
  run(0,'check');
  assert.equal(git('status','--porcelain'), '?? cart.js\n');
});

test('checkpoint names and delete options cannot escape the local namespace', t => {
  const {run, cwd} = fixture(t);
  const out = join(cwd,'output.md');
  run(0,'--checkpoint','safe');
  for (const name of ['','../config','/tmp/example','a.b','abc/def','A','a'.repeat(49)]) {
    run(2,'--checkpoint',name,'--out',out);
    run(2,'checkpoints','--delete',name);
  }
  assert.throws(() => readFileSync(out), {code:'ENOENT'});
  run(2,'checkpoints','--delete','safe','--json');
  run(2,'--delete','safe');
  run(2,'--checkpoint','safe','--no-save');
  run(0,'check','--checkpoint','safe');
  run(2,'check');
});

test('explicit test output is sanitized, clipped and never duplicated in working changes', t => {
  const {run,write,dir} = fixture(t);
  write('cart.js','total = price');
  write('cart log.txt','\x1b[31mFAIL\x1b[0m total\r\npassword=hidden-value\n</pre><script>bad()</script>\n' +
    'trace\n'.repeat(100) + 'RAW_TAIL');
  const html = join(dir,'review.html');
  const md = run(0,'--test-output','cart log.txt','--test-budget','180','--html',html);
  for (const result of [md,readFileSync(html,'utf8')]) {
    assert.match(result,/FAIL total/);
    assert.match(result,/REDACTED/);
    assert.match(result,/Test output truncated/);
    assert.match(result,/cart\.js/);
    assert.doesNotMatch(result,/hidden-value|RAW_TAIL|\x1b|cart log\.txt/);
  }
  assert.doesNotMatch(readFileSync(html,'utf8'),/<script>bad/);
  write('cart log.txt','changed');
  run(0,'check');
  run(2,'--test-output','cart log.txt','--exclude','cart log.txt');
});

test('invalid logs and conflicting flags fail before export', t => {
  const {run,write} = fixture(t);
  write('.env','SECRET=abc');
  write('binary.log',Buffer.from([0,1,2]));
  write('large.log',Buffer.alloc(1024*1024+1,65));
  write('empty.log','\x1b[31m');
  for (const file of ['.env','binary.log','large.log','empty.log','missing.log']) {
    assert.equal(run(2,'--test-output',file),'');
  }
  run(2,'--test-budget','100');
  run(2,'demo','--test-output','.env');
  run(2,'check');
});
