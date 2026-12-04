-- In-app account deletion (App Store guideline 5.1.1(v)).
--
-- Called by the signed-in user as rpc('delete_my_account'). Deletes their
-- auth.users row; everything keyed to it goes with it through ON DELETE CASCADE
-- (profiles today; progress tables must reference auth.users the same way).
--
-- Subscriptions are billed by Apple / Google and are NOT cancelled here: the
-- app tells the user to cancel in the store before deleting.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
