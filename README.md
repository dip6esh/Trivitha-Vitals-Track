# Trivitha

Health records, made simpler. One Supabase backend, a Next.js web app and an Expo (iOS and Android) app.

```
apps/web        Next.js 16 web app (SaaS layout on desktop, tab bar on phones)
apps/mobile     Expo SDK 58 app (Expo Router)
packages/shared Zod schemas, types and helpers used by both apps
supabase/       migrations, rollbacks, and the login-with-username edge function
```

## Status

Done on web and mobile: registration and login, profiles, readings (any number per day), the Home dashboard, History (search, filters, day grouping), Trends (each reading, daily, weekly, monthly, with a comparison to the previous period), and Reports.

Reports export a PDF (summary, trend charts and every reading), an Excel file and a CSV. Missing values show as NA, units are in the column headings, and every reading is its own row. On web the PDF opens the print dialog (choose Save as PDF; paper size A4); on phones the file is made on the device and opened in the share sheet. All three exports use one shared report builder, so they match.

Not yet: profile photo upload, family sharing screens, reminders. Those screens say "Planned for Phase N".

Every reading is its own timestamped row. Temperature is stored in Celsius and converted for display.

This release adds migration 004 (a faster access rule for readings, with the same visibility). Run `npx supabase db push`, then `npm install` and restart.

**Speed:** `npm run web` is development mode and compiles each page the first time you open it, so clicks feel slow. Use `npm run web:prod` to see real speed. Pages also wait on your Supabase project, so create it in the region nearest you (Mumbai, `ap-south-1`, if you are in India).

## One-time setup

1. Create a project at supabase.com.
2. Install dependencies: `npm install`
3. Link and push the database (needs Node 20+):
   ```
   npx supabase init
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase db push
   npx supabase functions deploy login-with-username --no-verify-jwt
   ```
4. In the Supabase dashboard, Authentication, URL Configuration: add your site URL and `trivitha://` as redirect URLs. Leave "Confirm email" on for production.
5. Copy `apps/web/.env.example` to `apps/web/.env.local` and `apps/mobile/.env.example` to `apps/mobile/.env`, and fill in the project URL and publishable key. Never put the service role key in either app.

## Login notes

Logging in with an **email** goes straight to Supabase. Logging in with a **username** uses the `login-with-username` function, which must be deployed with `--no-verify-jwt`: the new publishable keys are not JWTs, so Supabase's default gateway check would reject every call. The function validates the password itself.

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
