# PKPrep: guidance for Claude

AI mock-interview app. Next.js 16 (App Router, server actions), React 19, TypeScript,
Firebase Auth + Firestore (Admin SDK only), Vapi voice, Vercel AI SDK 7 with Gemini, zod 4,
Tailwind 4 + shadcn, Vitest. Personal project (not Visa GHE). Read `README.md` for setup.

## Commands

```bash
npm run dev          # dev server
npm run typecheck    # tsc --noEmit  (must be clean)
npm run lint         # eslint        (must be clean)
npm test             # unit tests, mocked, no network or .env
NEXT_DIST_DIR=.next-build npm run build   # verification build; needs no credentials
npm run test:e2e     # Playwright + axe, builds into .next-e2e, port 3100, no credentials; run it with the sandbox lifted
```

Before calling work done: typecheck, lint, `npm test`, and for route, auth or config changes
also the verification build. Never build into `.next` while a dev server may be running; use
`NEXT_DIST_DIR=.next-build` and delete that folder afterwards.

## Architecture

- `lib/actions/*.ts` (`"use server"`) are the only entry points the browser can call.
  `lib/data/*.ts` are server-only Firestore reads used by pages. `lib/ai/*.ts` hold the prompts.
- `lib/auth/session.ts`: `getCurrentUser()` (cached per request) and `requireUser()` for pages.
  The session is an httpOnly Firebase session cookie.
- `firebase/admin.ts` initialises lazily (`adminAuth()`, `adminDb()`), so builds and tests need
  no credentials. `firebase/client.ts` is browser Auth only; the browser never touches Firestore.
- Collections: `users`, `interviews`, `feedback` (one document per attempt, with transcript).
- `app/api/vapi/generate` is called by the Vapi workflow and requires `VAPI_WEBHOOK_SECRET`.
- `proxy.ts` (Next 16's replacement for middleware) sets a per-request nonce and the CSP built by `lib/csp.ts`. It is report-only unless `CSP_ENFORCE=true`. `app/layout.tsx` reads the `x-nonce` header for the theme script, so pages must stay dynamic.
- Rate limits: `lib/rate-limit-store.ts` is a Firestore-backed sliding window (`rateLimits` collection, hashed doc ids, TTL on `expiresAt`) that fails open to the in-memory `lib/rate-limit.ts`.

## Conventions

- Actions return `ActionResult<T>` (`{ ok: true, data } | { ok: false, error }`), never throw to
  the client, and return generic messages (log detail server-side). The form action returns
  `InterviewFormState` instead, for `useActionState`.
- Take the user from the session inside the action. Never accept a user id, role or score from
  the caller. Re-validate all input with zod (`lib/validation.ts`).
- A `"use server"` file exports only actions. Helpers go in other modules.
- Pure logic (scoring, stats, rate limiting, tech names) lives in modules without
  `server-only` and has unit tests. Add or update a test with each behaviour change.
- New Firestore queries should filter by equality only and sort in memory where the result set
  is small, so they need no new composite index.
- UI uses the theme tokens in `app/globals.css` (`bg-card`, `text-muted-foreground`, `.surface`);
  no hard-coded greys. Scores are shown as a number plus a word label, never colour alone.
- User-supplied text goes into prompts inside delimiters, with an instruction to treat it as data.

## Gotchas

- `.env*` is unreadable in the Claude sandbox. Never print, copy or commit env values.
- The sandbox cannot create `.git` in a folder that was not a repository at session start, and
  HTTPS clones fail behind the corporate TLS proxy; use the SSH remote.
- npm needs `--cache "$TMPDIR/npm-cache"` inside the sandbox.
- Voice calls and Firebase flows cannot be exercised without credentials and a browser, so
  changes to `components/Agent.tsx` or auth need a manual check by the user.
- Chromium cannot launch inside the sandbox (killed immediately), so `npm run test:e2e` must run
  with the sandbox lifted. The e2e web server overrides every credential variable with a
  placeholder; keep it that way, and delete `.next-e2e`, `playwright-report` and `test-results` afterwards.
- Agent worktrees live in `.claude/worktrees`; ESLint and tsc exclude `.claude`.
- Paths matching `*password*`, `*secret*`, `.env*` are denied to the sandbox, so files with those names (for example a forgot-password page) cannot be created by Claude.

## Git

- Personal repo: no `GENAI=` tags and no `Co-Authored-By` lines. Short conventional commit
  messages (`feat:`, `fix:`, `chore:`, `test:`).
- Do not commit or push unless asked. Work on a feature branch, not `main`.

## Not done yet

Enforcing the CSP (`CSP_ENFORCE=true`, after a manual browser check), password reset and email
verification, signed-in end-to-end tests, deleting an account.
