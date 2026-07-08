# ContractGuard

AI-powered contract auditor — full stack, ready to run locally.

## Structure

```
ContractGuard/
├── package.json                      # root: installs + runs both servers together
├── backend/
│   ├── server.js                     # Express app: CORS, JSON parsing, logging, error handler
│   ├── package.json
│   ├── .env.example                  # copy to .env and fill in real keys
│   ├── routes/contractRoutes.js      # POST /api/contracts/analyze + GET/PATCH helpers
│   └── lib/
│       ├── supabaseClient.js         # service-role Supabase client (backend only)
│       ├── groqClient.js             # Groq Vision (OCR) + Groq JSON-mode risk analysis
│       └── resendClient.js           # "Audit Ready" transactional email
└── frontend/
    ├── package.json
    ├── .env.example                  # copy to .env and fill in real keys
    ├── index.html / vite.config.js / tailwind.config.js / postcss.config.js
    └── src/
        ├── main.jsx, App.jsx, index.css
        ├── lib/supabaseClient.js     # anon-key Supabase client (browser)
        ├── pages/
        │   ├── LandingPage.jsx       # hero, how-it-works, CTA -> opens AuthModal
        │   └── Dashboard.jsx         # fetches contracts/risks, renders uploader + analytics + list
        └── components/
            ├── AuthModal.jsx         # Supabase email/password sign in & sign up
            ├── ContractUploader.jsx  # drag-and-drop -> scanning -> result, Framer Motion
            └── AnalyticsDashboard.jsx # Recharts Pie + Bar + KPI cards, staggered entrance
```

## What you need before running it

Three free accounts, ~10 minutes total:

1. **Supabase** — supabase.com → New Project → Settings → API → copy the **Project URL**, the **anon public key**, and the **service_role key**.
2. **Groq** — console.groq.com → API Keys → create one.
3. **Resend** — resend.com → API Keys → create one. (Their default test sender works for local dev, no domain setup needed.)

## 1. Create the database tables

In your Supabase project → SQL Editor → run:

```sql
create table profiles (
  id uuid primary key references auth.users(id),
  email text not null,
  created_at timestamptz default now()
);

create table contracts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  contract_name text not null,
  status text not null default 'Reviewing',
  risk_score int not null default 0,
  risk_level text not null default 'Low',
  summary text,
  full_text text,
  created_at timestamptz default now()
);

create table flagged_risks (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid references contracts(id) on delete cascade,
  category text not null,
  clause_text text,
  explanation text,
  severity text not null default 'Medium'
);

alter table profiles enable row level security;
alter table contracts enable row level security;
alter table flagged_risks enable row level security;

create policy "Users manage their own profile" on profiles
  for all using (auth.uid() = id);
create policy "Users manage their own contracts" on contracts
  for all using (auth.uid() = user_id);
create policy "Users manage their own flagged risks" on flagged_risks
  for all using (auth.uid() = (select user_id from contracts where contracts.id = contract_id));

-- Auto-create a profile row the instant someone signs up, so auth and
-- data never drift out of sync.
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

**Already had this app running before?** Instead of the whole block above, you only need to add the new column used by the chat/letter/compare features:

```sql
alter table contracts add column if not exists full_text text;
```

(Also in `backend/migrations/002_add_full_text.sql` if you'd rather run it from a file.)

In Supabase → Authentication → Providers, make sure **Email** is enabled (it is by default). For local testing, also turn off "Confirm email" under Authentication → Settings if you want to skip inbox verification.

## 2. Fill in your API keys

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Edit `backend/.env`:
```
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
GROQ_API_KEY=...
RESEND_API_KEY=...
```

Edit `frontend/.env`:
```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
VITE_API_BASE_URL=http://localhost:4000
```

## 3. Install and run

From the **root** `ContractGuard/` folder:

```bash
npm install
npm run install:all
npm run dev
```

This starts the backend on `http://localhost:4000` and the frontend on `http://localhost:5173` at the same time, with labeled, color-coded logs.

Open **http://localhost:5173** → Get Started → sign up → upload a photo/screenshot of any contract-like document → watch the audit run end-to-end (Groq transcribes it, scores the risk, saves it to Supabase, and Resend emails you the report).

## Running the two servers separately (optional)

```bash
# terminal 1
cd backend && npm install && npm run dev

# terminal 2
cd frontend && npm install && npm run dev
```

## Features

- **Contract audit** — upload a photo of any contract, get a risk score, plain-English summary, and flagged clauses.
- **Analytics dashboard** — risk category breakdown and risk trend over time.
- **Contract Q&A Chat** — ask follow-up questions about a specific contract ("Can I cancel early?"); answers are grounded in the actual contract text, not guessed.
- **Negotiation Letter Generator** — one click drafts a ready-to-send email challenging the flagged clauses.
- **Contract Comparison** — pick any two audited contracts and get a side-by-side view plus an AI-written verdict on which is safer.
- **Email notifications** — an audit-ready email fires automatically via Resend after every analysis.

## Troubleshooting

- **"Missing SUPABASE_URL..." warning in backend logs** → you haven't filled in `backend/.env` yet.
- **Sign-up succeeds but nothing happens** → check if "Confirm email" is on in Supabase Auth settings; if so, check your inbox (or turn it off for local dev).
- **Upload spins forever / fails** → check the backend terminal for the actual error (usually a bad `GROQ_API_KEY` or Supabase RLS blocking the insert — the service role key bypasses RLS, so double check you copied the *service_role* key, not the anon key, into `backend/.env`).
- **CORS error in the browser console** → confirm `CORS_ALLOWED_ORIGINS` in `backend/.env` includes `http://localhost:5173` (it does by default).

