-- v1 ships workout programs only. The ACADEMY side (basketball courses ->
-- units -> learnings) and the ACADEMY / VERT split are out of scope, so drop
-- them instead of carrying unused tables. Re-add from 0001 if it comes back.

-- Junctions first, then the content tables (policies, triggers and indexes go with them).
drop table if exists public.unit_learnings;
drop table if exists public.course_units;
drop table if exists public.learnings;
drop table if exists public.units;
drop table if exists public.courses;

-- The vertical column only told ACADEMY and VERT apart. Its compound indexes are
-- replaced by plain category indexes.
drop index if exists public.programs_vertical_category_idx;
drop index if exists public.workouts_vertical_category_idx;
drop index if exists public.exercises_vertical_category_idx;

alter table public.programs  drop column if exists vertical;
alter table public.workouts  drop column if exists vertical;
alter table public.exercises drop column if exists vertical;

drop type if exists public.vertical;

create index if not exists programs_category_idx  on public.programs  (type_of_content);
create index if not exists workouts_category_idx  on public.workouts  (type_of_content);
create index if not exists exercises_category_idx on public.exercises (type_of_content);
