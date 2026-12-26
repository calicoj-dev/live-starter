-- Step 8: questions from the audience.
-- Paste all of this text in Supabase → SQL Editor → Run. Run it only once.

create table public.questions (
  id          uuid primary key default gen_random_uuid(),
  text        text not null check (length(trim(text)) between 3 and 200),
  -- Every question starts as “to_review”. Nobody else sees it until the owner publishes it.
  status      text not null default 'to_review' check (status in ('to_review', 'visible', 'answered', 'hidden')),
  device      uuid not null,
  created_at  timestamptz not null default now()
);

create table public.supports (
  question  uuid not null references public.questions (id) on delete cascade,
  device    uuid not null,
  primary key (question, device)
);

-- Permissions: the owner changes the status and nothing else. They can't edit what someone wrote or see which phone sent it.
revoke all on public.questions, public.supports from anon, authenticated;
grant select (id, text, status, created_at), update (status) on public.questions to authenticated;
alter table public.questions enable row level security;
alter table public.supports enable row level security;
create policy "see questions" on public.questions for select to authenticated using ((select public.is_owner()));
create policy "review questions" on public.questions for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

-- The audience asks: 5 per phone at most, and 300 not reviewed in total.
create function public.send_question(p_text text, p_device uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.questions where device = p_device) >= 5 then raise exception 'TOO_MANY'; end if;
  if (select count(*) from public.questions where status = 'to_review') >= 300 then raise exception 'FULL'; end if;
  insert into public.questions (text, device) values (trim(p_text), p_device);
end;
$$;

-- “I want to know too.” One support per phone. Tapping again removes it.
create function public.support_question(p_question uuid, p_device uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.questions where id = p_question and status = 'visible') then raise exception 'NOT_FOUND'; end if;
  delete from public.supports where question = p_question and device = p_device;
  if not found then
    insert into public.supports (question, device) values (p_question, p_device) on conflict do nothing;
  end if;
end;
$$;

-- The list, most supported first. The audience sees the published ones and their own not yet reviewed. The owner sees all.
create function public.see_questions(p_device uuid)
returns table (id uuid, text text, status text, supports bigint, mine boolean, supported boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.text, p.status, count(a.device), coalesce(p.device = p_device, false), coalesce(bool_or(a.device = p_device), false)
  from public.questions p left join public.supports a on a.question = p.id
  where p.status in ('visible', 'answered') or (p.status = 'to_review' and p.device = p_device) or public.is_owner()
  group by p.id
  order by count(a.device) desc, p.created_at;
$$;

grant execute on function public.send_question(text, uuid), public.support_question(uuid, uuid), public.see_questions(uuid) to anon, authenticated;

-- The notices. A new question matters only to the owner; a published one, to the whole room.
create trigger on_question after insert on public.questions
  for each statement execute function public.notify('screen');
create trigger on_review after update on public.questions
  for each statement execute function public.notify('room', 'screen');
create trigger on_support after insert or delete on public.supports
  for each statement execute function public.notify('screen');
