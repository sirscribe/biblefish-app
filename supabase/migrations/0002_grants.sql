-- Biblefish — table privileges
--
-- Run in the Supabase SQL editor after 0001.
--
-- Why this is needed: 0001 created the tables but granted nothing, and
-- PostgREST rejected every request with
--   42501 permission denied for table conversations
-- Row level security and table privileges are two separate gates in Postgres.
-- RLS decides which *rows* a role may see; GRANT decides whether it may touch
-- the table at all. We set the first and forgot the second.
--
-- The intent is unchanged from 0001: this data is reachable from the server and
-- nowhere else. So the privileges go to service_role only, and are explicitly
-- revoked from the browser-facing roles rather than merely left ungranted.

-- ---------------------------------------------------------------- service role

grant usage on schema public to service_role;

grant select, insert, update, delete on
  conversations,
  messages,
  citations,
  crisis_events,
  verse_opens,
  usage_events
to service_role;

grant select on
  transcripts,
  failed_citations,
  usage_daily
to service_role;

-- So the next table added here does not repeat this whole exercise.
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;

-- ---------------------------------------------------------------- browser roles
--
-- Belt and braces. RLS already denies these roles every row, but a view created
-- by postgres runs with the owner's privileges and can therefore read straight
-- past RLS on the tables beneath it. Revoking outright means there is no path
-- at all, rather than one that depends on a view's security setting.

revoke all on
  conversations,
  messages,
  citations,
  crisis_events,
  verse_opens,
  usage_events
from anon, authenticated;

revoke all on
  transcripts,
  failed_citations,
  usage_daily
from anon, authenticated;

alter default privileges in schema public
  revoke all on tables from anon, authenticated;
