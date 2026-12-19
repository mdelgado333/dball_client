-- Program card extras from the Figma V2 Explore design:
--   badge        the small tag on an available card's image, e.g. HOME / GYM
--   launch_hint  optional line under a coming-soon card, e.g. "Disponible en enero"
alter table public.programs
  add column if not exists badge text,
  add column if not exists launch_hint text;
