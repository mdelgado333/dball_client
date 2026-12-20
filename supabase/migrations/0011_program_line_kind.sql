-- Explore filters by product line (Vert: physical training for basketball;
-- Academy: basketball skills) and by format (program: a multi-week plan;
-- course: lessons on technique). Existing rows are Vert programs.
alter table public.programs
  add column if not exists line text not null default 'vert'
    check (line in ('vert', 'academy')),
  add column if not exists kind text not null default 'program'
    check (kind in ('program', 'course'));
