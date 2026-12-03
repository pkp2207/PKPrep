# PKPrep

PKPrep is a practice room for job interviews. Describe the job you are preparing for, answer the generated questions out loud with an AI voice interviewer, and get a scored assessment with specific feedback and a transcript.

## Features

- **Tailored interviews.** Create an interview from a role, level, focus and tech stack, and optionally paste a job description to get questions written for it.
- **Voice interviewer.** A Vapi voice agent asks the questions, listens and follows up. You see a live transcript, and can mute or end the call.
- **Scored feedback.** Each attempt is scored 0–100 across five skills (communication, technical knowledge, problem solving, cultural fit, confidence and clarity), with strengths, areas to improve and a final assessment.
- **Attempt history.** Retake an interview as often as you like. Every attempt keeps its own score, feedback and transcript.
- **Progress dashboard.** Average, latest and best scores, the trend across attempts, and your average per skill.
- **Light and dark themes**, responsive layout, keyboard and screen-reader support.

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, server components, server actions), React 19, TypeScript |
| Auth and data | Firebase Authentication, Firestore through the Admin SDK (server only) |
| Voice | Vapi Web SDK |
| AI | Vercel AI SDK 7 with Google Gemini |
| UI | Tailwind CSS 4, shadcn/ui primitives, lucide icons |
| Validation and tests | zod 4, Vitest |

## Getting started

Requires Node.js 20.9 or newer.

```sh
git clone git@github.com:pkp2207/PKPrep.git
cd PKPrep
npm install
cp env.example .env.local   # then fill in the values
npm run dev
```

Open http://localhost:3000.

### Environment variables

`env.example` lists every variable the code reads. Never commit a real `.env` file.

| Variable | Required | Purpose |
| --- | --- | --- |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Yes | Service account for the Firebase Admin SDK (sessions and all Firestore access). |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Yes | Gemini API key for question writing and feedback. |
| `GEMINI_MODEL` | No | Model id. Defaults to `gemini-flash-latest`, Google's alias for the current Flash model. |
| `NEXT_PUBLIC_VAPI_WEB_TOKEN` | For voice | Vapi public key used in the browser. Without it, interviews cannot be taken. |
| `NEXT_PUBLIC_VAPI_WORKFLOW_ID` or `NEXT_PUBLIC_VAPI_ASSISTANT_ID` | No | Enables "set it up by voice" on the new-interview page. |
| `VAPI_WEBHOOK_SECRET` | With voice setup | Shared secret that the Vapi workflow must send to `/api/vapi/generate`. |
| `CSP_ENFORCE` | No | `true` to enforce the Content-Security-Policy. Anything else sends it report-only (see Security notes). |
| `NEXT_PUBLIC_FIREBASE_*` | No | Override the Firebase web config in `firebase/client.ts` to use a different project. |

### Firebase setup

1. Enable **Email/Password** sign-in in Firebase Authentication.
2. Create a Firestore database. The app uses three collections: `users`, `interviews` and `feedback`.
3. The dashboard runs two queries on `interviews` that need composite indexes. The first time each query runs, the server log prints a Firebase console link that creates the index.
4. The browser never reads or writes Firestore directly, so client access can be denied entirely. `firestore.rules` contains those rules; deploy them with `firebase deploy --only firestore:rules`.
5. Rate limits are stored in a `rateLimits` collection. Add a Firestore TTL policy so old entries are deleted: collection group `rateLimits`, timestamp field `expiresAt` (console: Firestore > TTL > Add policy, or `gcloud firestore fields ttls update expiresAt --collection-group=rateLimits --enable-ttl --project=<PROJECT_ID>`). Deletion can lag by about a day, which is harmless because the limiter ignores entries outside its window. No extra index is needed.

### Voice setup (optional)

Creating an interview with the form needs no Vapi workflow. To also offer voice setup, the Vapi workflow's API request step must call `POST /api/vapi/generate` with:

- the header `X-Vapi-Secret: <VAPI_WEBHOOK_SECRET>` (or `Authorization: Bearer <VAPI_WEBHOOK_SECRET>`), and
- a JSON body with `role`, `level`, `type`, `techstack` (comma-separated), `amount` and `userid`.

The endpoint returns 503 until `VAPI_WEBHOOK_SECRET` is set and 401 for a missing or wrong secret.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (mocked; no network or credentials needed) |
| `npm run test:e2e` | Playwright + axe smoke tests. Builds into `.next-e2e`, serves on port 3100, needs no credentials. First run: `npx playwright install chromium` |

To build while a dev server is running, use a separate output folder so the dev server's files are not overwritten: `NEXT_DIST_DIR=.next-build npm run build`.

## Project structure

```
app/                    Routes: (auth) sign-in and sign-up, (root) dashboard, interview, feedback, about
app/api/vapi/generate   Secret-protected endpoint for the Vapi voice workflow
proxy.ts                Per-request nonce and Content-Security-Policy (policy in lib/csp.ts)
components/             UI components (Agent is the voice session)
firebase/               Admin SDK (server only) and web client (auth only)
lib/actions/            Server actions: the only entry points the browser can call
lib/auth/               Session cookie handling
lib/data/               Firestore reads (server only)
lib/ai/                 Gemini prompts for questions and feedback
lib/                    Validation schemas, scoring, stats, rate limiting, helpers
tests/                  Vitest unit tests; tests/e2e holds the Playwright specs
```

## Security notes

- Sessions are httpOnly Firebase session cookies. Signing out revokes the user's refresh tokens, which ends their sessions on every device.
- Server actions take the user from the session, never from their arguments, and validate all input with zod.
- Model calls are rate limited per user. Limits are shared across server instances through Firestore (`lib/rate-limit-store.ts`). If Firestore is unreachable, the check falls back to an in-memory limiter per instance, so an outage never blocks users.
- Text typed or spoken by users is passed to the model as delimited data, and the total score is computed by the server rather than taken from the model.
- A nonce-based Content-Security-Policy is built per request in `proxy.ts`. It is **report-only by default**, so a mistake cannot silently break Firebase sign-in or voice calls: violations only appear in the browser console. Check `/sign-in`, the dashboard and a live interview call for violations, then set `CSP_ENFORCE=true`. Every page must stay dynamically rendered for nonces to work. When you add a third-party script, image, API or iframe host, add it to `lib/csp.ts` and its test.

## License

MIT. See [LICENSE](LICENSE). The bundled Mona Sans font is licensed under the SIL Open Font License ([app/fonts/OFL.txt](app/fonts/OFL.txt)).
