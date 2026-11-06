-- ============================================================
-- BLOG SYSTEM — Supabase SQL Schema
-- Run this in your Supabase SQL Editor
-- ============================================================

-- POSTS table
create table if not exists public.posts (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  slug text unique not null,
  category text not null check (category in ('lifemode', 'deepwork', 'setgoals', 'brainrots')),
  excerpt text,
  content jsonb not null default '{}',
  cover_image_url text,
  published_at timestamp with time zone,
  is_published boolean default false,
  read_time_minutes int default 1,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- POST IMAGES (album/gallery per post)
create table if not exists public.post_images (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references public.posts(id) on delete cascade,
  url text not null,
  caption text,
  sort_order int default 0,
  created_at timestamp with time zone default now()
);

-- COMMENTS
create table if not exists public.comments (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references public.posts(id) on delete cascade,
  author_name text not null,
  author_email text,
  content text not null,
  is_approved boolean default false,
  created_at timestamp with time zone default now()
);

-- LIKES (anonymous, fingerprint-based)
create table if not exists public.likes (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references public.posts(id) on delete cascade,
  fingerprint text not null,
  created_at timestamp with time zone default now(),
  unique(post_id, fingerprint)
);

-- Enable Row Level Security
alter table public.posts enable row level security;
alter table public.post_images enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;

-- RLS Policies
-- The dashboard is personal tooling. An arbitrary authenticated account must
-- never be able to publish posts or read the subscriber list.
create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'kumardivyanshu118@gmail.com';
$$;

-- Posts: public sees only published content; the owner manages all posts.
create policy "Public read published posts" on public.posts for select using (is_published = true or public.is_site_admin());
create policy "Site admin manages posts" on public.posts for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());

-- Draft image URLs are not a public gallery.
create policy "Public read published post images" on public.post_images for select using (
  public.is_site_admin() or exists (
    select 1 from public.posts where posts.id = post_images.post_id and posts.is_published = true
  )
);
create policy "Site admin manages post images" on public.post_images for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());

-- Comments: public read approved; incoming comments require owner approval.
create policy "Public read approved comments" on public.comments for select using (is_approved = true);
create policy "Public may submit bounded comments" on public.comments for insert to anon, authenticated with check (
  is_approved = false
  and char_length(trim(author_name)) between 1 and 80
  and char_length(trim(content)) between 1 and 1000
  and exists (select 1 from public.posts where posts.id = comments.post_id and posts.is_published = true)
);
create policy "Site admin manages comments" on public.comments for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());

-- Likes intentionally have no table policies. The functions below expose only
-- a count, the current browser token's state, and a safe toggle operation.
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
  select exists(select 1 from public.likes where post_id = target_post_id and fingerprint = visitor_token);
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

-- Enable Realtime for live updates
alter publication supabase_realtime add table public.comments;

-- Storage: Create bucket via Supabase Dashboard
-- Storage > New bucket > Name: "blog-images" > Public: ON
-- Then add a storage policy that permits INSERT/UPDATE/DELETE only when
-- public.is_site_admin() is true. Do not use "authenticated" as a substitute.

-- SUBSCRIBERS (Email notifications)
create table if not exists public.subscribers (
  id uuid default gen_random_uuid() primary key,
  email text unique not null,
  is_active boolean default true,
  subscribed_at timestamp with time zone default now()
);

alter table public.subscribers enable row level security;

-- Subscribers: anyone can opt in; only the site owner can read or manage it.
create policy "Anyone can subscribe" on public.subscribers for insert with check (true);
create policy "Site admin manages subscribers" on public.subscribers for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());

-- Enable pg_net extension for async HTTP requests (Resend integration)
create extension if not exists pg_net with schema extensions;

-- Function to notify all active subscribers when a post is published
create or replace function public.notify_subscribers_on_publish()
returns trigger as $$
declare
  sub record;
  post_title text;
  post_slug text;
  post_excerpt text;
  post_category text;
  site_url text := coalesce(nullif(current_setting('app.settings.site_url', true), ''), 'https://divyanshunyk.dev');
  resend_api_key text := coalesce(nullif(current_setting('app.settings.resend_api_key', true), ''), 're_YOUR_RESEND_API_KEY');
  email_html text;
  email_subject text;
begin
  if (NEW.is_published = true and (OLD is null or OLD.is_published is not true)) then
    post_title := coalesce(NEW.title, 'New Post');
    post_slug := coalesce(NEW.slug, '');
    post_excerpt := coalesce(NEW.excerpt, 'A new post was just published on Divyanshu Kumar''s blog.');
    post_category := upper(coalesce(NEW.category, 'LIFEMODE'));
    email_subject := '⚡ New Post: ' || post_title;

    email_html := '<!DOCTYPE html>'
      || '<html><head><meta charset="utf-8">'
      || '<style>'
      || 'body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background-color: #0b0b0d; color: #ededef; }'
      || '.wrapper { max-width: 600px; margin: 40px auto; background-color: #141418; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; overflow: hidden; }'
      || '.header { padding: 32px 32px 20px; border-bottom: 1px solid rgba(255,255,255,0.08); }'
      || '.badge { display: inline-block; font-size: 11px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: #ff5436; background: rgba(255,84,54,0.14); padding: 4px 12px; border-radius: 100px; }'
      || '.title { font-size: 26px; font-weight: 800; color: #ffffff; margin: 16px 0 8px; line-height: 1.25; }'
      || '.meta { font-size: 13px; color: #94a3b8; }'
      || '.content { padding: 24px 32px; font-size: 16px; line-height: 1.6; color: #cbd5e1; }'
      || '.btn-wrapper { padding: 0 32px 32px; }'
      || '.btn { display: inline-block; background-color: #ff5436; color: #ffffff !important; font-weight: 700; font-size: 15px; text-decoration: none; padding: 14px 28px; border-radius: 100px; }'
      || '.footer { padding: 24px 32px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 12px; color: #64748b; text-align: center; }'
      || '</style></head>'
      || '<body>'
      || '<div class="wrapper">'
      || '  <div class="header">'
      || '    <span class="badge">' || post_category || '</span>'
      || '    <h1 class="title">' || post_title || '</h1>'
      || '    <div class="meta">By Divyanshu Kumar &middot; Just published</div>'
      || '  </div>'
      || '  <div class="content">'
      || '    <p>' || post_excerpt || '</p>'
      || '  </div>'
      || '  <div class="btn-wrapper">'
      || '    <a class="btn" href="' || site_url || '/blog/' || post_slug || '">Read Full Post &rarr;</a>'
      || '  </div>'
      || '  <div class="footer">'
      || '    You are receiving this because you subscribed to Divyanshu Kumar''s blog.<br>'
      || '    &copy; ' || to_char(now(), 'YYYY') || ' Divyanshu Kumar. All rights reserved.'
      || '  </div>'
      || '</div>'
      || '</body></html>';

    for sub in select email from public.subscribers where is_active = true loop
      perform net.http_post(
        url := 'https://api.resend.com/emails',
        headers := jsonb_build_object(
          'Authorization', 'Bearer ' || resend_api_key,
          'Content-Type', 'application/json'
        ),
        body := jsonb_build_object(
          'from', 'Divyanshu Kumar <onboarding@resend.dev>',
          'to', sub.email,
          'subject', email_subject,
          'html', email_html
        )
      );
    end loop;
  end if;

  return NEW;
end;
$$ language plpgsql security definer;

drop trigger if exists trigger_notify_subscribers on public.posts;
create trigger trigger_notify_subscribers
  after insert or update of is_published
  on public.posts
  for each row
  execute function public.notify_subscribers_on_publish();
