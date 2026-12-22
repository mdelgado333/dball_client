-- One row of settings the app reads at launch. min_ios_version is the oldest
-- app version still allowed to run: older installs show an "update the app"
-- screen. Raise it when a release changes what an old build would sell or show
-- wrongly (for example, the day Academy goes on sale).
create table if not exists public.app_config (
  id boolean primary key default true check (id),
  min_ios_version text not null default '1.0.0' check (min_ios_version ~ '^\d+(\.\d+){0,2}$'),
  updated_at timestamptz not null default now()
);

insert into public.app_config (id) values (true) on conflict (id) do nothing;

alter table public.app_config enable row level security;

drop policy if exists "app config is readable" on public.app_config;
create policy "app config is readable" on public.app_config for select using (true);

grant select on public.app_config to anon, authenticated;
