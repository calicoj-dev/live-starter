-- Step 7: the database tells when something changes.
-- Paste all of this text in Supabase → SQL Editor → Run. Run it only once.

-- Sends one notice on each channel it is given:
--   “room”: the audience's phones hear it. “screen”: the big screen and the control hear it.
-- The notice is empty on purpose. It only says something changed; the data is read afterwards, with its permissions.
create function public.notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  channel text;
begin
  foreach channel in array tg_argv loop
    perform realtime.send(payload => '{}'::jsonb, event => 'change', topic => channel, private => false);
  end loop;
  return null;
end;
$$;

-- Each vote tells only the screen. If it told the whole room, 100 votes in a room with 100 phones
-- would be 10,000 notices, and Supabase's free plan has a limit.
create trigger on_vote after insert or update or delete on public.votes
  for each statement execute function public.notify('screen');

-- Opening, closing or deleting a poll does matter to everybody.
create trigger on_poll_change after insert or update or delete on public.polls
  for each statement execute function public.notify('room', 'screen');
