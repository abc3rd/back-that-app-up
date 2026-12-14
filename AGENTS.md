# AGENTS.md

## Project Context

Back That App Up — ambient pre-roll audio capture. Migrated off the old
platform to Brad's sovereign stack on 2026-12-13; see MIGRATION.md.

- `src/`: frontend application source (Vite + React).
- `src/api/sovereignClient.js`: Supabase compat layer (entities / auth /
  functions / integrations) against backthatapp_* tables in the
  omega-team-room Supabase project. RLS authenticated-only.
- `api/invoke-llm.js`: Vercel serverless AI endpoint; keys only in Vercel
  env vars (GEMINI_API_KEY / ANTHROPIC_API_KEY), honest 503 without one.
- `vite.config.js`: plain Vite + React, `@` alias to `src/`.
- `.env.local`: local-only VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY;
  never commit secrets.
- `base44/`: historical entity/function definitions from the export,
  kept for reference; not deployed and not called by the app.

## Working Notes

- `npm run dev` for local dev, `npm run build` + `npm test` before
  finishing code changes.
- Keep zero old-platform references in src/dist.
