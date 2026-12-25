# The guestbook's backend

One small Cloudflare Worker and one small database (D1). Nothing to keep running: it wakes up when someone reads or writes a note. It fits in Cloudflare's free plan.

- Visitors' page talks to `/api/notes`.
- You look after the notes at `/admin` (works on a phone).

The folder starts with `_` so GitHub Pages leaves it out of shumokh.dev.

## Where things are

| file | what |
|---|---|
| `src/words.js` | blocked words, English and Arabic. Edit freely |
| `src/limits.js` | how many notes a visitor, and everyone together, may send |
| `src/rules.js` | what a note may be: lengths, links, words |
| `src/index.js` | reading and writing notes |
| `src/admin.js`, `src/admin-page.js` | your page |
| `src/sign-in.js` | who may open your page |
| `wrangler.jsonc` | settings: allowed addresses, way to sign in |
| `migrations/` | the database's shape. Never edit an old file, add a new one |

## On your computer

You need Node 22 or newer. In this folder:

```sh
npm install
cp .dev.vars.example .dev.vars
npm run seed    # a few sample notes
npm run dev     # http://localhost:8787
```

Your page: http://localhost:8787/admin. The password is the one in `.dev.vars`.

`npm test` checks everything. It uses its own empty database.

## Putting it on Cloudflare

The first time:

1. `npx wrangler login`, then press Allow in the browser.
2. `npx wrangler d1 create guestbook`, then add the `database_id` it prints to `d1_databases` in `wrangler.jsonc`. It is not a secret.
3. On GitHub: Settings, Developer settings, OAuth Apps, New OAuth App.
   - Homepage: `https://shumokh.dev`
   - Callback: `https://shumokh-guestbook.shumokhalsharif.workers.dev/admin/callback`
   - Put the Client ID in `GITHUB_CLIENT_ID` in `wrangler.jsonc` (not a secret). Generate a client secret for step 5.
4. `npm run deploy`
5. The secrets. They are typed into the terminal, never into a file:
   - `openssl rand -base64 32 | npx wrangler secret put SESSION_SECRET`
   - `npx wrangler secret put GITHUB_CLIENT_SECRET`

Until step 5 is done it answers every request with an error. That is on purpose.

After that, every change is only `npm run deploy`.

## Turning new notes off in an emergency

- **From your phone:** open `/admin`, press **Closed**. People can still read.
- **From the computer:** `npm run close`. To open again, with approval on: `npm run open`.

If someone may have got into your page, run the `SESSION_SECRET` line again. That signs everyone out.

## Changing your mind

- **Approve first, or show right away:** the switch on your page.
- **GitHub or a password:** change `SIGN_IN` in `wrangler.jsonc` to `"password"`, run `npx wrangler secret put ADMIN_PASSWORD` (16 characters or more), then `npm run deploy`.

## Backups

- `npm run backup` saves a copy in `backups/`. Git ignores that folder: the repo is public, and those are people's words.
- Cloudflare also remembers the last 7 days by itself. To go back to a moment:
  `npx wrangler d1 time-travel restore guestbook --timestamp=2026-12-31T18:00:00Z`

## Good to know

- Deleted notes stay in the bin for 30 days, then go for good.
- No IP address is saved. The limits use a scrambled code that is removed within about two days.
- The free plan's daily limits (100,000 requests, 5 million database rows read) are shared with your other Cloudflare projects. If they run out, things stop until 00:00 UTC. There is no bill.
- Turnstile (Cloudflare's bot check) is not used. It would stop smarter bots, but it adds an outside script to the page and a privacy notice. Approving notes first already keeps spam off the page. Add it only if the New list fills with spam.
