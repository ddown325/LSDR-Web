/* Module import check: every file (except main.js, which touches the DOM)
 * must parse and import cleanly. */
import { readdirSync, statSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const ROOT = fileURLToPath(new URL('../js', import.meta.url));

function walk(dir) {
  let out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out = out.concat(walk(p));
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

const files = walk(ROOT).filter((f) => !f.endsWith('js/main.js'));
let fail = 0;
for (const f of files) {
  try {
    await import(f);
    console.log('OK  ', f.replace(ROOT, ''));
  } catch (e) {
    fail++;
    console.log('FAIL', f.replace(ROOT, ''), '->', e.message);
  }
}
console.log(fail === 0 ? `\nall ${files.length} modules import cleanly` : `\n${fail} failures`);
process.exit(fail === 0 ? 0 : 1);
