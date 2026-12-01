-- Address Supabase security advisor warnings on 0001_init.

-- Pin search_path so the function can't be hijacked by objects in another schema.
alter function public.touch_updated_at() set search_path = public;

-- Trigger-only functions: no reason to expose them as /rest/v1/rpc endpoints.
-- Triggers still fire; EXECUTE is checked when the trigger is created, not when it runs.
revoke execute on function public.handle_new_user()     from public, anon, authenticated;
revoke execute on function public.prevent_role_change() from public, anon, authenticated;

-- current_user_role() is intentionally left executable: the RLS policies call it
-- as the requesting role, and it only returns the caller's own role.
