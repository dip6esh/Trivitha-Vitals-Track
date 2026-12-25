# Trivitha

Health records, made simpler. One Supabase backend, a Next.js web app and an Expo (iOS and Android) app.

```
apps/web        Next.js 16 web app (SaaS layout on desktop, tab bar on phones)
apps/mobile     Expo SDK 58 app (Expo Router)
packages/shared Zod schemas, types and helpers used by both apps
supabase/       migrations, rollbacks, and the login-with-username edge function
```

## Status

Done on web and mobile: registration and login, profiles, readings (any number per day, even offline), the Home dashboard, History (search, filters, day grouping), Trends, Reports (PDF, Excel, CSV), and family sharing.

Not yet: profile photo upload, reminders. Those screens say "Planned for Phase N".

Every reading is its own timestamped row. Temperature is stored in Celsius and converted for display.

## Family sharing

- Only an **owner** can invite, change roles, remove access or delete a profile. **Editors** can add and edit readings. **Viewers** can view readings, history and reports. Nobody but the owner can change profile details or share onward.
- Invite by email: one profile, or all of an owner's profiles (including ones made later). The invited person must **accept** before they see anything. Owners can cancel an invitation or remove access at any time, and a person can leave.
- Trivitha does **not send emails yet**. After inviting, ask the person to log in with that address; they see the invitation on opening the app. Inviting an address with no account gives the same answer as one with an account, so nobody can use it to find out who has an account.
- Accepting requires the account's email to be confirmed. Keep "Confirm email" turned on in Supabase before real users arrive; otherwise anyone could register with another person's address and accept their invitation.
- If someone has both profile-level and all-profiles access, the higher role applies.

## Fast opening, and what is kept on the device

The web app's screens are static and read from a copy of your data kept in the browser (IndexedDB), then refresh in the background. The phone app does the same with AsyncStorage. Opening is instant after the first visit on a device.

- Each screen shows "Updated 2:14 pm", "Updating…" or "Offline. Showing data from…", so old data is never mistaken for new.
- The copy belongs to one signed-in user, expires after 7 days, and is deleted on log out. Settings has "Clear saved data on this device".
- A reading saved while offline is kept in a visible "not saved yet" list and sent automatically. Each reading has its own id, so a retry can never create a duplicate.
- Editing or deleting needs a connection and says so. It is never silently queued.
- If a session ends by itself, unsent readings are kept for when you log in again. Logging out yourself asks first and then removes everything.
- Anyone with access to an unlocked device can see what is saved on it. Use a screen lock, and log out on shared computers.

## Deploying for speed (web)

1. Create the Supabase project in the region nearest your users (Mumbai, `ap-south-1`, for India).
2. Deploy `apps/web` on Vercel: set Root Directory to `apps/web` (Include source files outside of the Root Directory: on). `apps/web/vercel.json` already sets the region to Mumbai (`bom1`).
3. Add the two `NEXT_PUBLIC_SUPABASE_*` variables in the Vercel project settings.
4. In Supabase, Authentication, URL Configuration, add your Vercel address as the site URL.

Locally, `npm run web` is development mode and compiles on first visit. Use `npm run web:prod` to feel the real speed.

## One-time setup (project ref: `ybsaihklioaviacjdwhx`)

The two `.env` files are already filled in with this project's URL and publishable key (`apps/web/.env.local` and `apps/mobile/.env`). They are git-ignored. Only the publishable key belongs in them, never the secret or service role key.

1. Install: `npm install`
2. Set up the database (needs Node 20+). Run these from this folder:
   ```
   npx supabase init            # only if there is no supabase/config file yet
   npx supabase login
   npx supabase link --project-ref ybsaihklioaviacjdwhx
   npx supabase db push         # applies migrations 001 to 005
   npx supabase functions deploy login-with-username --no-verify-jwt
   ```
3. In the Supabase dashboard, Authentication, URL Configuration: add your site URL (for example `http://localhost:3000` while testing) and `trivitha://` as redirect URLs. While testing you can turn off "Confirm email" under Authentication, Sign In / Providers, Email. Turn it back on before real users arrive.
4. Check the project's region under Project Settings, General. For users in India, Mumbai (`ap-south-1`) is fastest.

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
