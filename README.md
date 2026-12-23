# Disciplo

Daily activity log, notes, expenses and private chat in one **Progressive Web App (PWA)** built with **Next.js** and powered by **Supabase (PostgreSQL + Auth + RLS)**.

## Project Structure

- `src/app` — Next.js App Router pages & API/auth routes
- `src/components` — UI, layout, and feature components
- `src/lib` — Supabase SSR & browser clients
- `src/shared` — Domain models, Zod validation schemas, typed errors, and Supabase repositories
- `src/design-tokens` — Light/Dark color palettes, spacing, radii, and typography tokens
- `tests` — Unit tests for domain logic and validation
- `supabase/migrations` — Sequential PostgreSQL migrations (`0001`–`0012`) with triggers, RPCs, and Row Level Security

## Database Migrations (Run in Order)

Apply these files in order via your Supabase **SQL Editor** (or `supabase db push`):

1. `supabase/migrations/0001_profiles_and_auth.sql`
2. `supabase/migrations/0002_habits_and_streaks.sql`
3. `supabase/migrations/0003_routines_and_tasks.sql`
4. `supabase/migrations/0004_focus_sessions.sql`
5. `supabase/migrations/0005_reminders.sql`
6. `supabase/migrations/0006_analytics_rpcs.sql`
7. `supabase/migrations/0007_social_usage_tracking.sql`
8. `supabase/migrations/0008_admin_roles_and_audit.sql`
9. `supabase/migrations/0009_expense_splitting.sql`
10. `supabase/migrations/0010_expense_friend_requests.sql`
11. `supabase/migrations/0011_private_chat.sql`
12. `supabase/migrations/0012_activities_and_notes.sql`

## Password Reset Setup (Supabase Dashboard)

1. **Authentication → URL Configuration**: set **Site URL** to your live URL and add
   `http://localhost:3000/**` and `https://<your-domain>/**` to **Redirect URLs**.
2. **Authentication → SMTP Settings**: add your own SMTP provider. Supabase's built-in
   mailer is for testing only and is heavily rate limited.
3. Optional, so links also work on a different device: in
   **Email Templates → Reset Password**, set the link to
   `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`

## Local Development

1. **Install dependencies** (single `node_modules` at root):
   ```bash
   npm install
   ```
2. **Environment variables** (in `.env.local`; never expose `SUPABASE_SECRET_KEY`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL`
3. **Run the app**:
   ```bash
   npm run dev
   ```
4. **Verify**:
   ```bash
   npm run typecheck
   npm test
   npm run lint
   npm run build
   ```

## Deployment (Vercel)

1. Push this repository to GitHub.
2. Import the repository in **Vercel** (Framework Preset: **Next.js**, Root Directory: `./`).
3. Add environment variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL` (your `https://...vercel.app` URL)
4. Deploy! Open the live URL in Chrome (Android) or Safari (iOS) and tap **Install** / **Add to Home Screen** to launch it fullscreen anytime.
