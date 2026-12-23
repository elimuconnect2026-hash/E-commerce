> A hosted project is already set up (`qrlbdhusqadqryvclpzs`), with the database, function and Mix by Yas in place. Do not run the database setup against it again: its migration history uses different version numbers from the local files. Still do the Authentication settings and the first administrator steps.

# Installation

You need Node.js 22, a Supabase account, and (for phone builds) a free Expo account.

## 1. Database
1. Create a project at supabase.com. Choose a region close to your customers.
2. In a terminal in this folder:
   ```
   npx supabase login
   npx supabase init          # once; keeps the existing migrations
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   npx supabase functions deploy delete-account
   ```
   This creates the tables, security rules, the `images` storage bucket and the starting data (Zanzibar, its regions and districts, TZS, categories).

## 2. Authentication settings (Supabase dashboard > Authentication)
- Email sign-in: on. Minimum password length: 8.
- **Reset Password email template: include `{{ .Token }}`.** The app asks for this code. Without it, password recovery does not work.
- Set up your own SMTP email sender before launch; the built-in one only delivers to members of your Supabase organisation, so customers cannot confirm their accounts until this is done.

## 3. Environment variables
Copy each `.env.example` to `.env` and fill in the Project URL and **anon (publishable)** key.
- `apps/mobile/.env`: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `apps/admin/.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

## 4. Run
```
cd apps/mobile && npm install && npx expo start     # press w for web; use a development build on phones
cd apps/admin  && npm install && npm run dev
```

## 5. First Super Administrator
Register your own account in the app, then run once in the Supabase SQL editor:
```sql
insert into user_roles (user_id, role)
select id, 'super_admin' from profiles where email = 'YOUR_EMAIL';
```
Sign in to the dashboard and continue with `ADMIN_GUIDE.md`.

## Database tests (optional, needs local PostgreSQL 16 on Linux, run as root)
```
sh supabase/tests/reset.sh && python3 supabase/tests/test_db.py
```
These use a disposable database named `havtest`. Never run them against your live project.
