-- Build 6b follow-up: brings a saved_paths table created from the first draft
-- (no checks, no index, no updated_at trigger) up to the schema in
-- 20261007_saved_paths.sql. Safe to run more than once.
--
-- scripts/verify-path-isolation.ts found the gap on Oct 7, 2026: row level
-- security already held, but a blank name was accepted and updated_at never
-- moved.

-- Rows that would break the new checks are fixed rather than rejected.
update public.saved_paths set name = 'Untitled path' where length(trim(name)) = 0;
update public.saved_paths set name = left(name, 120) where length(trim(name)) > 120;

alter table public.saved_paths
  drop constraint if exists saved_paths_name_len,
  add constraint saved_paths_name_len
    check (length(trim(name)) between 1 and 120);

alter table public.saved_paths
  drop constraint if exists saved_paths_selection_obj,
  add constraint saved_paths_selection_obj
    check (jsonb_typeof(selection) = 'object');

create index if not exists saved_paths_user_id on public.saved_paths (user_id);

-- Same owner-only rule, now limited to signed-in users and with auth.uid()
-- evaluated once per query instead of once per row.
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
