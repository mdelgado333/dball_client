-- The UI language the user picked in Ajustes, so it follows them to a new phone.
-- Null until they pick one (or sign in for the first time): the app then uses the
-- phone's language. Owners can already update their own profile row (0001);
-- only `role` is protected.
alter table public.profiles
  add column if not exists language text
    check (language in ('es', 'en'));
