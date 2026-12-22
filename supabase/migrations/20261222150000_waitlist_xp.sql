-- Waitlist quests: XP for joining and for each friend who joins.
-- A trigger on public.waitlist pays the XP, so the waitlist-join function does not change.
-- This XP is the waitlist's own record. It is not the wallet's XP ledger.

-- One row of settings. Change the cap with, for example:
--   update public.waitlist_xp_settings set friend_cap = 10;
create table public.waitlist_xp_settings (
  id boolean primary key default true check (id),
  join_xp integer not null default 50 check (join_xp >= 0),
  friend_xp integer not null default 150 check (friend_xp >= 0),
  -- Most friends that pay one member in any `cap_days` days.
  friend_cap integer not null default 5 check (friend_cap >= 0),
  cap_days integer not null default 7 check (cap_days > 0)
);
insert into public.waitlist_xp_settings default values;

create table public.waitlist_xp (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.waitlist (id) on delete cascade,
  quest text not null check (quest in ('join', 'friend')),
  -- Kept without the friend's row, so XP already paid survives if the friend leaves.
  friend_id uuid,
  xp integer not null check (xp >= 0),
  created_at timestamptz not null default now(),
  check ((quest = 'friend') = (friend_id is not null)),
  check (friend_id <> member_id)
);
-- One payment per person joining, and one per friend.
create unique index waitlist_xp_join_once on public.waitlist_xp (member_id) where quest = 'join';
create unique index waitlist_xp_friend_once on public.waitlist_xp (friend_id) where quest = 'friend';
create index waitlist_xp_member on public.waitlist_xp (member_id, created_at);

-- Browsers never touch the tables. RLS is on with no policies, and the default grants go too.
alter table public.waitlist_xp_settings enable row level security;
alter table public.waitlist_xp enable row level security;
revoke all on public.waitlist_xp_settings, public.waitlist_xp from anon, authenticated;

create function public.award_waitlist_xp() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  cfg public.waitlist_xp_settings;
  inviter uuid;
  paid integer;
begin
  select * into cfg from public.waitlist_xp_settings;

  insert into public.waitlist_xp (member_id, quest, xp) values (new.id, 'join', cfg.join_xp);

  if new.referred_by is not null then
    -- The lock makes simultaneous sign-ups count against the cap one at a time.
    select w.id into inviter from public.waitlist w
      where w.referral_code = new.referred_by and w.id <> new.id
      for no key update;
    if inviter is not null then
      select count(*) into paid from public.waitlist_xp x
        where x.member_id = inviter and x.quest = 'friend'
          and x.created_at > now() - make_interval(days => cfg.cap_days);
      if paid < cfg.friend_cap then
        insert into public.waitlist_xp (member_id, quest, friend_id, xp)
          values (inviter, 'friend', new.id, cfg.friend_xp);
      end if;
    end if;
  end if;
  return null;
exception when others then
  -- XP must never stop someone from joining.
  raise warning 'waitlist XP not paid for %: %', new.id, sqlerrm;
  return null;
end;
$$;
revoke execute on function public.award_waitlist_xp() from public, anon, authenticated;

-- Insert only: adding a referral code to an old sign-up later earns nothing.
create trigger trg_award_waitlist_xp after insert on public.waitlist
  for each row execute function public.award_waitlist_xp();

-- People already on the list get their joining XP.
insert into public.waitlist_xp (member_id, quest, xp, created_at)
  select w.id, 'join', s.join_xp, w.created_at from public.waitlist w, public.waitlist_xp_settings s;

-- What the site shows a member. Anyone holding a referral code can read it, so it has totals only.
create function public.waitlist_quests(code text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'xp', coalesce(sum(x.xp), 0),
    'join_xp', s.join_xp,
    'friend_xp', s.friend_xp,
    'friends', count(*) filter (where x.quest = 'friend'),
    'friends_in_window', count(*) filter (
      where x.quest = 'friend' and x.created_at > now() - make_interval(days => s.cap_days)),
    'friend_cap', s.friend_cap,
    'cap_days', s.cap_days
  )
  from public.waitlist w
  cross join public.waitlist_xp_settings s
  left join public.waitlist_xp x on x.member_id = w.id
  where w.referral_code = upper(trim(code))
  group by w.id, s.join_xp, s.friend_xp, s.friend_cap, s.cap_days;
$$;
revoke execute on function public.waitlist_quests(text) from public;
grant execute on function public.waitlist_quests(text) to anon, authenticated, service_role;
