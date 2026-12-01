-- DBALL — initial Supabase schema
-- Paste into Supabase Dashboard > SQL Editor > New query, or run via the CLI.
--
-- Replaces the Express + MongoDB server. Shape notes:
--   * Flat columns instead of the nested Mongo `info` / `dballInfo` objects.
--   * UUID primary keys instead of ObjectIds.
--   * Ordered relations become junction tables, because order and dosage are
--     properties of the relationship, not of the content.
--   * Mongo's `minlength: 10` on description is preserved as a CHECK.

-- ============================================================
-- 1. Enums
-- ============================================================

-- The ACADEMY / VERT split already existed in the Mongo models. The first
-- release ships VERT (dballvert) only; ACADEMY content comes later.
create type public.vertical as enum ('ACADEMY', 'VERT');

-- Only the categories dballvert actually ships. To add more later:
--   alter type public.content_category add value 'CARDIO';
-- (ALTER TYPE ... ADD VALUE cannot run inside a transaction block.)
create type public.content_category as enum ('LOWER', 'UPPER');

create type public.user_role as enum ('free', 'paid', 'admin');

-- ============================================================
-- 2. Shared updated_at trigger
-- ============================================================

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- 3. Profiles
-- ============================================================

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text,
  email      text,
  role       public.user_role not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Auto-create a profile row whenever a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 3b. Videos
-- ============================================================
--
-- One row per video, referenced by whatever it explains. A table rather than a
-- text column on each entity because a video carries metadata (duration,
-- thumbnail, which bucket) and because the same video can be reused in more
-- than one place.
--
-- Note the asymmetry with image_url, which stays a plain text column: images
-- live in the public bucket and are served straight from the CDN, whereas
-- videos live in the private bucket and need a signed URL per playback.
create table public.videos (
  id               uuid primary key default gen_random_uuid(),
  storage_path     text not null,
  bucket           text not null default 'videos',
  title            text,
  duration_seconds integer check (duration_seconds >= 0),
  thumbnail_url    text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (bucket, storage_path)
);

create trigger videos_touch_updated_at
  before update on public.videos
  for each row execute function public.touch_updated_at();

-- ============================================================
-- 4. Content tables
-- ============================================================

