# ZSI Voice Studio

Premium voice studio by ZSI Growth: Text to Speech (Sonic 3.6), Speech to
Text (Ink), Voice Library, Guide and Developers pages. Login-first —
email/password or Continue with Google. No voice cloning.

- **Frontend:** React + Vite + Tailwind CSS (`src/`)
- **Backend:** one Vercel serverless function (`api/actions.js`) — Cartesia
  proxy, Supabase Auth, Google ID-token login, per-customer history.
  The Cartesia API key stays on the server; customers never see any key
  or config field, and anonymous visitors cannot spend the owner's quota.
- **Accounts + history:** Supabase (Auth + Postgres, own-row RLS).

## Deploy: GitHub → Vercel (free Hobby)

### 1. Create the GitHub repo and upload these files

1. GitHub → **New repository** → owner `zsigrowthofficial-HUB`,
   name **`zsi-voice-studio`**, Private or Public (either works).
2. Upload **all files in this package** to the repo root (keep the folder
   structure: `api/`, `src/`, `supabase/`, `index.html`, `package.json`,
   `vercel.json`, …). Do **not** upload `node_modules`, `dist`, or any
   `.env` file with real values — `.gitignore` already excludes them.

### 2. Import into Vercel

1. Vercel → **Add New → Project** → Import `zsi-voice-studio` from GitHub.
2. Plan: **Hobby (free)**.
3. Settings (Vercel reads `vercel.json`, so these are already set —
   just confirm them):
   - Framework Preset: **Vite**
   - Root Directory: `./`
   - Install Command: `npm install`
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Add the environment variables below **before** the first deploy
   (or add them after and redeploy).

### 3. Environment variables (Vercel → Project → Settings → Environment Variables)

Add each name for **Production** (and Preview if wanted). Names only are
listed in `.env.example`; values come from your own accounts:

| Name | Value |
| --- | --- |
| `CARTESIA_API_KEY` | Your Cartesia API key (secret — server only) |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase publishable/anon key (never `service_role`) |
| `GOOGLE_CLIENT_ID` | Google OAuth **Web** Client ID |
| `SESSION_SECRET` | Long random string, e.g. `openssl rand -hex 32` |
| `OWNER_EMAIL` | Owner Google email (unlocks owner manage options) |
| `SITE_URL` | Final public URL, e.g. `https://zsi-voice-studio.vercel.app` |

### 4. Point Supabase + Google at the live domain

After the first deploy you get the real domain (e.g.
`https://zsi-voice-studio.vercel.app`). Then:

1. **Supabase** → Authentication → URL Configuration:
   - Site URL: `https://zsi-voice-studio.vercel.app`
   - Redirect URLs: add `https://zsi-voice-studio.vercel.app/**`
   (This makes confirmation and password-reset email links land on the
   live site instead of localhost.)
2. **Google Cloud Console** → APIs & Services → Credentials → your Web
   Client ID → **Authorized JavaScript origins**: add
   `https://zsi-voice-studio.vercel.app`
   (This lets the in-page Google account picker open on the live site.)
3. If `SITE_URL` was set before you knew the domain, update it to the
   real domain and redeploy (Deployments → ⋯ → Redeploy).

### 5. Test checklist

- [ ] Site opens on the login screen (no black screen, no config fields)
- [ ] Sign up with name/email/password → confirmation email → link opens
      the live site → log in works
- [ ] Continue with Google → account picker opens in-page → studio opens
- [ ] Temp/disposable email is refused at sign-up and login
- [ ] Voice Library loads real account voices; Preview plays
- [ ] Speak: generate voice (Sonic 3.6), play + download WAV
- [ ] Listen: microphone + file transcription (Ink)
- [ ] History shows your own generations/transcripts only
- [ ] Owner Google account sees manage options in Settings; customers don't

## Notes

- **Shared quota:** every signed-in customer uses the owner's Cartesia
  key from the server environment. Watch usage in the Cartesia dashboard;
  rotate the key there and update `CARTESIA_API_KEY` in Vercel if needed.
- **STT file size:** Vercel caps request bodies at ~4.5 MB, so uploaded
  audio is limited to about 3 MB on the hosted site. Microphone recording
  is unaffected for normal clips.
- **Supabase tables:** the existing project already has
  `voice_generations` / `voice_transcripts`. For a fresh project run
  `supabase/schema.sql` once in the Supabase SQL Editor, and enable the
  Email + Google providers under Authentication → Providers.
- **Custom domain:** Vercel → Project → Settings → Domains. After adding
  one, repeat step 4 with the new domain and update `SITE_URL`.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in your values
npx vercel dev               # frontend + /api/actions together
```

Plain `npm run dev` runs only the frontend; login/voices need the API
function, so prefer `vercel dev`.
