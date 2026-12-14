-- Phase 2: project_content (decisions / notes / links) under work.ideas projects.
-- Access only via SECURITY DEFINER RPCs — no direct table grants to anon/authenticated.

create table if not exists work.project_content (
  id text primary key,
  project_id text not null references work.ideas (id) on delete cascade,
  content_type text not null
    check (content_type in ('decision', 'note', 'link')),
  title text,
  content text,
  url text,
  created_by_user_id text not null references work.app_users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_content_project_id_idx
  on work.project_content (project_id);

create index if not exists project_content_project_type_idx
  on work.project_content (project_id, content_type);

create index if not exists project_content_created_at_idx
  on work.project_content (created_at);

drop trigger if exists project_content_set_updated_at on work.project_content;
create trigger project_content_set_updated_at
  before update on work.project_content
  for each row execute function work.set_updated_at();

alter table work.project_content enable row level security;

revoke all on table work.project_content from anon, authenticated, public;

-- ── Authorization helpers (mirror idea visibility / update_idea_for_session) ──

create or replace function work.can_view_project_idea(
  p_project work.ideas,
  p_user_id text,
  p_level text
)
returns boolean
language sql
stable
set search_path = work
as $$
  select
    p_user_id is not null
    and (
      p_project.created_by_user_id = p_user_id
      or work.is_idea_assignee(p_project, p_user_id)
      or (
        coalesce(p_project.visibility, 'team') <> 'master_private'
        and (
          p_level in ('manager', 'master')
          or (p_level = 'member' and coalesce(p_project.visibility, 'team') = 'team')
        )
      )
    );
$$;

create or replace function work.can_edit_project_idea(
  p_project work.ideas,
  p_user_id text,
  p_level text
)
returns boolean
language plpgsql
stable
set search_path = work
as $$
begin
  if p_user_id is null or p_level is null then
    return false;
  end if;

  -- Same rules as update_idea_for_session
  if p_level = 'manager' or p_level = 'master' then
    if coalesce(p_project.visibility, 'team') = 'master_private'
       and p_project.created_by_user_id <> p_user_id
       and p_level <> 'master' then
      return false;
    end if;
    if p_level = 'master'
       and coalesce(p_project.visibility, 'team') = 'master_private'
       and p_project.created_by_user_id <> p_user_id then
      return false;
    end if;
    return true;
  end if;

  if p_project.created_by_user_id = p_user_id
     or work.is_idea_assignee(p_project, p_user_id) then
    return true;
  end if;

  return false;
end;
$$;

-- ── list ────────────────────────────────────────────────────────────────────

create or replace function work.list_project_content_for_session(
  p_user_id text,
  p_project_id text
)
returns setof work.project_content
language plpgsql
security definer
set search_path = work
as $$
declare
  v_uid text;
  v_level text;
  v_project work.ideas;
begin
  v_uid := coalesce(work.current_app_user_id(), nullif(trim(p_user_id), ''));
  if v_uid is null then
    raise exception 'user required';
  end if;

  select access_level into v_level
  from work.app_users
  where id = v_uid and active = true;

  if v_level is null then
    raise exception 'user not found';
  end if;

  select * into v_project from work.ideas where id = nullif(trim(p_project_id), '');
  if not found then
    raise exception 'project not found';
  end if;

  if coalesce(v_project.idea_kind, 'standard') <> 'project' then
    raise exception 'not a project';
  end if;

  if not work.can_view_project_idea(v_project, v_uid, v_level) then
    raise exception 'not allowed to view project content';
  end if;

  return query
  select c.*
  from work.project_content c
  where c.project_id = v_project.id
  order by c.created_at desc;
end;
$$;

-- ── insert ──────────────────────────────────────────────────────────────────

create or replace function work.insert_project_content_for_session(
  p_user_id text,
  p_row jsonb
)
returns work.project_content
language plpgsql
security definer
set search_path = work
as $$
declare
  v_uid text;
  v_level text;
  v_project work.ideas;
  v_type text;
  v_title text;
  v_content text;
  v_url text;
  v_id text;
  v_row work.project_content;
begin
  v_uid := coalesce(work.current_app_user_id(), nullif(trim(p_user_id), ''));
  if v_uid is null then
    raise exception 'user required';
  end if;

  select access_level into v_level
  from work.app_users
  where id = v_uid and active = true;

  if v_level is null then
    raise exception 'user not found';
  end if;

  select * into v_project
  from work.ideas
  where id = nullif(trim(p_row->>'project_id'), '');
  if not found then
    raise exception 'project not found';
  end if;

  if coalesce(v_project.idea_kind, 'standard') <> 'project' then
    raise exception 'not a project';
  end if;

  if not work.can_edit_project_idea(v_project, v_uid, v_level) then
    raise exception 'not allowed to edit project content';
  end if;

  v_type := nullif(trim(p_row->>'content_type'), '');
  if v_type is null or v_type not in ('decision', 'note', 'link') then
    raise exception 'invalid content_type';
  end if;

  v_title := nullif(trim(p_row->>'title'), '');
  v_content := nullif(trim(p_row->>'content'), '');
  v_url := nullif(trim(p_row->>'url'), '');

  if v_type in ('decision', 'note') and v_content is null then
    raise exception 'content required';
  end if;

  if v_type = 'link' and (v_title is null or v_url is null) then
    raise exception 'title and url required';
  end if;

  v_id := coalesce(nullif(trim(p_row->>'id'), ''), 'pc-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));

  insert into work.project_content (
    id, project_id, content_type, title, content, url, created_by_user_id
  ) values (
    v_id,
    v_project.id,
    v_type,
    v_title,
    v_content,
    v_url,
    v_uid
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- ── update ──────────────────────────────────────────────────────────────────

create or replace function work.update_project_content_for_session(
  p_user_id text,
  p_id text,
  p_patch jsonb
)
returns work.project_content
language plpgsql
security definer
set search_path = work
as $$
declare
  v_uid text;
  v_level text;
  v_existing work.project_content;
  v_project work.ideas;
  v_title text;
  v_content text;
  v_url text;
  v_row work.project_content;
begin
  v_uid := coalesce(work.current_app_user_id(), nullif(trim(p_user_id), ''));
  if v_uid is null then
    raise exception 'user required';
  end if;

  select access_level into v_level
  from work.app_users
  where id = v_uid and active = true;

  if v_level is null then
    raise exception 'user not found';
  end if;

  select * into v_existing
  from work.project_content
  where id = nullif(trim(p_id), '');
  if not found then
    raise exception 'content not found';
  end if;

  select * into v_project from work.ideas where id = v_existing.project_id;
  if not found then
    raise exception 'project not found';
  end if;

  if coalesce(v_project.idea_kind, 'standard') <> 'project' then
    raise exception 'not a project';
  end if;

  if not work.can_edit_project_idea(v_project, v_uid, v_level) then
    raise exception 'not allowed to edit project content';
  end if;

  -- project_id and created_by_user_id are immutable (never taken from patch)
  v_title := case
    when p_patch ? 'title' then nullif(trim(p_patch->>'title'), '')
    else v_existing.title
  end;
  v_content := case
    when p_patch ? 'content' then nullif(trim(p_patch->>'content'), '')
    else v_existing.content
  end;
  v_url := case
    when p_patch ? 'url' then nullif(trim(p_patch->>'url'), '')
    else v_existing.url
  end;

  if v_existing.content_type in ('decision', 'note') and v_content is null then
    raise exception 'content required';
  end if;

  if v_existing.content_type = 'link' and (v_title is null or v_url is null) then
    raise exception 'title and url required';
  end if;

  update work.project_content c
  set
    title = v_title,
    content = v_content,
    url = v_url
  where c.id = v_existing.id
  returning * into v_row;

  return v_row;
end;
$$;

-- ── delete ──────────────────────────────────────────────────────────────────

create or replace function work.delete_project_content_for_session(
  p_user_id text,
  p_id text
)
returns void
language plpgsql
security definer
set search_path = work
as $$
declare
  v_uid text;
  v_level text;
  v_existing work.project_content;
  v_project work.ideas;
begin
  v_uid := coalesce(work.current_app_user_id(), nullif(trim(p_user_id), ''));
  if v_uid is null then
    raise exception 'user required';
  end if;

  select access_level into v_level
  from work.app_users
  where id = v_uid and active = true;

  if v_level is null then
    raise exception 'user not found';
  end if;

  select * into v_existing
  from work.project_content
  where id = nullif(trim(p_id), '');
  if not found then
    raise exception 'content not found';
  end if;

  select * into v_project from work.ideas where id = v_existing.project_id;
  if not found then
    raise exception 'project not found';
  end if;

  if coalesce(v_project.idea_kind, 'standard') <> 'project' then
    raise exception 'not a project';
  end if;

  if not work.can_edit_project_idea(v_project, v_uid, v_level) then
    raise exception 'not allowed to edit project content';
  end if;

  delete from work.project_content where id = v_existing.id;
end;
$$;

revoke all on function work.can_view_project_idea(work.ideas, text, text) from public;
revoke all on function work.can_edit_project_idea(work.ideas, text, text) from public;

revoke all on function work.list_project_content_for_session(text, text) from public;
revoke all on function work.insert_project_content_for_session(text, jsonb) from public;
revoke all on function work.update_project_content_for_session(text, text, jsonb) from public;
revoke all on function work.delete_project_content_for_session(text, text) from public;

grant execute on function work.list_project_content_for_session(text, text) to anon, authenticated;
grant execute on function work.insert_project_content_for_session(text, jsonb) to anon, authenticated;
grant execute on function work.update_project_content_for_session(text, text, jsonb) to anon, authenticated;
grant execute on function work.delete_project_content_for_session(text, text) to anon, authenticated;
