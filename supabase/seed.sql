-- DBALL — demo content so the app has something to render.
-- Run after 0001_init.sql (SQL Editor executes as postgres, so RLS is bypassed).
-- Safe to delete once real content is loaded.

with
  w1 as (insert into public.workouts (title, subtitle, description, type_of_content)
         values ('Fuerza base', 'Sentadilla y bisagra', 'Sesión de fuerza para construir la base del salto.', 'LOWER') returning id),
  w2 as (insert into public.workouts (title, subtitle, description, type_of_content)
         values ('Pliometría', 'Saltos reactivos', 'Sesión de saltos para mejorar la reactividad y el despegue.', 'LOWER') returning id),
  p  as (insert into public.programs (title, subtitle, description, type_of_content, is_featured)
         values ('Salto Vertical I', '4 semanas', 'Programa introductorio para ganar centímetros de salto vertical.', 'LOWER', true) returning id),
  m  as (insert into public.program_months (program_id, position, title)
         select id, 1, 'Mes 1: Base' from p returning id),
  wk as (insert into public.program_weeks (month_id, position)
         select id, 1 from m returning id)
insert into public.program_days (week_id, day_of_week, workout_id)
select wk.id, 1, w1.id from wk, w1
union all
select wk.id, 3, w2.id from wk, w2;

insert into public.programs (title, subtitle, description, type_of_content)
values ('Tren Superior I', '4 semanas', 'Hipertrofia de tren superior para aguantar el contacto.', 'UPPER');

-- dballvert ships exactly one course.
insert into public.courses (title, subtitle, description, type_of_content)
values ('DBALL Vert', 'Curso principal', 'El curso principal de DBALL Vert.', 'LOWER');
