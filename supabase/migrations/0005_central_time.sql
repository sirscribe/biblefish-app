-- Biblefish — Central time for the daily spend rollup
--
-- Run in the Supabase SQL editor after 0004.
--
-- usage_daily truncated timestamptz with date_trunc, which follows the session
-- TimeZone. On Supabase that is UTC, so an evening conversation in Central time
-- landed on the next calendar day. The rest of the admin page formats stamps in
-- America/Chicago (CST in winter, CDT while daylight time is in effect); this
-- view uses the same clock.

create or replace view usage_daily as
select
  (created_at at time zone 'America/Chicago')::date as day,
  reader_name,
  count(*)                            as turns,
  sum(output_tokens)                  as output_tokens,
  sum(cache_read_tokens)              as cache_read_tokens,
  round(sum(cost_usd), 4)             as cost_usd
from usage_events
group by 1, 2
order by 1 desc, 6 desc;
