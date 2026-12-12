-- Fields the app screens and the content sheets (content/*.csv) need, plus
-- per-user progress.
--
-- Content is loaded by scripts/import-content.mjs, which upserts on the slug
-- columns below so a re-import keeps row ids, and with them user progress.

-- ---- programs -----------------------------------------------------------------

alter table public.programs
  add column slug           text,
  add column label          text,             -- small caps eyebrow: "SALTO VERTICAL"
  add column summary        text,             -- card text in Explore
  add column equipment      text,             -- "Sin material", "Gimnasio"
  add column days_per_week  integer check (days_per_week between 1 and 7),
  add column suggested_days text[] not null default '{}',  -- {L,M,J,V}
  add column min_rest_hours integer check (min_rest_hours >= 0),
  add column price_eur      numeric(6, 2) check (price_eur >= 0),  -- display fallback; the store price wins
  add column tags           text[] not null default '{}',
  add column position       integer not null default 0;  -- order in Explore

-- The demo seed rows have no slug; give them one so the column can be required.
update public.programs set slug = id::text where slug is null;
alter table public.programs alter column slug set not null;
alter table public.programs add constraint programs_slug_key unique (slug);

-- ---- workouts (one per training day) ------------------------------------------

alter table public.workouts
  add column slug    text,
  add column minutes integer check (minutes >= 0);

alter table public.workouts alter column description drop not null;
alter table public.workouts drop constraint if exists workouts_description_check;

update public.workouts set slug = id::text where slug is null;
alter table public.workouts alter column slug set not null;
alter table public.workouts add constraint workouts_slug_key unique (slug);

-- ---- exercises ------------------------------------------------------------------
-- The sheets describe a movement by title, cues and a tutorial; subtitle and
-- description stay for later but are no longer required.

alter table public.exercises
  add column slug              text,
  add column cues              text[] not null default '{}',
  add column tutorial_video_id uuid references public.videos (id) on delete set null,
  add column tutorial_summary  text;

update public.exercises set slug = id::text where slug is null;
alter table public.exercises alter column slug set not null;
alter table public.exercises add constraint exercises_slug_key unique (slug);

alter table public.exercises alter column subtitle drop not null;
alter table public.exercises alter column description drop not null;
alter table public.exercises drop constraint if exists exercises_description_check;

-- ---- workout_exercises ------------------------------------------------------------
-- reps is free text ("8 reps por pierna", "30 s"), and load is optional
-- guidance ("70%", "RPE 8", "20 kg").

alter table public.workout_exercises drop constraint if exists workout_exercises_reps_check;
alter table public.workout_exercises alter column reps type text using reps::text;
alter table public.workout_exercises add column load text;

-- ---- program_days ---------------------------------------------------------------
-- day_of_week is the training day within the week (Día 1, Día 2…), not a
-- calendar weekday; users pick their own days.
comment on column public.program_days.day_of_week is 'Training day within the week (1 = Día 1), not a calendar weekday';

-- ---- progress ---------------------------------------------------------------------

create table public.completed_days (
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  program_day_id   uuid not null references public.program_days (id) on delete cascade,
  completed_at     timestamptz not null default now(),
  duration_seconds integer check (duration_seconds >= 0),
  primary key (user_id, program_day_id)
);

create index completed_days_day_idx on public.completed_days (program_day_id);

alter table public.completed_days enable row level security;

create policy "users read their own progress"
  on public.completed_days for select to authenticated
  using (user_id = auth.uid());

create policy "users record their own progress"
  on public.completed_days for insert to authenticated
  with check (user_id = auth.uid());

create policy "users update their own progress"
  on public.completed_days for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "users clear their own progress"
  on public.completed_days for delete to authenticated
  using (user_id = auth.uid());
