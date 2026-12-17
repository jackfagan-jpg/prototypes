# Prototypes

Password-protected hosting for design prototypes, so test participants can open
them without a Claude, GitHub or GitLab login.

Each prototype lives in its own folder and is served at
`https://<pages-host>/prototypes/<slug>/`. Every page in this repo is encrypted
(AES-256-GCM, key from PBKDF2-SHA256 with 600k iterations). Visitors see a
password form, and the page decrypts in their browser. **Only encrypted output is
ever committed.** The plaintext build stays in its Claude artifact.

## Publish a prototype

1. Download the artifact's built `index.html` (it must be self-contained).
   Save it under `_src/` (git-ignored) or anywhere outside the repo.
2. Encrypt it into a folder:

   ```bash
   node tools/publish.mjs _src/my-prototype.html my-prototype
   ```

   This writes `my-prototype/index.html` and prints a generated password.
   Pass `--password <pw>` to choose one, or `--title <title>` to override the
   title shown on the password screen (defaults to the page's `<title>`).
3. Save the password in a password manager. It is not stored anywhere else.
4. Commit `my-prototype/index.html` and push. Pages redeploys on its own.

To update a prototype, run step 2 again with the same slug and password.
To revoke access, run it with a new password and push.

## What is visible without the password

- The folder name (URL) and the title on the password screen.
- The page size.

Nothing else. Pick slugs and titles that are fine to be public.

## Before publishing a prototype

- Confirm the client allows it on a public, password-gated URL, especially if
  it shows client marks or logos.
- Check how it saves data. Anything that uses claude.ai artifact storage or
  connectors will display but not save on this host. `localStorage` works.
- Open the live URL and try a wrong password, the right password and the full
  click-through.

## Files

- `tools/encrypt.mjs`: the encryption, usable on its own
  (`node tools/encrypt.mjs in.html out.html <password> [title]`).
- `tools/publish.mjs`: encrypts into `<slug>/index.html` and generates a password.
- `index.html`: a plain landing page that lists nothing.
- `robots.txt`, `.nojekyll`: keep crawlers out, serve files as is.
