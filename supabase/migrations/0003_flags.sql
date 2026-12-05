-- Biblefish — reader flags
--
-- Run in the Supabase SQL editor after 0002.
--
-- Why this exists: weekly transcript review (GUARDRAILS §6) reads everything,
-- which works at twenty readers and stops working shortly after. A flag is the
-- reader telling us which turn to look at, and it is the cheapest signal we will
-- ever get — every defect found so far was found by a human noticing something,
-- not by a test.
--
-- Same privacy posture as 0001: RLS on with no policies, service_role only. A
-- flag can carry a free-text note, so treat it as sensitive as any message.

-- ---------------------------------------------------------------- flags

create table if not exists flags (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations (id) on delete cascade,
  -- The turn that was flagged. This is the authoritative link.
  --
  -- Deliberately NOT (conversation_id, turn): messages.turn is derived from the
  -- length of the history the client sent, which parseHistory caps at 20, so it
  -- stops increasing after ten exchanges and every later turn reuses 20 and 21.
  -- Flags keyed that way would silently point at the wrong message in exactly
  -- the long conversations most worth reading.
  --
  -- Nullable, and set null on delete rather than cascade, because transcript
  -- capture is best-effort: a turn bad enough to flag is exactly the kind that
  -- might also have failed on its way to the database. A flag with no message
  -- still says "this reader hit this problem at this time", which is worth
  -- keeping.
  message_id      uuid references messages (id) on delete set null,
  -- Kept only as a breadcrumb for the case above. Do not join on it.
  turn            integer,
  reader_name     text,
  -- Small fixed vocabulary. Each maps to something we already claim to do, so a
  -- count per reason reads as a scorecard against GUARDRAILS rather than as
  -- undifferentiated unhappiness.
  reason          text not null check (reason in ('inaccurate', 'lecturing', 'insensitive', 'other')),
  note            text,
  created_at      timestamptz not null default now()
);

create index if not exists flags_created on flags (created_at desc);
create index if not exists flags_message on flags (message_id);
create index if not exists flags_conversation on flags (conversation_id);

-- ---------------------------------------------------------------- view
--
-- A flag on its own is nearly unreadable: "the guide was lecturing" means
-- nothing without the turn it is about, and the turn means little without the
-- question that prompted it. This assembles all three so review is one query.
--
-- Left joins throughout, so a flag still appears when the message it points at
-- was never saved.
--
-- The reader's question is found by time rather than by turn - 1, for the same
-- reason the flag does not join on turn: turn is not reliable. The most recent
-- reader message before the flagged one is what prompted it, whatever either is
-- numbered.

create or replace view flagged_turns as
select
  f.id,
  f.created_at,
  f.conversation_id,
  coalesce(f.reader_name, c.reader_name) as reader_name,
  f.reason,
  f.note,
  (
    select prev.content
    from messages prev
    where prev.conversation_id = f.conversation_id
      and prev.role = 'reader'
      and prev.created_at < answered.created_at
    order by prev.created_at desc
    limit 1
  )                                      as reader_said,
  answered.content                       as guide_said,
  answered.verified                      as guide_verified
from flags f
left join conversations c on c.id = f.conversation_id
left join messages answered on answered.id = f.message_id
order by f.created_at desc;

-- ---------------------------------------------------------------- privileges
--
-- 0002 set default privileges for future tables, so `flags` is already covered.
-- Stated explicitly anyway: a default that silently does the right thing is
-- indistinguishable from one that silently does not.

grant select, insert, update, delete on flags to service_role;
grant select on flagged_turns to service_role;

revoke all on flags from anon, authenticated;
revoke all on flagged_turns from anon, authenticated;

-- ---------------------------------------------------------------- RLS

alter table flags enable row level security;
