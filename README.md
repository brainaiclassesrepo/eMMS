# EMMS – E Manav Mangal School

Live app: <https://e-mms.vercel.app>

A free, installable web app (PWA) for Class 6 teachers at Manav Mangal School.
It covers the NCERT book library, AI worksheets, exams, cheat sheets and visual explainers,
students, marks, attendance, report cards, WhatsApp messages to parents, and a weekly planner.

Everything runs on free tiers: Supabase (database, login, files), Google Gemini (AI),
GitHub (code) and Vercel Hobby (hosting).

## Run it on your computer

```bash
npm install
cp .env.example .env.local   # then fill in the keys
npm run dev                  # http://localhost:3000
```

## Go live (one time, about 20 minutes)

### 1. Supabase
1. Create a free project at <https://supabase.com>. Pick the Mumbai region.
2. Open **SQL Editor**, paste all of `supabase/setup-production.sql`, and press **Run**.
   This creates the tables, security rules, storage buckets, the school, Class 6 (6A, 6B) and the six subjects.
3. **Authentication → URL Configuration**: set Site URL to your Vercel address
   (for example `https://emms.vercel.app`) and add `https://emms.vercel.app/auth/callback` to Redirect URLs.
4. **Authentication → Email Templates**: paste `supabase/templates/magic_link.html` into **Magic Link**
   and `supabase/templates/confirmation.html` into **Confirm signup**, so teachers get a 6-digit code as well as a link.
5. Optional, Google sign-in: **Authentication → Providers → Google**, add a Google OAuth client ID and secret.
6. **Project Settings → API**: copy the Project URL, the `anon` key and the `service_role` key.

### 2. GitHub
Push this folder to a private GitHub repository.

### 3. Vercel
1. At <https://vercel.com/new>, import the GitHub repository. The defaults are correct.
2. Add these Environment Variables, then **Deploy**:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` key (secret) |
| `GEMINI_API_KEY` | free key from <https://aistudio.google.com/apikey> |
| `NEXT_PUBLIC_SITE_URL` | your Vercel address |
| `CRON_SECRET` | any long random string |

### 4. First login
The **first person to sign in becomes the admin** (class coordinator). Sign in with your own email,
then open **Settings → Teachers** to invite the other teachers. Only invited emails can join.
Next, open **Library** to add the NCERT books.

## Privacy
- Student names, marks and parent numbers never go to Gemini. AI only sees book content and teacher prompts.
- Keys live only in `.env.local` and Vercel settings. Never commit them.
- WhatsApp Cloud API tokens are stored in a table only the server can read.

## Useful scripts
- `scripts/build-setup-sql.sh` rebuilds `supabase/setup-production.sql` after a migration changes.
- `supabase/seed.sql` adds 15 dummy students with marks and attendance, for testing only.
