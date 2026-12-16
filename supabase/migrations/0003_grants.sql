-- Vote it Up: migration 0003 (table grants)
-- Newer Supabase projects do not grant the API roles access to new tables, so
-- every grant is explicit. Grants say WHAT a signed-in user may do to a table;
-- the row-level security policies in 0001 still decide WHICH rows.

-- Remove powers that bypass row-level security or are never needed by the app.
revoke truncate, references, trigger on all tables in schema public from authenticated, anon;

-- Profiles: read (policy: yourself and people you share a group with); edit your own name and picture.
grant select on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

-- Your own settings.
grant select, insert, update, delete on public.user_settings to authenticated;

-- Groups: admins may rename, change the picture or set an invite expiry; invite codes change only via reset_invite().
grant select, delete on public.groups to authenticated;
grant insert (name, picture_url, created_by) on public.groups to authenticated;
grant update (name, picture_url, invite_expires_at) on public.groups to authenticated;

-- Memberships: joining happens only through join_group()/join_group_by_link(); admins may change roles.
grant select, delete on public.memberships to authenticated;
grant update (role) on public.memberships to authenticated;

-- Titles: read only (titles are added by the server, later by the TMDB function).
grant select on public.titles to authenticated;

-- Nominations: totals are kept by triggers; members may change only the watched status (granted in 0001).
grant select, delete on public.nominations to authenticated;
grant insert (group_id, title_id, nominated_by, reason) on public.nominations to authenticated;

-- Ratings: your own only (policy). Upsert needs update on every column it sends.
grant select, insert, update, delete on public.ratings to authenticated;

-- Reviews: column-level select was granted in 0001 (score stays private).
grant insert, delete on public.reviews to authenticated;
grant update (watched_on, score, body) on public.reviews to authenticated;

-- Comments.
grant select, delete on public.comments to authenticated;
grant insert (nomination_id, user_id, body) on public.comments to authenticated;
grant update (body, edited_at) on public.comments to authenticated;

-- Notifications: read, mark as read, delete your own.
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Ranking view (security_invoker, so the policies above still apply).
grant select on public.group_rankings to authenticated;

grant usage, select on all sequences in schema public to authenticated;

-- Functions: only signed-in users may call the actions; anyone may preview an invite.
revoke execute on function public.join_group(text), public.join_group_by_link(uuid), public.reset_invite(uuid),
  public.my_review_scores(uuid) from public, anon;
grant execute on function public.join_group(text), public.join_group_by_link(uuid), public.reset_invite(uuid),
  public.my_review_scores(uuid) to authenticated;
