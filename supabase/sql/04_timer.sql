-- Step 9: voting with a timer.
-- Paste all of this text in Supabase → SQL Editor → Run. Run it only once.

alter table public.polls add column closes_at timestamptz;

-- Opening without a timer clears the time from last time.
create or replace function public.open_poll(p_poll uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'PERMISSION'; end if;
  update public.polls set status = 'closed' where status = 'open' and id <> p_poll;
  update public.polls set status = 'open', opened_at = now(), closes_at = null where id = p_poll;
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;

create function public.open_with_timer(p_poll uuid, p_seconds int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_seconds is null or p_seconds not between 10 and 600 then raise exception 'TIME'; end if;
  perform public.open_poll(p_poll);
  update public.polls set closes_at = now() + p_seconds * interval '1 second' where id = p_poll;
end;
$$;
grant execute on function public.open_with_timer(uuid, int) to authenticated;

-- The database watches the time. A late vote does not get in, whatever the phone's clock says.
create or replace function public.cast_vote(p_option uuid, p_device uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e public.polls;
begin
  select en.* into e from public.polls en join public.options o on o.poll = en.id where o.id = p_option for share of en;
  if e.id is null or e.status <> 'open' or clock_timestamp() >= e.closes_at then raise exception 'CLOSED'; end if;
  if (select count(*) from public.votes v where v.poll = e.id) >= 1000 then raise exception 'FULL'; end if;
  insert into public.votes (poll, option, device) values (e.id, p_option, p_device)
  on conflict (poll, device) do update set option = excluded.option;
end;
$$;
