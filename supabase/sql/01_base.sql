-- Step 5: accounts, owner, polls and votes.
-- Paste all of this text in Supabase → SQL Editor → Run.
-- Run it only once. If it says "already exists", it is already created: carry on.

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '',
  is_owner    boolean not null default false,
  created_at  timestamptz not null default now()
);

-- There can be only one owner.
create unique index only_one_owner on public.profiles (is_owner) where is_owner;

-- Permissions: signed-in people can read, and change only the name.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;

-- Rules: each person sees and changes only their own profile.
alter table public.profiles enable row level security;
create policy "read my profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "edit my profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Every new account gets its profile. The first account is the owner's.
create function public.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, is_owner)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    not exists (select 1 from public.profiles where is_owner)
  );
  return new;
end;
$$;

create trigger on_account_created after insert on auth.users
  for each row execute function public.create_profile();

-- Profiles for the accounts that already existed: the oldest one is the owner's.
insert into public.profiles (id, name, is_owner)
select id,
       coalesce(nullif(raw_user_meta_data ->> 'name', ''), split_part(coalesce(email, ''), '@', 1)),
       row_number() over (order by created_at, id) = 1
from auth.users;

-- Is the person asking the owner? The rules of the other tables use it.
create function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and is_owner);
$$;

-- Does the app have an owner yet? The home page asks, to know if it shows the button to create the first account.
create function public.has_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where is_owner);
$$;

-- Polls. Only the owner sees a “draft”.
create table public.polls (
  id          uuid primary key default gen_random_uuid(),
  question    text not null check (length(trim(question)) between 3 and 140),
  status      text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  opened_at   timestamptz,
  created_at  timestamptz not null default now()
);
-- Only one can be open at a time.
create unique index only_one_open on public.polls (status) where status = 'open';

create table public.options (
  id        uuid primary key default gen_random_uuid(),
  poll      uuid not null references public.polls (id) on delete cascade,
  text      text not null check (length(trim(text)) between 1 and 60),
  position  int not null,
  unique (poll, id)
);

-- Votes. The most important rule: each phone has only one vote per poll.
create table public.votes (
  poll        uuid not null,
  option      uuid not null,
  device      uuid not null,
  created_at  timestamptz not null default now(),
  primary key (poll, device),
  foreign key (poll, option) references public.options (poll, id) on delete cascade
);
create index votes_by_option on public.votes (poll, option);

-- Permissions: everybody sees the polls that were already opened. The app shows the votes to nobody, not even the owner.
revoke all on public.polls, public.options, public.votes from anon, authenticated;
grant select on public.polls, public.options to anon, authenticated;
grant delete on public.polls to authenticated;
alter table public.polls enable row level security;
alter table public.options enable row level security;
alter table public.votes enable row level security;
create policy "see polls" on public.polls for select to anon, authenticated using (status <> 'draft' or (select public.is_owner()));
create policy "delete polls" on public.polls for delete to authenticated using ((select public.is_owner()));
create policy "see options" on public.options for select to anon, authenticated
  using (exists (select 1 from public.polls e where e.id = poll));

-- What the owner does.
create function public.create_poll(p_question text, p_options text[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid;
  clean text[] := array(select trim(o) from unnest(p_options) with ordinality as x (o, n) where trim(o) <> '' order by n);
begin
  if not public.is_owner() then raise exception 'PERMISSION'; end if;
  if cardinality(clean) not between 2 and 6 or (select count(distinct lower(o)) from unnest(clean) o) <> cardinality(clean) then
    raise exception 'OPTIONS';
  end if;
  insert into public.polls (question) values (trim(p_question)) returning id into new_id;
  insert into public.options (poll, text, position)
  select new_id, o, n from unnest(clean) with ordinality as x (o, n);
  return new_id;
end;
$$;

create function public.open_poll(p_poll uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'PERMISSION'; end if;
  update public.polls set status = 'closed' where status = 'open' and id <> p_poll;
  update public.polls set status = 'open', opened_at = now() where id = p_poll;
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;

create function public.close_poll(p_poll uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'PERMISSION'; end if;
  update public.polls set status = 'closed' where id = p_poll and status = 'open';
end;
$$;

create function public.delete_votes(p_poll uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'PERMISSION'; end if;
  delete from public.votes where poll = p_poll;
end;
$$;

-- What the audience does, without an account. They are small doors: they only allow this.

-- Vote, or change the vote while the poll is open.
create function public.cast_vote(p_option uuid, p_device uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e public.polls;
begin
  -- “for share”: if the owner closes at this very moment, one of the two waits for the other.
  select en.* into e from public.polls en join public.options o on o.poll = en.id where o.id = p_option for share of en;
  if e.id is null or e.status <> 'open' then raise exception 'CLOSED'; end if;
  if (select count(*) from public.votes v where v.poll = e.id) >= 1000 then raise exception 'FULL'; end if;
  insert into public.votes (poll, option, device) values (e.id, p_option, p_device)
  on conflict (poll, device) do update set option = excluded.option;
end;
$$;

-- What this phone voted.
create function public.my_vote(p_poll uuid, p_device uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select option from public.votes where poll = p_poll and device = p_device;
$$;

-- How many votes each answer has. It says how many, never who.
create function public.count_votes(p_poll uuid) returns table (option uuid, votes bigint)
language sql stable security definer set search_path = '' as $$
  select v.option, count(*) from public.votes v join public.polls e on e.id = v.poll
  where v.poll = p_poll and (e.status <> 'draft' or public.is_owner())
  group by v.option;
$$;

grant execute on function public.is_owner(), public.has_owner(), public.cast_vote(uuid, uuid), public.my_vote(uuid, uuid),
  public.count_votes(uuid) to anon, authenticated;
grant execute on function public.create_poll(text, text[]), public.open_poll(uuid), public.close_poll(uuid),
  public.delete_votes(uuid) to authenticated;
