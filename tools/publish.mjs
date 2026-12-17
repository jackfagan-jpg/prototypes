// Publish one prototype: encrypt a built artifact page into <slug>/index.html.
//
// Usage: node tools/publish.mjs <input.html> <slug> [--password <pw>] [--title <title>]
//
// With no --password, a random one is generated and printed. Passwords are never
// written to the repo: keep them somewhere safe (a password manager).
// Only the encrypted output is written into the repo. Never commit the input.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { encryptPage, titleOf } from './encrypt.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
let password = opt('--password');
const titleArg = opt('--title');
const [input, slug] = args;

if (!input || !slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
  console.error('Usage: node tools/publish.mjs <input.html> <slug> [--password <pw>] [--title <title>]');
  console.error('slug: lower case letters, numbers and dashes, e.g. iacet-setting');
  process.exit(1);
}
if (['tools', 'node_modules'].includes(slug)) { console.error(`"${slug}" is reserved`); process.exit(1); }

if (!password) {
  // 4 groups of 5 from an unambiguous alphabet: about 100 bits, easy to read aloud
  const A = 'abcdefghjkmnpqrstuvwxyz23456789';
  password = Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => A[randomInt(A.length)]).join('')).join('-');
}

const html = readFileSync(input, 'utf8');
const title = titleArg || titleOf(html) || slug;
const page = await encryptPage(html, password, title);
if (page.includes(html.slice(0, 200))) throw new Error('Plaintext found in output, aborting');
const out = join(root, slug, 'index.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page);

console.log(`Encrypted "${title}" -> ${slug}/index.html (${(page.length / 1024).toFixed(0)} KB)`);
console.log(`Password: ${password}`);
