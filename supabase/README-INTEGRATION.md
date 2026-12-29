# Supabase online integration — setup

This folder contains the SQL schema and two Edge Functions required for safe public submission and status lookup.

## 1. Create Supabase project
Create a project at https://supabase.com/dashboard. Keep the project URL and anon/publishable key available.

## 2. Apply database schema
Open SQL Editor and run the complete `supabase-schema.sql` file in the project root.

## 3. Create administrator account
In Authentication → Users, create an administrator account with a strong password.
Copy its Auth user UUID, then run this SQL (replace values):
```sql
insert into public.admin_users(auth_user_id,email,role)
values ('AUTH-USER-UUID','admin@uii.ac.id','admin');
```

## 4. Configure frontend
Edit `config.js`:
```js
window.APP_CONFIG = {
  SUPABASE_URL: "https://YOUR_PROJECT_REF.supabase.co",
  SUPABASE_ANON_KEY: "YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY",
  DEMO_ADMIN_EMAIL: "",
  DEMO_ADMIN_PASSWORD: ""
};
```
Only use the anon/publishable key in the browser. Never use `service_role` in frontend files or GitHub.

## 5. Deploy Edge Functions
Install Supabase CLI, log in, link the project, set secrets, and deploy:
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY LOOKUP_SALT=YOUR_RANDOM_LONG_SECRET
supabase functions deploy submit-loan --no-verify-jwt
supabase functions deploy lookup-status --no-verify-jwt
```
`SUPABASE_URL` is available automatically in hosted Supabase Edge Functions. If your CLI environment does not provide it, set it as a secret too.

## 6. Publish frontend
Push the app folder to GitHub and deploy using GitHub Pages, Vercel, or Netlify. `config.js` must contain the project URL and anon key before publishing.

## Security notes
- Public browsers cannot directly SELECT student records.
- Public submissions are routed through `submit-loan` and an atomic database function.
- Public status lookup requires NIM plus the last four digits of the registered phone number, returns only non-sensitive fields, and applies a basic persisted IP rate limit.
- Admin reads/updates are protected by RLS and the `admin_users` allowlist.
- Do not expose bank account numbers in public status results.
- Before production use, configure Supabase Auth email/password policies, backup/retention, CAPTCHA or WAF protections, and test RLS with anon and admin accounts.
