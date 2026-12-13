import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = process.cwd();

function collectFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      collectFiles(full, out);
    } else if (extname(entry) === '.js' || extname(entry) === '.mjs') {
      out.push(full);
    }
  }
  return out;
}

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
if (!pkg || !pkg.name) {
  throw new Error('Invalid package.json');
}

const files = [
  ...collectFiles(join(ROOT, 'src')),
  ...collectFiles(join(ROOT, 'scripts'))
].sort();

for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
}

console.log(`check ok: ${files.length} JS/MJS files + package.json verified`);
