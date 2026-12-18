# Trivitha

Health records, made simpler. One Supabase backend, a Next.js web app and an Expo (iOS and Android) app.

```
apps/web        Next.js 16 web app (SaaS layout on desktop, tab bar on phones)
apps/mobile     Expo SDK 58 app (Expo Router)
packages/shared Zod schemas, types and helpers used by both apps
supabase/       migrations, rollbacks, and the login-with-username edge function
```

## Phase 1 status

Done: registration, login with email or username, profiles (add, edit, archive, restore, delete), and the database access model.
Not yet: profile photo upload (the column and private storage bucket exist), readings, dashboard, history, analytics, exports, sharing screens, reminders. Those screens show a "Planned for Phase N" page.

## One-time setup

1. Create a project at supabase.com.
2. Install dependencies: `npm install`
3. Link and push the database (needs Node 20+):
   ```
   npx supabase init
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase db push
   npx supabase functions deploy login-with-username
   ```
4. In the Supabase dashboard, Authentication, URL Configuration: add your site URL and `trivitha://` as redirect URLs. Leave "Confirm email" on for production.
5. Copy `apps/web/.env.example` to `apps/web/.env.local` and `apps/mobile/.env.example` to `apps/mobile/.env`, and fill in the project URL and publishable key. Never put the service role key in either app.

## Run

If the web app shows a "Connect Trivitha to Supabase" page, `apps/web/.env.local` is missing or empty. Create it (step 5), then restart `npm run web`: environment files are only read at startup.

```
npm run web       # http://localhost:3000
npm run mobile    # scan the QR code with Expo Go, or press a / i for emulators
```

Before the first mobile release, change `com.example.trivitha` in `apps/mobile/app.json` to your own bundle ID.

## Database rules

Row-level security is on for every table. An owner can read, change and delete their own profiles. People listed in `profile_access` can read a profile; only the owner can manage access. `supabase/rollbacks/` holds a matching `.down.sql` for every migration. Run a rollback with `psql` or the SQL editor, newest first.

## Known limits

- Username login runs through an edge function that gives the same error for a wrong username and a wrong password. Add rate limiting (Supabase Auth rate limits, or a Cloudflare rule) before launch.
- The mobile app stores its session in AsyncStorage. Move to an encrypted store before launch.
- The mobile date of birth field takes text (YYYY-MM-DD); a date picker comes with Phase 2.
