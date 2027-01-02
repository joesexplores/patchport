// This public walkthrough uses a fictional store. Never collect the local checkout here.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildBrief } from '../src/brief.js';
import { renderHtml } from '../src/html.js';

const example = buildBrief({
  branch: 'cart-quantity', head: '71abc04b910f',
  files: [{
    path: 'cart.js', status: 'M',
    diff: `diff --git a/cart.js b/cart.js
--- a/cart.js
+++ b/cart.js
@@ -1,2 +1,6 @@
 const price = 40;
+let quantity = 1;
+function addHoodie() {
+  quantityLabel.textContent = ++quantity;
+}
 total.textContent = '$' + price;`
  }]
}, {
  testOutput: 'FAIL cart total · Expected $80 for two hoodies, received $40.',
  goal: 'Let shoppers change how many hoodies they want.',
  next: 'Fix the total in cart.js. Two $40 hoodies still show $40. They should show $80.'
});
const template = readFileSync(new URL('./walkthrough.html', import.meta.url), 'utf8');
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const page = template.replace(/{{(goal|next|markdown)}}/g, (_, key) => escape(example[key]));
writeFileSync(new URL('../docs/index.html', import.meta.url), page);
writeFileSync(new URL('../docs/example.html', import.meta.url), renderHtml(example));
