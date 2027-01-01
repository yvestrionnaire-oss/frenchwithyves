-- Remove a user's profile automatically when the user is deleted.
--
-- public.profiles had NO foreign key to auth.users, so deleting a user (e.g. a
-- duplicate/typo signup, as happened with Benjamin Mead's bmead0720@gmal.com)
-- left the profile row behind as a ghost in the teacher's Students list. Add the
-- missing FK with ON DELETE CASCADE so the profile is removed together with its
-- auth user. (public.user_roles already references auth.users ON DELETE CASCADE.)
--
-- Safe to add: verified 0 orphaned profiles (every profile.id has a matching
-- auth.users row) before creating the constraint.

alter table public.profiles
  drop constraint if exists profiles_id_fkey;

alter table public.profiles
  add constraint profiles_id_fkey
  foreign key (id) references auth.users(id) on delete cascade;
