-- Vote it Up database schema, REV CL1 (Supabase, Postgres 15 or later)
-- Run once in the Supabase SQL editor on a new project.

create extension if not exists pgcrypto with schema extensions;

-- ===== Helper: invite code (A-Z and 2-9 without I, O, 0, 1) =====
create or replace function public.gen_invite_code() returns text
language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + (get_byte(gen_random_bytes(1), 0) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.groups where invite_code = code);
  end loop;
  return code;
end $$;

-- ===== Tables =====
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_url   text,
  created_at   timestamptz not null default now()
);

create table public.user_settings (
  user_id            uuid primary key references public.profiles(id) on delete cascade,
  country            char(2) not null default 'ZA',
  streaming_services int[]  not null default '{}',
  notify_prefs       jsonb  not null default '{}'::jsonb,
  push_subscriptions jsonb  not null default '[]'::jsonb
);

create table public.groups (
  id                uuid primary key default gen_random_uuid(),
  name              text not null check (char_length(name) between 1 and 60),
  picture_url       text,
  invite_code       text not null unique default public.gen_invite_code()
                    check (invite_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  invite_token      uuid not null unique default gen_random_uuid(),
  invite_expires_at timestamptz,
  created_by        uuid references public.profiles(id) on delete set null,
  created_at        timestamptz not null default now()
);

create table public.memberships (
  group_id  uuid not null references public.groups(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  role      text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);

create table public.titles (
  id                   bigint generated always as identity primary key,
  tmdb_id              int,
  media_type           text not null check (media_type in ('movie', 'tv')),
  title                text not null,
  year                 int,
  poster_path          text,
  synopsis             text,
  genres               text[] not null default '{}',
  runtime_min          int,
  seasons              int,
  providers            jsonb not null default '{}'::jsonb,
  providers_updated_at timestamptz,
  added_manually       boolean not null default false,
  unique (tmdb_id, media_type)
);

create table public.nominations (
  id            bigint generated always as identity primary key,
  group_id      uuid not null references public.groups(id) on delete cascade,
  title_id      bigint not null references public.titles(id),
  nominated_by  uuid references public.profiles(id) on delete set null,
  reason        text check (char_length(reason) <= 280),
  status        text not null default 'active' check (status in ('active', 'watched')),
  watched_on    date,
  rating_count  int not null default 0,
  rating_sum    int not null default 0,
  review_count  int not null default 0,
  review_sum    int not null default 0,
  created_at    timestamptz not null default now(),
  unique (group_id, title_id)
);
create index nominations_group_idx on public.nominations (group_id, status);

create table public.ratings (
  nomination_id bigint not null references public.nominations(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  score         smallint not null check (score between 1 and 10),
  updated_at    timestamptz not null default now(),
  primary key (nomination_id, user_id)
);

create table public.reviews (
  nomination_id bigint not null references public.nominations(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  watched_on    date not null default current_date,
  score         smallint check (score between 1 and 10),
  body          text check (char_length(body) <= 500),
  created_at    timestamptz not null default now(),
  primary key (nomination_id, user_id)
);

create table public.comments (
  id            bigint generated always as identity primary key,
  nomination_id bigint not null references public.nominations(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  body          text not null check (char_length(body) between 1 and 1000),
  created_at    timestamptz not null default now(),
  edited_at     timestamptz
);
create index comments_thread_idx on public.comments (nomination_id, created_at);

create table public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  group_id   uuid references public.groups(id) on delete cascade,
  type       text not null check (type in ('new_nomination', 'new_comment', 'new_top', 'digest')),
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ===== Helper functions used by the privacy rules =====
create or replace function public.is_member(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships where group_id = gid and user_id = auth.uid());
$$;

create or replace function public.is_admin(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships
                 where group_id = gid and user_id = auth.uid() and role = 'admin');
$$;

create or replace function public.group_of(nid bigint) returns uuid
language sql stable security definer set search_path = public as $$
  select group_id from public.nominations where id = nid;
$$;

create or replace function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships a
                 join public.memberships b on a.group_id = b.group_id
                 where a.user_id = auth.uid() and b.user_id = other);
$$;

-- ===== Triggers =====
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(new.raw_user_meta_data->>'name', ''),
                                split_part(new.email, '@', 1), 'Member'), 40));
  insert into public.user_settings (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.add_creator_as_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.memberships (group_id, user_id, role) values (new.id, new.created_by, 'admin');
  return new;
end $$;
create trigger groups_add_creator after insert on public.groups
  for each row execute function public.add_creator_as_admin();

create or replace function public.check_member_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.groups where id = new.group_id for update;  -- serialise joins
  if (select count(*) from public.memberships where group_id = new.group_id) >= 50 then
    raise exception 'This group is full (50 members).';
  end if;
  return new;
end $$;
create trigger memberships_limit before insert on public.memberships
  for each row execute function public.check_member_limit();

create or replace function public.on_member_leave() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Skip when the whole group (or the user's account) is being deleted.
  if not exists (select 1 from public.groups where id = old.group_id) then
    return old;
  end if;
  delete from public.ratings r using public.nominations n
   where r.nomination_id = n.id and n.group_id = old.group_id and r.user_id = old.user_id;
  delete from public.reviews r using public.nominations n
   where r.nomination_id = n.id and n.group_id = old.group_id and r.user_id = old.user_id;
  if not exists (select 1 from public.memberships where group_id = old.group_id) then
    delete from public.groups where id = old.group_id;
  elsif not exists (select 1 from public.memberships where group_id = old.group_id and role = 'admin') then
    update public.memberships set role = 'admin'
     where group_id = old.group_id
       and user_id = (select user_id from public.memberships
                       where group_id = old.group_id order by joined_at limit 1);
  end if;
  return old;
end $$;
create trigger memberships_after_leave after delete on public.memberships
  for each row execute function public.on_member_leave();

create or replace function public.sync_rating_totals() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.nominations set rating_count = rating_count - 1, rating_sum = rating_sum - old.score
     where id = old.nomination_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    update public.nominations set rating_count = rating_count + 1, rating_sum = rating_sum + new.score
     where id = new.nomination_id;
  end if;
  return null;
end $$;
create trigger ratings_sync_totals after insert or update or delete on public.ratings
  for each row execute function public.sync_rating_totals();

create or replace function public.sync_review_totals() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.score is not null then
    update public.nominations set review_count = review_count - 1, review_sum = review_sum - old.score
     where id = old.nomination_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.score is not null then
    update public.nominations set review_count = review_count + 1, review_sum = review_sum + new.score
     where id = new.nomination_id;
  end if;
  return null;
end $$;
create trigger reviews_sync_totals after insert or update or delete on public.reviews
  for each row execute function public.sync_review_totals();

create or replace function public.set_watched_on() returns trigger
language plpgsql as $$
begin
  if new.status = 'watched' and old.status = 'active' then
    new.watched_on := coalesce(new.watched_on, current_date);
  end if;
  return new;
end $$;
create trigger nominations_watched before update on public.nominations
  for each row execute function public.set_watched_on();

create or replace function public.notify_new_nomination() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, group_id, type, payload)
  select m.user_id, new.group_id, 'new_nomination',
         jsonb_build_object('nomination_id', new.id, 'title_id', new.title_id, 'by', new.nominated_by)
    from public.memberships m
   where m.group_id = new.group_id and m.user_id is distinct from new.nominated_by;
  return new;
end $$;
create trigger nominations_notify after insert on public.nominations
  for each row execute function public.notify_new_nomination();

create or replace function public.notify_new_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_of(new.nomination_id);
begin
  insert into public.notifications (user_id, group_id, type, payload)
  select distinct u.user_id, gid, 'new_comment',
         jsonb_build_object('nomination_id', new.nomination_id, 'comment_id', new.id, 'by', new.user_id)
    from (select nominated_by as user_id from public.nominations where id = new.nomination_id
          union
          select user_id from public.comments where nomination_id = new.nomination_id) u
    join public.memberships m on m.group_id = gid and m.user_id = u.user_id
   where u.user_id <> new.user_id;
  return new;
end $$;
create trigger comments_notify after insert on public.comments
  for each row execute function public.notify_new_comment();

-- ===== Joining a group =====
create or replace function public.join_group(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  select id into gid from public.groups
   where invite_code = upper(trim(code))
     and (invite_expires_at is null or invite_expires_at > now());
  if gid is null then
    raise exception 'That code is not valid or has expired.';
  end if;
  insert into public.memberships (group_id, user_id) values (gid, auth.uid())
  on conflict do nothing;
  return gid;
end $$;

create or replace function public.join_group_by_link(token uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  select id into gid from public.groups
   where invite_token = token
     and (invite_expires_at is null or invite_expires_at > now());
  if gid is null then
    raise exception 'That invite link is not valid or has expired.';
  end if;
  insert into public.memberships (group_id, user_id) values (gid, auth.uid())
  on conflict do nothing;
  return gid;
end $$;

create or replace function public.reset_invite(gid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare code text;
begin
  if not public.is_admin(gid) then raise exception 'Only the group admin can reset the invite.'; end if;
  code := public.gen_invite_code();
  update public.groups set invite_code = code, invite_token = gen_random_uuid() where id = gid;
  return code;
end $$;

-- Own review score (scores are hidden from other members)
create or replace function public.my_review_scores(gid uuid) returns table (nomination_id bigint, score smallint)
language sql stable security definer set search_path = public as $$
  select r.nomination_id, r.score from public.reviews r
    join public.nominations n on n.id = r.nomination_id
   where n.group_id = gid and r.user_id = auth.uid();
$$;

-- ===== Ranking view =====
create or replace view public.group_rankings with (security_invoker = true) as
with member_counts as (
  select group_id, count(*) as member_count from public.memberships group by group_id
), group_means as (
  select group_id, sum(rating_sum)::numeric / nullif(sum(rating_count), 0) as c
    from public.nominations where status = 'active' group by group_id
), base as (
  select n.id as nomination_id, n.group_id, n.title_id, n.nominated_by, n.created_at,
         n.rating_count as v,
         n.rating_sum::numeric / nullif(n.rating_count, 0) as r,
         greatest(3, ceil(0.2 * mc.member_count)) as m,
         gm.c
    from public.nominations n
    join member_counts mc using (group_id)
    join group_means gm using (group_id)
   where n.status = 'active'
), scored as (
  select *, case when v > 0 then (v / (v + m)) * r + (m / (v + m)) * c end as score from base
)
select nomination_id, group_id, title_id, nominated_by, created_at,
       v as rating_count,
       round(r, 1) as avg_rating,
       round(score, 1) as group_score,
       case when v > 0 then rank() over (partition by group_id
              order by score desc nulls last, v desc, created_at) end as rank
  from scored;

-- ===== Row-level security =====
alter table public.profiles      enable row level security;
alter table public.user_settings enable row level security;
alter table public.groups        enable row level security;
alter table public.memberships   enable row level security;
alter table public.titles        enable row level security;
alter table public.nominations   enable row level security;
alter table public.ratings       enable row level security;
alter table public.reviews       enable row level security;
alter table public.comments      enable row level security;
alter table public.notifications enable row level security;

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy settings_own on public.user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy groups_read on public.groups for select to authenticated
  using (public.is_member(id) or created_by = auth.uid());
create policy groups_create on public.groups for insert to authenticated with check (created_by = auth.uid());
create policy groups_update on public.groups for update to authenticated
  using (public.is_admin(id)) with check (public.is_admin(id));
create policy groups_delete on public.groups for delete to authenticated using (public.is_admin(id));

create policy memberships_read on public.memberships for select to authenticated using (public.is_member(group_id));
create policy memberships_update on public.memberships for update to authenticated
  using (public.is_admin(group_id)) with check (public.is_admin(group_id));
create policy memberships_delete on public.memberships for delete to authenticated
  using (user_id = auth.uid() or public.is_admin(group_id));

create policy titles_read on public.titles for select to authenticated using (true);

create policy nominations_read on public.nominations for select to authenticated using (public.is_member(group_id));
create policy nominations_create on public.nominations for insert to authenticated
  with check (public.is_member(group_id) and nominated_by = auth.uid());
create policy nominations_update on public.nominations for update to authenticated
  using (public.is_member(group_id)) with check (public.is_member(group_id));
create policy nominations_delete on public.nominations for delete to authenticated
  using (nominated_by = auth.uid() or public.is_admin(group_id));
-- Members may change only the watched status, never the totals
revoke update on public.nominations from authenticated;
grant update (status, watched_on) on public.nominations to authenticated;

create policy ratings_own_read on public.ratings for select to authenticated using (user_id = auth.uid());
create policy ratings_create on public.ratings for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.nominations n
     where n.id = nomination_id and n.status = 'active' and public.is_member(n.group_id)));
create policy ratings_update on public.ratings for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.nominations n
     where n.id = nomination_id and n.status = 'active' and public.is_member(n.group_id)));
create policy ratings_delete on public.ratings for delete to authenticated using (user_id = auth.uid());

create policy reviews_read on public.reviews for select to authenticated
  using (public.is_member(public.group_of(nomination_id)));
create policy reviews_create on public.reviews for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(public.group_of(nomination_id)));
create policy reviews_update on public.reviews for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy reviews_delete on public.reviews for delete to authenticated using (user_id = auth.uid());
-- Review scores stay private: members can read every column except score
revoke select on public.reviews from authenticated;
grant select (nomination_id, user_id, watched_on, body, created_at) on public.reviews to authenticated;

create policy comments_read on public.comments for select to authenticated
  using (public.is_member(public.group_of(nomination_id)));
create policy comments_create on public.comments for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(public.group_of(nomination_id)));
create policy comments_update on public.comments for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy comments_delete on public.comments for delete to authenticated
  using (user_id = auth.uid() or public.is_admin(public.group_of(nomination_id)));

create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- Nothing for anonymous visitors
revoke all on all tables in schema public from anon;

-- Live re-ranking: stream nomination totals to members
alter publication supabase_realtime add table public.nominations;
