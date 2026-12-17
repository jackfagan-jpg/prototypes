// Encrypt a self-contained HTML page behind a password.
//
// Usage: node tools/encrypt.mjs <input.html> <output.html> <password> [title]
//
// The page is gzipped, then encrypted with AES-256-GCM using a key derived from
// the password (PBKDF2-SHA256, 600k iterations, random salt). The output page
// shows a password form and decrypts in the browser with WebCrypto, so the
// prototype is never readable in the repo or on the public URL.
// Title defaults to the input page's <title>.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { webcrypto as crypto } from 'node:crypto';

export async function encryptPage(html, password, title) {
  const ITER = 600000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
    baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const plain = gzipSync(Buffer.from(html, 'utf8'), { level: 9 });
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  const b64 = (u) => Buffer.from(u).toString('base64');
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const t = esc(title || 'Prototype');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>${t}</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center;
    font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; background: #f4f4f6; color: #16161d; }
  @media (prefers-color-scheme: dark) { body { background: #16161d; color: #f4f4f6; } }
  form { width: min(360px, 90vw); display: grid; gap: 12px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  p { margin: 0; opacity: .75; font-size: 14px; }
  label { font-size: 14px; font-weight: 600; }
  input { font: inherit; padding: 10px 12px; border: 1px solid #8a8a99; border-radius: 6px; }
  button { font: inherit; font-weight: 600; padding: 10px 12px; border: 0; border-radius: 6px;
    background: #5b2fd1; color: #fff; cursor: pointer; }
  button:disabled { opacity: .6; cursor: wait; }
  #err { color: #c62828; font-size: 14px; min-height: 1.5em; }
  @media (prefers-color-scheme: dark) { #err { color: #ff8a80; } }
</style>
</head>
<body>
<form id="f">
  <h1>${t}</h1>
  <p>This prototype is password protected.</p>
  <label for="pw">Password</label>
  <input id="pw" type="password" autocomplete="current-password" required autofocus>
  <button id="go" type="submit">Open prototype</button>
  <div id="err" role="alert" aria-live="polite"></div>
</form>
<script>
const D = { s: "${b64(salt)}", i: "${b64(iv)}", n: ${ITER}, z: 1, c: "${b64(cipher)}" };
const KEY = 'pp:' + location.pathname;
const u8 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function open(pw) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: u8(D.s), iterations: D.n, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8(D.i) }, key, u8(D.c));
  if (D.z) bytes = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const html = new TextDecoder().decode(bytes);
  try { sessionStorage.setItem(KEY, pw); } catch (e) {}
  document.open(); document.write(html); document.close();
}
document.getElementById('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('go'), err = document.getElementById('err');
  btn.disabled = true; btn.textContent = 'Opening...'; err.textContent = '';
  try { await open(document.getElementById('pw').value); }
  catch (x) { err.textContent = 'That password is not right. Try again.'; btn.disabled = false; btn.textContent = 'Open prototype'; }
});
let saved = null; try { saved = sessionStorage.getItem(KEY); } catch (e) {}
if (saved) open(saved).catch(() => { try { sessionStorage.removeItem(KEY); } catch (e) {} });
</script>
</body>
</html>
`;
}

export function titleOf(html) {
  const m = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return m ? m[1].trim() : '';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , input, output, password, title] = process.argv;
  if (!input || !output || !password) {
    console.error('Usage: node tools/encrypt.mjs <input.html> <output.html> <password> [title]');
    process.exit(1);
  }
  const html = readFileSync(input, 'utf8');
  const page = await encryptPage(html, password, title || titleOf(html));
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, page);
  console.log(`Wrote ${output} (${(page.length / 1024).toFixed(0)} KB)`);
}
