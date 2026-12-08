-- English Desk: private progress + optional private delivery for verified learners.
-- Apply once through Supabase migrations or SQL Editor on the intended project.
begin;

create schema if not exists english_desk_private;
revoke all on schema english_desk_private from public, anon, authenticated;
grant usage on schema english_desk_private to authenticated;

create or replace function english_desk_private.has_verified_email()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from auth.users as u
     where u.id = auth.uid()
       and nullif(u.email, '') is not null
       and u.email_confirmed_at is not null
  );
$$;
revoke all on function english_desk_private.has_verified_email() from public, anon, authenticated;
grant execute on function english_desk_private.has_verified_email() to authenticated;

-- The app's complete private state is one versioned document per learner.
-- Auth manages credentials, verification, and recovery; no extra copies of emails.
create table if not exists public.learner_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.learner_state enable row level security;
revoke all on table public.learner_state from public, anon, authenticated;
grant select on table public.learner_state to authenticated;

drop policy if exists learner_state_read_own_verified on public.learner_state;
create policy learner_state_read_own_verified on public.learner_state
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (select english_desk_private.has_verified_email())
  );

-- Updates always bind to the current user. No client-supplied user ID.
-- Expected revision 0 creates the row IF absent. Other revisions only update
-- the matching row. Return SQLSTATE 40001 for a stale/conflicting write.
create or replace function public.save_learner_state(
  p_state jsonb,
  p_expected_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  saved public.learner_state%rowtype;
begin
  if caller_id is null or not english_desk_private.has_verified_email() then
    raise exception 'Verified email required' using errcode = '42501';
  end if;

  if p_expected_revision is null or p_expected_revision < 0
     or jsonb_typeof(p_state) is distinct from 'object'
     or octet_length(p_state::text) > 2097152
     or jsonb_typeof(p_state->'name') is distinct from 'string'
     or char_length(p_state->>'name') > 200
     or jsonb_typeof(p_state->'level') is distinct from 'string'
     or (p_state->>'level') not in ('A1', 'A2', 'B1')
     or jsonb_typeof(p_state->'adaptive') is distinct from 'boolean'
     or jsonb_typeof(p_state->'sessions') is distinct from 'object'
     or jsonb_typeof(p_state->'results') is distinct from 'array'
     or jsonb_typeof(p_state->'errors') is distinct from 'object'
     or jsonb_typeof(p_state->'saved') is distinct from 'object'
     or jsonb_typeof(p_state->'custom') is distinct from 'array'
     or p_state - array['name', 'level', 'adaptive', 'sessions', 'results', 'errors', 'saved', 'custom']::text[] <> '{}'::jsonb
  then
    raise exception 'Invalid learner state' using errcode = '22023';
  end if;

  if p_expected_revision = 0 then
    insert into public.learner_state (user_id, state)
      values (caller_id, p_state)
      on conflict (user_id) do nothing
      returning * into saved;
  else
    update public.learner_state as current_state
       set state = p_state,
           revision = current_state.revision + 1,
           updated_at = pg_catalog.clock_timestamp()
     where current_state.user_id = caller_id
       and current_state.revision = p_expected_revision
       returning * into saved;
  end if;

  if not found then
    raise exception 'Learner state revision conflict' using errcode = '40001';
  end if;

  return pg_catalog.to_jsonb(saved);
end;
$$;
revoke all on function public.save_learner_state(jsonb, bigint) from public, anon, authenticated;
grant execute on function public.save_learner_state(jsonb, bigint) to authenticated;

-- Optional asset protection using Supabase Storage. Do not expose a public
-- bucket or add a broad storage.objects policy that grants read to this bucket.
-- Admin uploads via Dashboard/CLI only. Verified accounts may download only
-- when a policy matches; short-lived signed URLs are bearer access until expiry.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-assets', 'course-assets', false, 15728640,
  array['application/json', 'application/javascript', 'text/javascript', 'audio/mpeg']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists english_desk_course_read_verified on storage.objects;
create policy english_desk_course_read_verified on storage.objects
  for select to authenticated
  using (
    bucket_id = 'course-assets'
    and (select english_desk_private.has_verified_email())
  );

-- Restrictive guard ensures another permissive Storage policy cannot accidentally
-- grant access to this bucket to anonymous or unverified accounts.
drop policy if exists english_desk_course_guard_reads_authenticated on storage.objects;
create policy english_desk_course_guard_reads_authenticated on storage.objects
  as restrictive for select to authenticated
  using (
    bucket_id <> 'course-assets'
    or (select english_desk_private.has_verified_email())
  );

drop policy if exists english_desk_course_guard_reads_anon on storage.objects;
create policy english_desk_course_guard_reads_anon on storage.objects
  as restrictive for select to anon
  using (bucket_id <> 'course-assets');

-- Preserve publishing integrity even when unrelated buckets use broad permissions.
drop policy if exists english_desk_course_guard_insert on storage.objects;
create policy english_desk_course_guard_insert on storage.objects
  as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'course-assets');

drop policy if exists english_desk_course_guard_update on storage.objects;
create policy english_desk_course_guard_update on storage.objects
  as restrictive for update to anon, authenticated
  using (bucket_id <> 'course-assets')
  with check (bucket_id <> 'course-assets');

drop policy if exists english_desk_course_guard_delete on storage.objects;
create policy english_desk_course_guard_delete on storage.objects
  as restrictive for delete to anon, authenticated
  using (bucket_id <> 'course-assets');

commit;