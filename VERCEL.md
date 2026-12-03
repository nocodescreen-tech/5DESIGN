# 5DESIGN — Vercel Studio V2

Import this repository in Vercel (Other framework). Select main. The committed vercel.json configures the Node.js serverless entry and protected routes; build command creates only a public 404 page. All studio assets and API routes require HTTP Basic auth (username studio). The health endpoint checks the actual private catalog in Supabase.

Set server-only environment variables in Vercel Project Settings / Environment Variables (Production):
- STUDIO_PASSWORD — new strong password, at least 12 characters.
- SUPABASE_SECRET_KEY — secret key from project ksumlksawyenzmnydxbs. Never prefix with NEXT_PUBLIC_ or VITE_.

The existing Supabase tables are retained. No migration or seed overwrite needed. Test with npm ci && npm test. Verify /health returns ok=true, provider=supabase, then sign in and save/reopen a test project. The previous ohmyho.st deployment remains independent and unchanged.
