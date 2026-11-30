-- Run after the /manage frontend is available at the deployed site.
begin;
revoke execute on function public.get_guestbook_admin(text) from public, anon, authenticated;
revoke execute on function public.admin_delete_guestbook(text, uuid) from public, anon, authenticated;
revoke execute on function public.get_rsvp_admin(text) from public, anon, authenticated;
commit;
