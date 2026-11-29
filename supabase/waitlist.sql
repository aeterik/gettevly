-- The gettevly.com waitlist. The website can add a name to the list but can never read it.
create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  email text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  country text not null default 'Nigeria' check (length(country) <= 60),
  created_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;

drop policy if exists "Anyone can join the waitlist" on public.waitlist;
create policy "Anyone can join the waitlist"
  on public.waitlist for insert
  to anon
  with check (true);

-- No select, update, or delete policy: only you, in the Supabase dashboard, can see the list.
revoke select, update, delete on public.waitlist from anon, authenticated;
grant insert on public.waitlist to anon;
