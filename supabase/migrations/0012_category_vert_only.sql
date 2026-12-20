-- LOWER / UPPER body only describes Vert (physical training). Academy programs
-- and courses (basketball skills) have no category: optional, but required for
-- Vert and not allowed for Academy.
alter table public.programs
  alter column type_of_content drop not null;

alter table public.programs
  add constraint programs_category_by_line check (
    (line = 'vert' and type_of_content is not null)
    or (line = 'academy' and type_of_content is null)
  );
