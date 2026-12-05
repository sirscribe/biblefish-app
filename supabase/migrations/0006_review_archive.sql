-- Biblefish — archive failed citations and crisis events
--
-- Run in the Supabase SQL editor after 0005.
--
-- Review needs these rows (GUARDRAILS §6, and the matched phrase on a crisis
-- is how the patterns get tuned — ADR-020). They should not be deleted to tidy
-- the admin page. `archived_at` hides a row from the open queue after someone
-- has looked at it. Null means it still needs attention.
--
-- The failed_citations view gains id and archived_at at the end. Postgres only
-- allows CREATE OR REPLACE VIEW to append columns, so this order is load-bearing.

alter table citations
  add column if not exists archived_at timestamptz;

alter table crisis_events
  add column if not exists archived_at timestamptz;

create or replace view failed_citations as
select
  m.created_at,
  m.conversation_id,
  c.reader_name,
  ct.status,
  ct.raw,
  ct.reason,
  m.content,
  ct.id,
  ct.archived_at
from citations ct
join messages m on m.id = ct.message_id
join conversations c on c.id = m.conversation_id
where ct.status in ('misquoted', 'unresolvable')
order by m.created_at desc;
