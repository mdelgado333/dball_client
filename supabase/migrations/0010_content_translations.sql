-- Content in more than one language. The base columns hold Spanish; each row can
-- carry other languages as {"en": {"title": "...", "summary": "...", "tags": [...]}}.
-- The app shows a translated field when present and falls back to Spanish.
-- Filled by scripts/import-content.mjs from the sheets' *_en columns.
alter table public.programs          add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.workouts          add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.exercises         add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.workout_exercises add column if not exists translations jsonb not null default '{}'::jsonb;