create table public.programs (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  subtitle         text not null,
  description      text not null check (char_length(description) >= 10),
  vertical         public.vertical not null default 'VERT',
  type_of_content  public.content_category not null,
  image_url        text,
  -- Explains how the program as a whole is going to go.
  intro_video_id   uuid references public.videos (id) on delete set null,
  is_premium       boolean not null default false,
  is_recent        boolean not null default true,
  is_featured      boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- A workout IS a day/session, so the session explainer video lives here.
create table public.workouts (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  subtitle         text not null,
  description      text not null check (char_length(description) >= 10),
  vertical         public.vertical not null default 'VERT',
  type_of_content  public.content_category not null,
  image_url        text,
  -- Explains how this session is going to go.
  session_video_id uuid references public.videos (id) on delete set null,
  is_premium       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- NOTE: sets / reps / rest deliberately do NOT live here, unlike the Mongo
-- Exercise model. An exercise is a reusable movement; its dosage belongs to the
-- workout that prescribes it (see workout_exercises). Keeping them here would
-- force "Squat 3x10" and "Squat 4x8" to be two separate rows.
create table public.exercises (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  subtitle         text not null,
  description      text not null check (char_length(description) >= 10),
  vertical         public.vertical not null default 'VERT',
  type_of_content  public.content_category not null,
  image_url        text,
  -- The demo video for this movement. Authored once, reused by every workout
  -- that prescribes the exercise.
  demo_video_id    uuid references public.videos (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ACADEMY side. Kept because dballvert ships exactly one course; the browse UI
-- is gone but the content model stays. Seed a single course row (section 9).
create table public.courses (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  subtitle         text not null,
  description      text not null check (char_length(description) >= 10),
  vertical         public.vertical not null default 'VERT',
  type_of_content  public.content_category not null,
  image_url        text,
  is_premium       boolean not null default false,
  is_recent        boolean not null default true,
  is_featured      boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.units (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  subtitle         text not null,
  description      text not null check (char_length(description) >= 10),
  vertical         public.vertical not null default 'VERT',
  type_of_content  public.content_category not null,
  image_url        text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.learnings (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  subtitle         text not null,
  description      text not null check (char_length(description) >= 10),
  vertical         public.vertical not null default 'VERT',
  type_of_content  public.content_category not null,
  image_url        text,
  video_id         uuid references public.videos (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create trigger programs_touch_updated_at  before update on public.programs  for each row execute function public.touch_updated_at();
create trigger workouts_touch_updated_at  before update on public.workouts  for each row execute function public.touch_updated_at();
create trigger exercises_touch_updated_at before update on public.exercises for each row execute function public.touch_updated_at();
create trigger courses_touch_updated_at   before update on public.courses   for each row execute function public.touch_updated_at();
create trigger units_touch_updated_at     before update on public.units     for each row execute function public.touch_updated_at();
create trigger learnings_touch_updated_at before update on public.learnings for each row execute function public.touch_updated_at();

-- ============================================================
-- 5. Junction tables (ordered / payload-carrying relations)
-- ============================================================

-- A program divides into months, months into weeks, weeks into days, and one
-- day is one workout.
--
-- Months and weeks are real tables rather than integer columns because each one
-- owns an explainer video (and can carry its own title/description). A bare
-- integer has nothing to hang a video off.
--
-- The video at each level:
--   program  -> programs.intro_video_id
--   month    -> program_months.intro_video_id
--   week     -> program_weeks.intro_video_id
--   day      -> workouts.session_video_id   (a day IS a workout)
--   exercise -> exercises.demo_video_id

create table public.program_months (
  id             uuid primary key default gen_random_uuid(),
  program_id     uuid not null references public.programs (id) on delete cascade,
  position       integer not null check (position >= 1),
  title          text,
  description    text,
  intro_video_id uuid references public.videos (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (program_id, position)
);

create table public.program_weeks (
  id             uuid primary key default gen_random_uuid(),
  month_id       uuid not null references public.program_months (id) on delete cascade,
  position       integer not null check (position between 1 and 5),
  title          text,
  description    text,
  intro_video_id uuid references public.videos (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (month_id, position)
);

-- One workout per day; relax the unique constraint if a day ever needs an
-- AM/PM split. The same workout may be reused on many days and across programs.
create table public.program_days (
  id          uuid primary key default gen_random_uuid(),
  week_id     uuid not null references public.program_weeks (id) on delete cascade,
  day_of_week integer not null check (day_of_week between 1 and 7),
  workout_id  uuid not null references public.workouts (id) on delete restrict,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (week_id, day_of_week)
);

create trigger program_months_touch_updated_at before update on public.program_months for each row execute function public.touch_updated_at();
create trigger program_weeks_touch_updated_at  before update on public.program_weeks  for each row execute function public.touch_updated_at();
create trigger program_days_touch_updated_at   before update on public.program_days   for each row execute function public.touch_updated_at();

-- position replaces the implicit Mongo array index.
-- sets / reps / rest_seconds are the per-workout prescription.
create table public.workout_exercises (
  workout_id   uuid not null references public.workouts (id) on delete cascade,
  exercise_id  uuid not null references public.exercises (id) on delete restrict,
  position     integer not null check (position >= 1),
  sets         integer check (sets >= 1),
  reps         integer check (reps >= 1),
  rest_seconds integer check (rest_seconds >= 0),
  primary key (workout_id, position)
);

create table public.course_units (
  course_id uuid not null references public.courses (id) on delete cascade,
  unit_id   uuid not null references public.units (id) on delete restrict,
  position  integer not null check (position >= 1),
  primary key (course_id, position)
);

create table public.unit_learnings (
  unit_id     uuid not null references public.units (id) on delete cascade,
  learning_id uuid not null references public.learnings (id) on delete restrict,
  position    integer not null check (position >= 1),
  primary key (unit_id, position)
);

-- ============================================================
-- 6. Indexes
-- ============================================================

-- Mirrors the Mongo compound indexes on (vertical, typeOfContent); this is the
-- exact filter the explore screens issue.
create index programs_vertical_category_idx  on public.programs  (vertical, type_of_content);
create index workouts_vertical_category_idx  on public.workouts  (vertical, type_of_content);
create index exercises_vertical_category_idx on public.exercises (vertical, type_of_content);
create index courses_vertical_category_idx   on public.courses   (vertical, type_of_content);
create index units_vertical_category_idx     on public.units     (vertical, type_of_content);
create index learnings_vertical_category_idx on public.learnings (vertical, type_of_content);

-- Hierarchy traversal: fetch a program's months, a month's weeks, a week's days.
create index program_months_program_idx on public.program_months (program_id, position);
create index program_weeks_month_idx    on public.program_weeks  (month_id, position);
create index program_days_week_idx      on public.program_days   (week_id, day_of_week);

-- Reverse lookups (the PKs / uniques already cover the forward direction).
create index program_days_workout_idx     on public.program_days     (workout_id);
create index workout_exercises_exercise_idx on public.workout_exercises (exercise_id);
create index course_units_unit_idx          on public.course_units      (unit_id);
create index unit_learnings_learning_idx    on public.unit_learnings    (learning_id);

-- ============================================================
-- 7. Role helper
-- ============================================================

-- SECURITY DEFINER so policies can read profiles without triggering the
-- profiles policies recursively. STABLE so it is evaluated once per statement.
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- ============================================================
-- 8. Row Level Security
-- ============================================================

alter table public.profiles          enable row level security;
alter table public.videos            enable row level security;
alter table public.programs          enable row level security;
alter table public.workouts          enable row level security;
alter table public.exercises         enable row level security;
alter table public.courses           enable row level security;
alter table public.units             enable row level security;
alter table public.learnings         enable row level security;
alter table public.program_months    enable row level security;
alter table public.program_weeks     enable row level security;
alter table public.program_days      enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.course_units      enable row level security;
alter table public.unit_learnings    enable row level security;

-- ---- profiles: self-access only -----------------------------

create policy "profiles are readable by their owner"
  on public.profiles for select to authenticated
  using (id = auth.uid());

create policy "profiles are updatable by their owner"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- A client must never be able to promote itself. The column grant below is the
-- primary defence; the trigger is belt-and-braces.
revoke update (role) on public.profiles from authenticated;
revoke update (role) on public.profiles from anon;

create or replace function public.prevent_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Block only the client-facing roles. Checking `current_user <> 'service_role'`
  -- would also lock out `postgres`, which is the role the dashboard SQL editor
  -- runs as — and that is exactly how you bootstrap the first admin.
  if new.role is distinct from old.role and current_user in ('authenticated', 'anon') then
    raise exception 'profiles.role can only be changed server-side, not from a client';
  end if;
  return new;
end;
$$;

create trigger profiles_prevent_role_change
  before update on public.profiles
  for each row execute function public.prevent_role_change();

-- ---- content: public read, premium gated, admin write -------
-- Free and anonymous users see only non-premium rows. current_user_role()
-- returns NULL for anon, so the IN (...) is NULL and the row stays hidden.

create policy "programs are readable" on public.programs for select
  using (not is_premium or public.current_user_role() in ('paid', 'admin'));

create policy "workouts are readable" on public.workouts for select
  using (not is_premium or public.current_user_role() in ('paid', 'admin'));

create policy "courses are readable" on public.courses for select
  using (not is_premium or public.current_user_role() in ('paid', 'admin'));

-- Exercises, units and learnings carry no is_premium of their own: they are
-- reached through a parent that is already gated.
create policy "exercises are readable" on public.exercises  for select using (true);
create policy "units are readable"     on public.units      for select using (true);
create policy "learnings are readable" on public.learnings  for select using (true);

create policy "program_months are readable" on public.program_months for select using (true);
create policy "program_weeks are readable"  on public.program_weeks  for select using (true);
create policy "program_days are readable"   on public.program_days   for select using (true);

create policy "junction workout_exercises is readable" on public.workout_exercises for select using (true);
create policy "junction course_units is readable"      on public.course_units      for select using (true);
create policy "junction unit_learnings is readable"    on public.unit_learnings    for select using (true);

-- Video ROWS are readable by anyone: they hold only a storage path and metadata.
-- The file itself is protected by the private-bucket storage policy, so a free
-- user can see that a video exists but cannot mint a signed URL for it.
create policy "videos are readable" on public.videos for select using (true);

-- Writes are admin-only. NOT "authenticated write": the anon key ships inside
-- a readable RN bundle, so any signup could otherwise edit all app content.
create policy "admins write videos"            on public.videos            for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write programs"          on public.programs          for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write program_months"    on public.program_months    for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write program_weeks"     on public.program_weeks     for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write program_days"      on public.program_days      for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write workouts"          on public.workouts          for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write exercises"         on public.exercises         for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write courses"           on public.courses           for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write units"             on public.units             for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write learnings"         on public.learnings         for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write workout_exercises" on public.workout_exercises for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write course_units"      on public.course_units      for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');
create policy "admins write unit_learnings"    on public.unit_learnings    for all to authenticated using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');

-- ============================================================
-- 9. Storage: images bucket (replaces Cloudinary)
-- ============================================================

insert into storage.buckets (id, name, public)
values ('images', 'images', true)
on conflict (id) do nothing;

create policy "images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'images');

create policy "admins manage images"
  on storage.objects for all to authenticated
  using (bucket_id = 'images' and public.current_user_role() = 'admin')
  with check (bucket_id = 'images' and public.current_user_role() = 'admin');

-- ============================================================
-- 10. Storage: videos bucket (PRIVATE)
-- ============================================================
--
-- Deliberately NOT public. Table RLS protects rows, not files: anyone holding
-- a public object URL can fetch it regardless of is_premium. So premium video
-- must sit in a private bucket and be reached through a short-lived signed URL
-- (supabase.storage.from('videos').createSignedUrl(path, expiresIn)), which
-- only paid/admin users can mint under the policy below.
--
-- Free/preview clips can go in the public 'images' bucket instead if you want
-- them served straight from the CDN with no signing round-trip.

insert into storage.buckets (id, name, public)
values ('videos', 'videos', false)
on conflict (id) do nothing;

create policy "videos are readable by paid users"
  on storage.objects for select to authenticated
  using (bucket_id = 'videos' and public.current_user_role() in ('paid', 'admin'));

create policy "admins manage videos"
  on storage.objects for all to authenticated
  using (bucket_id = 'videos' and public.current_user_role() = 'admin')
  with check (bucket_id = 'videos' and public.current_user_role() = 'admin');

-- ============================================================
-- 11. Bootstrapping the first admin
-- ============================================================
--
-- Nothing can write content until one admin exists, and by design no client can
-- grant that. So: sign up through the app once, then run this in the dashboard
-- SQL editor (which executes as `postgres`, the role the guard trigger allows):
--
--   update public.profiles set role = 'admin' where email = 'you@example.com';
--
-- Verify with:
--   select id, email, role from public.profiles;
--
-- Later, promoting free -> paid belongs in an Edge Function invoked by the
-- payment webhook, using the service_role key. That key must never ship in the
-- React Native bundle; the bundle only ever carries the anon key.
