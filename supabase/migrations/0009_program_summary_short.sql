-- A shorter card summary for small phones, where the Explore card fits two lines
-- (~50 characters) instead of three. Optional: without it the card uses summary.
alter table public.programs
  add column if not exists summary_short text;
