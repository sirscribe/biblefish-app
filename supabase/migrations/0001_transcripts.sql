-- Biblefish — transcript capture
--
-- Run this once in the Supabase SQL editor (Dashboard → SQL Editor → New query).
-- DDL cannot go through the REST API, so it does not run from the app.
--
-- What this is for: GUARDRAILS §6 requires reading real transcripts weekly
-- during the alpha, and §7 requires building the eval suite from real
-- conversations rather than invented ones. Neither is possible without this.
--
-- Privacy posture (GUARDRAILS §9): this holds people's spiritual reflection,
-- among the most sensitive things a person writes. RLS is on for every table
-- with no policies at all, so the anon key can read nothing. Only the service
-- role — server-side, never in a browser bundle — can touch these rows.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- conversations

create table if not exists conversations (
  id           uuid primary key default gen_random_uuid(),
  -- The name typed at the gate. Not authentication and not an account; it only
  -- tells one conversation from another during review. See ADR-021.
  reader_name  text not null,
  started_at   timestamptz not null default now(),
  last_at      timestamptz not null default now()
);

create index if not exists conversations_last_at on conversations (last_at desc);

-- ---------------------------------------------------------------- messages

create table if not exists messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations (id) on delete cascade,
  turn            integer not null,
  role            text not null check (role in ('reader', 'guide', 'crisis')),
  content         text not null,
  -- False when a citation in this turn failed verification. The reader saw the
  -- stripped version; `content` is what they saw.
  verified        boolean,
  created_at      timestamptz not null default now()
);

create index if not exists messages_conversation on messages (conversation_id, turn);
create index if not exists messages_unverified on messages (created_at desc) where verified is false;

-- ---------------------------------------------------------------- citations
-- Stored per citation rather than as a blob, so "show me every misquote this
-- month" is a query rather than an afternoon.

create table if not exists citations (
  id         uuid primary key default gen_random_uuid(),
  message_id uuid not null references messages (id) on delete cascade,
  status     text not null,
  reference  text,
  raw        text not null,
  reason     text
);

create index if not exists citations_status on citations (status) where status in ('misquoted', 'unresolvable');

-- ---------------------------------------------------------------- crisis events
-- Separate from messages so they can be reviewed without reading everything
-- else, and so they survive if a conversation is ever deleted.

create table if not exists crisis_events (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations (id) on delete set null,
  reader_name     text,
  category        text not null,
  -- The phrase that matched. Needed to tune the patterns; see ADR-020.
  matched         text not null,
  created_at      timestamptz not null default now()
);

create index if not exists crisis_events_recent on crisis_events (created_at desc);

-- ---------------------------------------------------------------- verse opens
-- The north-star metric (GUARDRAILS §1). If this falls while session length
-- rises, the product is failing at its purpose however good engagement looks.

create table if not exists verse_opens (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations (id) on delete cascade,
  reference       text not null,
  -- 'inline'   — shown automatically because the reader named the passage
  -- 'chip'     — the reader expanded a citation themselves
  -- 'deeplink' — the reader left for their own Bible app
  source          text not null check (source in ('inline', 'chip', 'deeplink')),
  created_at      timestamptz not null default now()
);

create index if not exists verse_opens_recent on verse_opens (created_at desc);

-- ---------------------------------------------------------------- usage

create table if not exists usage_events (
  id                    uuid primary key default gen_random_uuid(),
  conversation_id       uuid references conversations (id) on delete set null,
  reader_name           text,
  input_tokens          integer not null default 0,
  output_tokens         integer not null default 0,
  cache_read_tokens     integer not null default 0,
  cache_creation_tokens integer not null default 0,
  cost_usd              numeric(10, 6) not null default 0,
  created_at            timestamptz not null default now()
);

create index if not exists usage_events_day on usage_events (created_at desc);

-- ---------------------------------------------------------------- views
-- Convenience for weekly review; none of these are required by the app.

create or replace view usage_daily as
select
  date_trunc('day', created_at)::date as day,
  reader_name,
  count(*)                            as turns,
  sum(output_tokens)                  as output_tokens,
  sum(cache_read_tokens)              as cache_read_tokens,
  round(sum(cost_usd), 4)             as cost_usd
from usage_events
group by 1, 2
order by 1 desc, 6 desc;

-- Everything that failed verification, newest first. Should stay empty.
create or replace view failed_citations as
select
  m.created_at,
  m.conversation_id,
  c.reader_name,
  ct.status,
  ct.raw,
  ct.reason,
  m.content
from citations ct
join messages m on m.id = ct.message_id
join conversations c on c.id = m.conversation_id
where ct.status in ('misquoted', 'unresolvable')
order by m.created_at desc;

-- A whole conversation, readable top to bottom.
create or replace view transcripts as
select
  c.id as conversation_id,
  c.reader_name,
  c.started_at,
  m.turn,
  m.role,
  m.content,
  m.verified
from conversations c
join messages m on m.conversation_id = c.id
order by c.started_at desc, m.turn asc;

-- ---------------------------------------------------------------- RLS
-- On, with no policies, for every table. The anon key can therefore read and
-- write nothing at all. The service role bypasses RLS and is the only way in,
-- which is exactly the intent: this data is reachable from the server and
-- nowhere else.

alter table conversations enable row level security;
alter table messages      enable row level security;
alter table citations     enable row level security;
alter table crisis_events enable row level security;
alter table verse_opens   enable row level security;
alter table usage_events  enable row level security;
