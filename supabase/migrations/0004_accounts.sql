-- Biblefish — accounts
--
-- Run in the Supabase SQL editor after 0003.
--
-- ADR-026. The access code is no longer a login. It is the invitation: the
-- server checks it once, when someone creates an account, and then email and
-- password are the identity. Signup from the browser is not a path — turn off
-- "Allow new users to sign up" under Authentication → Providers → Email, so
-- the only way to create a user is the server, after the code check.
--
-- The first admin is whoever signs up with ADMIN_EMAIL. If that was missed:
--   update public.profiles set role = 'admin' where email = 'you@example.com';

-- ---------------------------------------------------------------- profiles

create table if not exists profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  email            text not null unique,
  display_name     text not null,
  role             text not null default 'reader' check (role in ('reader', 'reviewer', 'admin')),
  -- Bumped when the password changes, so a stolen cookie dies with it.
  session_version  integer not null default 1,
  disabled_at      timestamptz,
  created_at       timestamptz not null default now(),
  last_seen_at     timestamptz
);

-- ---------------------------------------------------------------- ownership
-- Nullable: rows captured before accounts have no one to point at.

alter table conversations add column if not exists user_id uuid references profiles (id) on delete set null;
alter table usage_events  add column if not exists user_id uuid references profiles (id) on delete set null;
alter table crisis_events add column if not exists user_id uuid references profiles (id) on delete set null;
alter table flags         add column if not exists user_id uuid references profiles (id) on delete set null;

create index if not exists conversations_user on conversations (user_id);
create index if not exists usage_events_user on usage_events (user_id, created_at desc);

-- ---------------------------------------------------------------- privileges

grant select, insert, update, delete on profiles to service_role;
revoke all on profiles from anon, authenticated;

alter table profiles enable row level security;
