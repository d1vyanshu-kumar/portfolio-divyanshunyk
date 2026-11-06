-- Public interaction hardening for the portfolio writing desk.
-- Apply this migration in the Supabase SQL editor before deploying this revision.
-- It deliberately keeps existing posts, comments, likes, and subscribers intact.

-- The dashboard is personal tooling, not a generic authenticated CMS. A valid
-- Supabase session alone must not give a visitor permission to publish or read
-- the subscriber list.
create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'kumardivyanshu118@gmail.com';
$$;

drop policy if exists "Admin full access posts" on public.posts;
drop policy if exists "Site admin manages posts" on public.posts;
create policy "Site admin manages posts"
  on public.posts for all to authenticated
  using (public.is_site_admin()) with check (public.is_site_admin());

drop policy if exists "Public read post images" on public.post_images;
drop policy if exists "Public read published post images" on public.post_images;
drop policy if exists "Admin write post images" on public.post_images;
drop policy if exists "Site admin manages post images" on public.post_images;
create policy "Public read published post images"
  on public.post_images for select using (
    public.is_site_admin() or exists (
      select 1 from public.posts where posts.id = post_images.post_id and posts.is_published = true
    )
  );
create policy "Site admin manages post images"
  on public.post_images for all to authenticated
  using (public.is_site_admin()) with check (public.is_site_admin());

drop policy if exists "Admin read subscribers" on public.subscribers;
drop policy if exists "Admin update subscribers" on public.subscribers;
drop policy if exists "Admin delete subscribers" on public.subscribers;
drop policy if exists "Site admin manages subscribers" on public.subscribers;
create policy "Site admin manages subscribers"
  on public.subscribers for all to authenticated
  using (public.is_site_admin()) with check (public.is_site_admin());

-- Comments are now reviewed before publication. Keep author_email private and
-- reject empty, overlong, or control-character-only content at the database edge.
alter table public.comments alter column is_approved set default false;
alter table public.comments drop constraint if exists comments_author_name_length;
alter table public.comments add constraint comments_author_name_length
  check (char_length(trim(author_name)) between 1 and 80);
alter table public.comments drop constraint if exists comments_content_length;
alter table public.comments add constraint comments_content_length
  check (char_length(trim(content)) between 1 and 1000);

drop policy if exists "Anyone can comment" on public.comments;
drop policy if exists "Public may submit bounded comments" on public.comments;
create policy "Public may submit bounded comments"
  on public.comments for insert to anon, authenticated
  with check (
    is_approved = false
    and char_length(trim(author_name)) between 1 and 80
    and char_length(trim(content)) between 1 and 1000
    and exists (select 1 from public.posts where posts.id = comments.post_id and posts.is_published = true)
  );

drop policy if exists "Admin manages comments" on public.comments;
drop policy if exists "Site admin manages comments" on public.comments;
create policy "Admin manages comments"
  on public.comments for all to authenticated
  using (public.is_site_admin()) with check (public.is_site_admin());

-- The old public LIKE select policy exposed deterministic client fingerprints.
-- Counts and ownership checks now go through narrowly scoped functions instead.
drop policy if exists "Public read likes" on public.likes;
drop policy if exists "Anyone can like" on public.likes;
drop policy if exists "Anyone can unlike" on public.likes;

-- Likes do not need realtime delivery. Removing the table from the publication
-- also ensures the private browser-local token is never part of a change feed.
do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'likes'
  ) then
    execute 'alter publication supabase_realtime drop table public.likes';
  end if;
end;
$$;

create or replace function public.get_like_count(target_post_id uuid)
returns integer
language sql
security definer
set search_path = public
as $$
  select count(*)::integer from public.likes where post_id = target_post_id;
$$;

create or replace function public.has_liked(target_post_id uuid, visitor_token text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists(
    select 1 from public.likes where post_id = target_post_id and fingerprint = visitor_token
  );
$$;

create or replace function public.toggle_like(target_post_id uuid, visitor_token text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if char_length(visitor_token) < 20 or char_length(visitor_token) > 128 then
    raise exception 'Invalid visitor token';
  end if;
  if not exists (select 1 from public.posts where id = target_post_id and is_published = true) then
    raise exception 'Post is not available';
  end if;

  if exists (select 1 from public.likes where post_id = target_post_id and fingerprint = visitor_token) then
    delete from public.likes where post_id = target_post_id and fingerprint = visitor_token;
    return false;
  end if;

  insert into public.likes (post_id, fingerprint) values (target_post_id, visitor_token);
  return true;
end;
$$;

revoke all on function public.get_like_count(uuid) from public;
revoke all on function public.has_liked(uuid, text) from public;
revoke all on function public.toggle_like(uuid, text) from public;
grant execute on function public.get_like_count(uuid) to anon, authenticated;
grant execute on function public.has_liked(uuid, text) to anon, authenticated;
grant execute on function public.toggle_like(uuid, text) to anon, authenticated;
