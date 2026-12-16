-- Portfolio content schema.
-- Run once in the Supabase SQL editor (Dashboard → SQL Editor → New query), then run seed.sql.
-- Everyone can read the content; only users listed in public.admins can change it.

-- ── Admins ──────────────────────────────────────────────────────────────────
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- ── Content tables ──────────────────────────────────────────────────────────
-- Text shown on the site has an _en and an _fr column. An empty _fr falls back to _en.

create table if not exists public.profile (
  id               int primary key default 1 check (id = 1),  -- a single row
  first_name       text not null default '',
  last_name        text not null default '',
  roles_en         text[] not null default '{}',  -- hero typewriter: "I build …"
  roles_fr         text[] not null default '{}',
  level            text not null default 'Lv. 99',
  title_en         text, title_fr         text,   -- About heading
  bio_en           text, bio_fr           text,
  class_en         text, class_fr         text,   -- profile card
  element_en       text, element_fr       text,
  special_move_en  text, special_move_fr  text,
  status_en        text, status_fr        text,
  contact_desc_en  text, contact_desc_fr  text,
  email            text,
  github_url       text,
  linkedin_url     text,
  twitter_url      text,
  resume_url       text,                          -- empty = the resume.pdf shipped with the site
  updated_at       timestamptz not null default now()
);

create table if not exists public.stat_bars (
  id        bigint generated always as identity primary key,
  label_en  text not null,
  label_fr  text,
  value     int not null default 50 check (value between 0 and 100),
  position  int not null default 0
);

create table if not exists public.skill_groups (
  id        bigint generated always as identity primary key,
  name_en   text not null,
  name_fr   text,
  glyph     text,                                  -- the kanji in the card corner
  skills    text[] not null default '{}',
  position  int not null default 0
);

create table if not exists public.projects (
  id              bigint generated always as identity primary key,
  title           text not null,
  description_en  text,
  description_fr  text,
  tags            text[] not null default '{}',
  color_from      text not null default '#ff5d8f',
  color_to        text not null default '#ffc24b',
  glyph           text,
  image_url       text,                            -- optional cover image
  project_url     text,                            -- live site
  repo_url        text,                            -- source code
  published       boolean not null default true,
  position        int not null default 0
);

create table if not exists public.story_arcs (
  id        bigint generated always as identity primary key,
  label_en  text not null,                         -- "Origin arc"
  label_fr  text,
  title_en  text not null,
  title_fr  text,
  text_en   text,
  text_fr   text,
  position  int not null default 0
);

-- ── Access rules ────────────────────────────────────────────────────────────
alter table public.admins       enable row level security;
alter table public.profile      enable row level security;
alter table public.stat_bars    enable row level security;
alter table public.skill_groups enable row level security;
alter table public.projects     enable row level security;
alter table public.story_arcs   enable row level security;

grant select on public.admins to authenticated;
grant select on public.profile, public.stat_bars, public.skill_groups, public.projects, public.story_arcs to anon, authenticated;
grant insert, update, delete on public.profile, public.stat_bars, public.skill_groups, public.projects, public.story_arcs to authenticated;

drop policy if exists "see own admin row" on public.admins;
create policy "see own admin row" on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "public read" on public.profile;
create policy "public read" on public.profile for select using (true);
drop policy if exists "admin write" on public.profile;
create policy "admin write" on public.profile for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read" on public.stat_bars;
create policy "public read" on public.stat_bars for select using (true);
drop policy if exists "admin write" on public.stat_bars;
create policy "admin write" on public.stat_bars for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read" on public.skill_groups;
create policy "public read" on public.skill_groups for select using (true);
drop policy if exists "admin write" on public.skill_groups;
create policy "admin write" on public.skill_groups for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read" on public.projects;
create policy "public read" on public.projects for select using (published or public.is_admin());
drop policy if exists "admin write" on public.projects;
create policy "admin write" on public.projects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read" on public.story_arcs;
create policy "public read" on public.story_arcs for select using (true);
drop policy if exists "admin write" on public.story_arcs;
create policy "admin write" on public.story_arcs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ── File storage (résumé PDF, project cover images) ─────────────────────────
insert into storage.buckets (id, name, public)
values ('portfolio', 'portfolio', true)
on conflict (id) do nothing;

drop policy if exists "portfolio admin read" on storage.objects;
create policy "portfolio admin read" on storage.objects for select to authenticated
  using (bucket_id = 'portfolio' and public.is_admin());
drop policy if exists "portfolio admin insert" on storage.objects;
create policy "portfolio admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'portfolio' and public.is_admin());
drop policy if exists "portfolio admin update" on storage.objects;
create policy "portfolio admin update" on storage.objects for update to authenticated
  using (bucket_id = 'portfolio' and public.is_admin())
  with check (bucket_id = 'portfolio' and public.is_admin());
drop policy if exists "portfolio admin delete" on storage.objects;
create policy "portfolio admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'portfolio' and public.is_admin());
