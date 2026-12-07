-- Build 6b: saved paths. Run in the Supabase SQL editor; safe to run again.
-- A table created from an earlier draft of this file is brought up to date by
-- 20261007b_saved_paths_hardening.sql.
--
-- One row per saved path. The browser reads and writes it directly with the
-- publishable key and the user's session; row level security is what keeps
-- each user to their own rows, so the policy below is the security boundary.

create table if not exists public.saved_paths (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null
    constraint saved_paths_name_len check (length(trim(name)) between 1 and 120),
  -- The job + place, program and study choices (src/lib/paths.ts).
  selection  jsonb not null
    constraint saved_paths_selection_obj check (jsonb_typeof(selection) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists saved_paths_user_id on public.saved_paths (user_id);

alter table public.saved_paths enable row level security;

-- Signed-in users only, and only their own rows. (select auth.uid()) is
-- evaluated once per query rather than once per row.
drop policy if exists "users manage own paths" on public.saved_paths;
create policy "users manage own paths"
  on public.saved_paths for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists saved_paths_touch on public.saved_paths;
create trigger saved_paths_touch
  before update on public.saved_paths
  for each row execute function public.touch_updated_at();
