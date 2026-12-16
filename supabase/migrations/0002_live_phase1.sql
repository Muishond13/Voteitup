-- Vote it Up: migration 0002 (Phase 1 live)
-- 1. Sample titles so groups can nominate before TMDB search is connected.
-- 2. invite_preview(): shows the group name on an invite link before sign-in.

insert into public.titles (media_type, title, year, synopsis, genres, runtime_min, seasons)
select media_type, title, year, synopsis, genres::text[], runtime_min, seasons from (values
  ('movie', 'Dune: Part Two', 2024, 'Paul Atreides joins the Fremen and seeks revenge on the people who destroyed his family.', '{Sci-fi,Adventure}', 166, null),
  ('movie', 'Dune', 2021, 'A noble family takes control of the desert planet Arrakis, the only source of a precious spice.', '{Sci-fi,Adventure}', 155, null),
  ('tv', 'Shōgun', 2024, 'An English navigator is shipwrecked in feudal Japan and drawn into a struggle for power.', '{Drama,History}', null, 1),
  ('tv', 'The Bear', 2022, 'A young chef returns home to run his family''s struggling sandwich shop in Chicago.', '{Drama,Comedy}', null, 3),
  ('movie', 'Oppenheimer', 2023, 'The story of the physicist who led the project to build the first atomic bomb.', '{Drama,History}', 180, null),
  ('movie', 'Past Lives', 2023, 'Two childhood friends reconnect decades later and wonder what might have been.', '{Drama,Romance}', 106, null),
  ('tv', 'Slow Horses', 2022, 'A team of disgraced British spies stumbles into cases the main service would rather avoid.', '{Thriller,Drama}', null, 4),
  ('tv', 'Severance', 2022, 'Office workers have their work and home memories surgically separated.', '{Sci-fi,Thriller}', null, 2),
  ('movie', 'Inside Out 2', 2024, 'New emotions arrive in Riley''s mind as she becomes a teenager.', '{Animation,Family}', 96, null),
  ('movie', 'Anatomy of a Fall', 2023, 'A writer stands trial after her husband is found dead outside their remote chalet.', '{Drama,Mystery}', 151, null),
  ('tv', 'The Last of Us', 2023, 'A smuggler escorts a teenage girl across a United States changed by a fungal outbreak.', '{Drama,Sci-fi}', null, 2),
  ('movie', 'Poor Things', 2023, 'A young woman brought back to life by a scientist sets out to see the world.', '{Comedy,Sci-fi}', 141, null),
  ('movie', 'Barbie', 2023, 'Barbie leaves her perfect world and discovers what life is like in the real one.', '{Comedy,Fantasy}', 114, null),
  ('tv', 'Succession', 2018, 'The children of a media mogul fight over who will take control of the family company.', '{Drama}', null, 4),
  ('movie', 'Spider-Man: Across the Spider-Verse', 2023, 'Miles Morales travels across the multiverse and meets a society of Spider-People.', '{Animation,Action}', 140, null),
  ('tv', 'Bluey', 2018, 'A playful Blue Heeler puppy turns everyday family life into games and adventures.', '{Animation,Family}', null, 3),
  ('movie', 'Top Gun: Maverick', 2022, 'A veteran navy pilot returns to train a group of young graduates for a dangerous mission.', '{Action,Drama}', 131, null),
  ('tv', 'Wednesday', 2022, 'Wednesday Addams investigates a mystery while at a school for outcasts.', '{Comedy,Mystery}', null, 2),
  ('movie', 'Everything Everywhere All at Once', 2022, 'A laundromat owner must connect with versions of herself in other universes.', '{Sci-fi,Comedy}', 139, null),
  ('tv', 'The Crown', 2016, 'The reign of Queen Elizabeth II, from her wedding to the early 2000s.', '{Drama,History}', null, 6)
) as v(media_type, title, year, synopsis, genres, runtime_min, seasons)
where not exists (select 1 from public.titles t where t.title = v.title and t.year = v.year);

create or replace function public.invite_preview(token uuid)
returns table (name text, member_count int)
language sql stable security definer set search_path = public as $$
  select g.name, (select count(*)::int from public.memberships m where m.group_id = g.id)
    from public.groups g
   where g.invite_token = token
     and (g.invite_expires_at is null or g.invite_expires_at > now());
$$;
revoke all on function public.invite_preview(uuid) from public;
grant execute on function public.invite_preview(uuid) to anon, authenticated;
