// A self-contained example. No local Git data is used in demo mode.
export const demo = {
  branch: 'fix/stream-scroll',
  head: 'f3a81c25432b91541e58b339a79f074aca10f16e',
  goal: 'Keep streaming replies in view until the reader scrolls up.',
  next: 'Test on mobile Safari. Check that scrolling back down resumes follow mode.',
  testOutput: 'PASS test/scroll.test.ts\n1 test passed · Mobile Safari still needs manual testing.',
  files: [
    {
      path: 'src/Chat.tsx',
      status: 'M',
      diff: `diff --git a/src/Chat.tsx b/src/Chat.tsx
--- a/src/Chat.tsx
+++ b/src/Chat.tsx
@@ -1,10 +1,14 @@
 import { useLayoutEffect, useRef } from 'react';
+import { nearBottom } from './scroll';
 
 export function Chat({ reply }: { reply: string }) {
   const feed = useRef<HTMLDivElement>(null);
+  const follow = useRef(true);
   useLayoutEffect(() => {
     const el = feed.current;
-    if (el) el.scrollTop = el.scrollHeight;
+    if (el && follow.current) el.scrollTop = el.scrollHeight;
   }, [reply]);
-  return <div ref={feed}>{reply}</div>;
+  return <div ref={feed} onScroll={event => {
+    follow.current = nearBottom(event.currentTarget);
+  }}>{reply}</div>;
 }`
    },
    {
      path: 'src/scroll.ts',
      status: 'A',
      diff: `diff --git a/src/scroll.ts b/src/scroll.ts
new file mode 100644
--- /dev/null
+++ b/src/scroll.ts
@@ -0,0 +1,5 @@
+type Viewport = Pick<HTMLElement, 'scrollTop' | 'scrollHeight' | 'clientHeight'>;
+
+export function nearBottom(el: Viewport) {
+  return el.scrollHeight - el.clientHeight - el.scrollTop <= 24;
+}`
    },
    {
      path: 'test/scroll.test.ts',
      status: 'A',
      diff: `diff --git a/test/scroll.test.ts b/test/scroll.test.ts
new file mode 100644
--- /dev/null
+++ b/test/scroll.test.ts
@@ -0,0 +1,8 @@
+import { expect, test } from 'vitest';
+import { nearBottom } from '../src/scroll';
+
+test('pause when reading history and resume near the end', () => {
+  const view = { scrollHeight: 900, clientHeight: 400 };
+  expect(nearBottom({ ...view, scrollTop: 320 })).toBe(false);
+  expect(nearBottom({ ...view, scrollTop: 476 })).toBe(true);
+});`
    }
  ]
};
