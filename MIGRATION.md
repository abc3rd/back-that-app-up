# Back That App Up — sovereign migration (2026-12-13)

- Front-end off the old platform: SDK + vite plugin removed; plain Vite +
  React with `@` alias; zero old-platform strings in src and dist
  (verified by grep, 0 matches). Client renamed to
  `src/api/sovereignClient.js` (`sovereign` export).
- Repo: abc3rd/back-that-app-up (existing). Frozen base branch
  base-2026-12-13 @ 4119aca; work branch sovereign-2026-12-13, merged to
  main after verification per Brad's 2026-12-13 cutover order. Source was
  the 2026-12-12 zip export; its entities (Moment, DriveUsage, User)
  match the data-export CSVs exactly.
- Data: Supabase omega-team-room (nrvxfjnpfiuutuuepjxj), tables
  backthatapp_moments (20 rows), backthatapp_users (3),
  backthatapp_drive_usages (1) — 24 rows, counts verified in DB and CSV.
  All-text imported columns; original id column renamed
  base44_id -> legacy_id (data preserved, counts re-verified).
  RLS authenticated-only on all three (anon REST verified 401
  permission denied). Realtime publication added for backthatapp_moments
  (Moments page subscribe).
- Storage: private bucket backthatapp-vault, authenticated-only policy.
  New uploads/signing run there. Legacy audio_uri values
  (mp/private/...) were not in the export, so old clips' audio cannot be
  signed/played until those files are recovered — metadata/transcripts
  are intact in backthatapp_moments.
- Auth: Supabase Auth — password + magic link (added to /login) +
  Google provider mapping; profile row in backthatapp_users keyed by
  email (role/plan preserved, plan defaults free; updateMe cannot change
  role/plan). Register/OTP/reset wired to Supabase.
- Functions in compat layer: searchMoments via /api/invoke-llm
  (GEMINI_API_KEY or ANTHROPIC_API_KEY in Vercel env, server-side only;
  honest 503 until a key is set — never fake answers);
  deleteUserAccount deletes own moments + profile + sign-out (Auth
  identity removal phase two); dropboxStatus reports not connected.
  Phase two (loud error, nothing sent to old platform): transcription
  (needs speech-to-text key/service), Dropbox/Drive upload + linking
  (needs Brad's own OAuth apps), SendEmail, app-level MFA management,
  MCP OAuth consent page (honest notice at /oauth-consent).
- Magenta marker: ::selection/focus #e600e6 in index.css (app already
  carries magenta neon). Mobile-first layout unchanged from original.
- Env in Vercel: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.
  Optional GEMINI_API_KEY / ANTHROPIC_API_KEY for AI search.
- Tests: npm test 11/11 pass. Local build clean.

## Deployment (2026-12-13)
- GitHub: base-2026-12-13 @ 4119aca (frozen), sovereign-2026-12-13
  @ 8b9c21e, PR #2 merged to main 90b26ec.
- Vercel: team cloud-connects, project back-that-app-up
  (prj_8ufXbvEdYX8S12zpn2hUDQ16Nenu), git-linked abc3rd/back-that-app-up
  main, framework vite, deployment protection off, env
  VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY set (prod/preview/dev).
  Production deployment dpl_5KSPigCkvVDEHCKoBa93wcctscQf READY.
- Live: https://back-that-app-up.omegaui.com (domain attached in Vercel,
  verified=true, wildcard DNS resolved — no IONOS record needed) and
  https://back-that-app-up-cloud-connects.vercel.app. Routes /, /login,
  /register, /moments, /settings, /about, /privacy, /terms, /contact,
  /forgot-password, /reset-password, /onboarding, /oauth-consent,
  /landing.html all verified 200 on both hosts.
- Live bundle (45 files crawled incl. lazy chunks): 0 old-platform refs,
  Supabase host present, magenta marker present.
- /api/invoke-llm verified honest 503 until GEMINI_API_KEY /
  ANTHROPIC_API_KEY is added to this Vercel project (compiled key ask).
- Leftovers: legacy audio files (mp/private/...) not in export — old
  moments' playback needs those files recovered; transcription,
  Dropbox/Drive linking+upload, SendEmail, MFA management, MCP consent
  are phase two; Google OAuth provider must be enabled in Supabase Auth
  before the Google button works (password + magic link work without it).
