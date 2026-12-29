// Only the synthetic fixture belongs on GitHub Pages.
import { writeFileSync } from 'node:fs';
import { buildBrief } from '../src/brief.js';
import { demo } from '../src/demo.js';
import { renderHtml } from '../src/html.js';

const banner = '<div style="text-align:center;padding:12px;background:#221e32;color:white;font-size:14px">Interactive example · <a style="color:white" href="https://github.com/joesexplores/patchport#try-it-on-sample-code">Get PatchPort on GitHub ↗</a></div>';
const page = renderHtml(buildBrief(demo, demo)).replace('<body>', '<body>' + banner);
writeFileSync(new URL('../docs/index.html', import.meta.url), page);
