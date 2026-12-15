-- Programs can be listed in Explore before they launch ("Próximamente"). The app
-- shows a coming-soon program as a disabled card and never opens it.
alter table public.programs
  add column if not exists status text not null default 'available'
    check (status in ('available', 'coming-soon'));
