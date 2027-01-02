const esc = value => String(value ?? '').replace(/[&<>"]/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

const icon = paths => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const branch = icon('<circle cx="6" cy="5" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="19" r="2.5"/><path d="M6 8v8m12-7c0 7-12 2-12 7"/>');
const copy = icon('<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/>');
const search = icon('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>');
const chevron = icon('<path d="m6 9 6 6 6-6"/>');

function fileCard({ path, status, diff }) {
  let plus = 0, minus = 0, left = 0, right = 0, inHunk = false;
  const rows = String(diff || 'No preview available.').replace(/\n$/, '').split('\n').map(line => {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    let kind = '', a = '', b = '';
    if (hunk) {
      left = Number(hunk[1]);
      right = Number(hunk[2]);
      inHunk = true;
      kind = 'hunk';
    } else if (!inHunk && /^(diff --git |index |--- |\+\+\+ )/.test(line)) {
      kind = 'meta';
    } else if (line.startsWith('+')) {
      kind = 'add';
      if (inHunk) b = right++;
      plus++;
    } else if (line.startsWith('-')) {
      kind = 'del';
      if (inHunk) a = left++;
      minus++;
    } else if (inHunk && line.startsWith(' ')) {
      a = left++;
      b = right++;
    }
    return `<span class="row ${kind}"><i aria-hidden="true">${a}</i><i aria-hidden="true">${b}</i><code>${esc(line) || ' '}</code></span>`;
  });
  return `<details open><summary>${chevron}<span class="status">${esc(status)}</span><bdi>${esc(path)}</bdi><span class="counts"><b>+${plus}</b> <em>−${minus}</em></span></summary><div class="diff" tabindex="0" role="region" aria-label="Diff for ${esc(path)}">${rows.join('')}</div></details>`;
}

const styles = `
*{box-sizing:border-box} :root{--paper:#faf9f6;--ink:#211f2b;--muted:#666373;--accent:#6236e8;--rule:#e2e0dc;--mono:ui-monospace,SFMono-Regular,Consolas,monospace}
body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
main,header,footer{width:min(1040px,92%);margin:auto}
button,input,textarea{font:inherit;color:inherit}button,summary{cursor:pointer}button,input,label{border-radius:9px}
button{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:white;border:1px solid var(--rule);padding:10px 15px;font-size:14px;font-weight:600}
button:hover,summary:hover{background:#f3f0fb}button.primary{background:var(--accent);color:white;border-color:transparent;box-shadow:0 2px 5px #3d1e9226}button.primary:hover{background:#5125cc}
:focus-visible{outline:3px solid #987afa;outline-offset:2px}svg{flex:none}
header,footer,.bar,.actions,.brand,.ref,summary,label{display:flex;align-items:center;gap:10px}
header,footer,.bar{justify-content:space-between}header{padding:23px 0;border-bottom:1px solid var(--rule)}.brand{font-weight:750;font-size:23px;letter-spacing:-1px}
.hero{position:relative;padding:46px 0 30px;overflow:hidden}.hero>svg{position:absolute;right:0;top:12px;width:33%;height:170px;z-index:-1}
h1,h2,p{margin:0}h1{font:normal clamp(38px,6vw,72px)/1.08 Georgia,serif;letter-spacing:-.055em;margin-bottom:16px}h1 span{color:var(--accent)}
.ref{color:var(--muted);font:13px/1.5 var(--mono);width:65%;overflow-wrap:anywhere;flex-wrap:wrap}.ref bdi{color:var(--accent);font-weight:600;max-width:100%}
section{border:1px solid var(--rule);background:white;border-radius:15px;display:grid;grid-template-columns:1fr 1fr;box-shadow:0 2px 3px #211f2b04}
article{padding:24px 27px;min-width:0}article:only-child{grid-column:1/-1}article+article{border-left:1px solid var(--rule);background:#f4f1ff;border-radius:0 15px 15px 0}
h2{font-size:22px;letter-spacing:-.7px}article h2{color:var(--accent);font:700 12px/1.5 var(--mono);letter-spacing:.09em;text-transform:uppercase;margin-bottom:10px}
p{font-size:17px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}
.bar{margin:38px 0 16px;flex-wrap:wrap}.bar span{font:14px var(--mono);color:var(--muted)}label{background:white;padding:0 12px;border:1px solid var(--rule);color:var(--muted)}input{background:transparent;width:180px;min-width:0;padding:9px 0;border:0;font-size:14px}
details{background:white;border:1px solid var(--rule);border-radius:12px;margin-bottom:16px;overflow:hidden}
summary{list-style:none;padding:15px 18px;font:600 14px/1.5 var(--mono)}summary::-webkit-details-marker{display:none}summary svg{color:var(--muted)}details:not([open]) svg{transform:rotate(-90deg)}
summary bdi{overflow-wrap:anywhere;white-space:pre-wrap}.status{padding:2px 7px;border-radius:5px;background:#f0ebff;color:#5d36cf;font-size:12px}
.counts{margin-left:auto;white-space:nowrap;font-size:13px}b{color:#137047}em{font-style:normal;color:#b63746}
.diff{border-top:1px solid var(--rule);overflow:auto;max-height:520px;padding:8px 0;font:13px/1.8 var(--mono);tab-size:4}.diff:focus-visible{outline-offset:-3px}
.row{display:flex;white-space:pre;min-width:100%;width:max-content}.row i{width:4.5em;text-align:right;padding-right:1em;font-style:normal;color:#75717f;user-select:none}.row code{font:inherit;padding:0 16px;unicode-bidi:isolate}
.add{background:#e6f8ee;color:#13553a}.del{background:#ffebeb;color:#962c3e}.hunk{background:#f3efff;color:#583cad}.meta{color:var(--muted)}
footer{padding:30px 0 50px;color:var(--muted);font-size:13px}
dialog{width:min(850px,94%);color:var(--ink);border:none;border-radius:15px;padding:22px}dialog::backdrop{background:#16112580}dialog .bar{margin-top:0}
textarea{resize:vertical;width:100%;height:55vh;border:1px solid var(--rule);padding:16px;font:13px/1.6 var(--mono);background:var(--paper)}
#note{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);border-radius:12px;padding:12px 22px;color:white;background:var(--ink);width:max-content;max-width:95%}#note:empty{display:none}
@media(max-width:680px){header{align-items:flex-start;flex-direction:column;gap:18px}.hero{padding:28px 0}.hero>svg{display:none}.ref{width:100%}section{display:block}article{padding:18px}article+article{border:0;border-top:1px solid var(--rule);border-radius:0 0 15px 15px}label,input{width:100%}.row i{display:none}.bar .actions{width:100%}summary{padding:12px 9px;gap:6px;font-size:12px}button{font-size:13px;padding:9px 11px}.actions{flex-wrap:wrap}}
`;

const behavior = `
const $ = id => document.getElementById(id);
const cards = Array.from(document.querySelectorAll('details'));
$('filter').oninput = event => {
  const needle = event.target.value.trim().toLowerCase();
  let count = 0;
  for (const card of cards) {
    card.hidden = !card.querySelector('bdi').textContent.toLowerCase().includes(needle);
    if (!card.hidden) count++;
  }
  $('count').textContent = count;
  $('filterNotice').hidden = !event.target.value;
  $('empty').hidden = count > 0;
};
$('view').onclick = () => $('preview').showModal();
$('close').onclick = () => $('preview').close();
let timer;
async function copyMarkdown() {
  const text = $('markdown');
  try {
    await navigator.clipboard.writeText(text.value);
  } catch {
    if (!$('preview').open) $('preview').showModal();
    text.focus();
    text.select();
    $('hint').textContent = 'Press Ctrl+C or ⌘C to copy the selected Markdown.';
    try { if (!document.execCommand('copy')) return; } catch { return; }
  }
  $('preview').close();
  clearTimeout(timer);
  $('note').textContent = 'Markdown copied';
  timer = setTimeout(() => $('note').textContent = '', 2400);
}
$('copy').onclick = $('copyAgain').onclick = copyMarkdown;
`;

export function renderHtml({ branch: ref, head, goal, next, files, markdown, testOutput }) {
  const omitted = markdown.match(/\n_(\d+) more file\(s\) omitted to fit the budget\._\n$/)?.[1];
  const wave = Array.from({length: 20}, (_, i) =>
    `<path d="M0 ${110+i*2} C100 ${-130+i*14} 193 ${260-i*12} 330 ${22+i*4}"/>`).join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>PatchPort · Code handoff</title><style>${styles}</style></head>
<body><header><div class="brand"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="9" fill="#6236e8"/><path d="M8 24V9h11a5 5 0 0 1 0 10h-5m5-5-5 5 5 5" fill="none" stroke="white" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></svg>PatchPort</div>
<div class="actions"><button id="view">View Markdown</button><button class="primary" id="copy" title="Copy the full handoff, including filtered files">${copy}Copy Markdown</button></div></header>
<main><div class="hero"><svg viewBox="0 0 330 170" aria-hidden="true" stroke="#6236e8" fill="none" stroke-width="1.45">${wave}</svg>
<h1>Code handoff<span>.</span></h1><div class="ref">${branch}<bdi>${esc(ref || 'Detached HEAD')}</bdi> / ${esc(head ? head.slice(0, 10) : 'Initial snapshot')}</div></div>
${goal || next ? `<section>${goal ? `<article><h2>Goal</h2><p>${esc(goal)}</p></article>` : ''}${next ? `<article><h2>Next step →</h2><p>${esc(next)}</p></article>` : ''}</section>` : ''}
${testOutput ? `<article style="margin:18px 0;border:1px solid #ded9ef;border-radius:12px"><h2>Test output</h2><pre style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:18rem;overflow:auto" tabindex="0">${esc(testOutput)}</pre></article>` : ''}<div class="bar"><h2>Changed files <span id="count" aria-live="polite">${files.length}</span></h2><label>${search}<input id="filter" type="search" placeholder="Filter by file path" aria-label="Filter by file path"></label></div>
${omitted ? `<p style="font-size:14px;margin-bottom:14px;color:var(--muted)">Showing a partial handoff. ${omitted} more ${omitted === '1' ? 'file was' : 'files were'} omitted to fit the budget.</p>` : ''}
<p hidden id="filterNotice">Filtering only changes this view. Copy Markdown includes the full brief.</p>
<p id="empty" ${files.length ? 'hidden' : ''}>${files.length ? 'No files match your filter.' : 'No files in this handoff.'}</p>
${files.map(fileCard).join('')}</main>
<footer>PatchPort · Offline snapshot<span>Review before sharing</span></footer>
<dialog id="preview" aria-labelledby="title"><div class="bar"><h2 id="title">Markdown preview</h2><div class="actions"><button id="close">Close</button><button class="primary" id="copyAgain">${copy}Copy Markdown</button></div></div>
<p id="hint"></p><textarea readonly id="markdown" aria-label="Markdown">
${esc(markdown)}</textarea></dialog>
<div role="status" id="note"></div><script>${behavior}</script></body></html>\n`;
}
