-- Phase 3: hierarchy validation (max depth 3 under Project, no cycles).
-- Invariant enforced by BEFORE trigger on work.ideas; RPCs also call the same helpers.
-- UPDATE of parent_id/idea_kind also validates the whole subtree (descendants).
-- Also harden insert_idea_for_session: require existing active app user.

-- ── Helpers ───────────────────────────────────────────────────────────────

create or replace function work.would_create_idea_parent_cycle(
  p_idea_id text,
  p_parent_id text
)
returns boolean
language plpgsql
stable
set search_path = work
as $$
declare
  v_cur text;
  v_seen text[] := array[]::text[];
begin
  if p_parent_id is null then
    return false;
  end if;
  if p_idea_id is not null and p_parent_id = p_idea_id then
    return true;
  end if;

  v_cur := p_parent_id;
  while v_cur is not null loop
    if p_idea_id is not null and v_cur = p_idea_id then
      return true;
    end if;
    if v_cur = any(v_seen) then
      return true;
    end if;
    v_seen := array_append(v_seen, v_cur);
    select parent_id into v_cur from work.ideas where id = v_cur;
  end loop;

  return false;
end;
$$;

create or replace function work.idea_chain_depth_under_root(
  p_parent_id text
)
returns integer
language plpgsql
stable
set search_path = work
as $$
declare
  v_cur text := p_parent_id;
  v_depth int := 0;
  v_seen text[] := array[]::text[];
begin
  if p_parent_id is null then
    return 0;
  end if;

  while v_cur is not null loop
    if v_cur = any(v_seen) then
      raise exception 'idea hierarchy cycle detected';
    end if;
    v_seen := array_append(v_seen, v_cur);
    v_depth := v_depth + 1;
    if v_depth > 8 then
      raise exception 'idea hierarchy too deep';
    end if;
    select parent_id into v_cur from work.ideas where id = v_cur;
  end loop;

  return v_depth;
end;
$$;

create or replace function work.validate_idea_parent(
  p_idea_id text,
  p_parent_id text,
  p_idea_kind text
)
returns void
language plpgsql
stable
set search_path = work
as $$
declare
  v_kind text := coalesce(nullif(trim(p_idea_kind), ''), 'standard');
  v_parent work.ideas;
  v_root work.ideas;
  v_cur text;
  v_seen text[] := array[]::text[];
  v_depth_from_root int;
begin
  -- project / container must be roots
  if v_kind in ('project', 'container') and p_parent_id is not null then
    raise exception 'project/container cannot have a parent';
  end if;

  if p_parent_id is null then
    return;
  end if;

  -- only standard may be a child (mirrors ideas_sub_not_container)
  if v_kind <> 'standard' then
    raise exception 'only standard ideas may have a parent';
  end if;

  if work.would_create_idea_parent_cycle(p_idea_id, p_parent_id) then
    raise exception 'idea parent cycle not allowed';
  end if;

  select * into v_parent from work.ideas where id = p_parent_id;
  if not found then
    raise exception 'parent idea not found';
  end if;

  -- find root of parent chain
  v_cur := p_parent_id;
  while v_cur is not null loop
    if v_cur = any(v_seen) then
      raise exception 'idea parent cycle not allowed';
    end if;
    v_seen := array_append(v_seen, v_cur);
    select * into v_root from work.ideas where id = v_cur;
    if not found then
      raise exception 'parent idea not found';
    end if;
    exit when v_root.parent_id is null;
    v_cur := v_root.parent_id;
  end loop;

  v_depth_from_root := work.idea_chain_depth_under_root(p_parent_id);
  -- child depth = ancestors count (parent chain length)

  if coalesce(v_root.idea_kind, 'standard') = 'project' then
    -- Project(0) → Task(1) → Sub Task(2). Reject depth > 2 for the new child.
    if v_depth_from_root > 2 then
      raise exception 'project hierarchy max depth is 3 levels';
    end if;
    if v_depth_from_root = 2 and coalesce(v_parent.idea_kind, 'standard') <> 'standard' then
      raise exception 'invalid project hierarchy parent';
    end if;
    return;
  end if;

  if coalesce(v_root.idea_kind, 'standard') = 'container' then
    -- Container stays depth 1 only
    if v_depth_from_root > 1 then
      raise exception 'container hierarchy max depth is 2 levels';
    end if;
    if coalesce(v_parent.idea_kind, 'standard') <> 'container' then
      raise exception 'container child parent must be the container';
    end if;
    return;
  end if;

  -- Root standard (not project/container) cannot gain children via hierarchy rules
  raise exception 'standard root cannot be a parent in hierarchy';
end;
$$;

-- After parent_id / idea_kind change, every descendant must still be legal
-- (depth/cycle under the new root). Simulated — does not update child rows.
create or replace function work.validate_idea_subtree(
  p_idea_id text,
  p_new_parent_id text,
  p_new_kind text
)
returns void
language plpgsql
stable
set search_path = work
as $$
declare
  v_kind text := coalesce(nullif(trim(p_new_kind), ''), 'standard');
  v_new_depth int;
  v_root_kind text;
  v_root work.ideas;
  v_cur text;
  v_seen text[] := array[]::text[];
  v_desc record;
  v_has_child boolean;
  v_abs int;
begin
  if p_idea_id is null then
    return;
  end if;

  select exists(
    select 1 from work.ideas where parent_id = p_idea_id
  ) into v_has_child;
  if not v_has_child then
    return;
  end if;

  if work.would_create_idea_parent_cycle(p_idea_id, p_new_parent_id) then
    raise exception 'idea parent cycle not allowed';
  end if;

  if p_new_parent_id is null then
    v_new_depth := 0;
    v_root_kind := v_kind;
  else
    v_new_depth := work.idea_chain_depth_under_root(p_new_parent_id);

    v_cur := p_new_parent_id;
    while v_cur is not null loop
      if v_cur = any(v_seen) then
        raise exception 'idea parent cycle not allowed';
      end if;
      v_seen := array_append(v_seen, v_cur);
      select * into v_root from work.ideas where id = v_cur;
      if not found then
        raise exception 'parent idea not found';
      end if;
      exit when v_root.parent_id is null;
      v_cur := v_root.parent_id;
    end loop;
    v_root_kind := coalesce(v_root.idea_kind, 'standard');
  end if;

  -- Changing a project/container root to standard while it still has children
  if v_root_kind = 'standard' then
    raise exception 'standard root cannot be a parent in hierarchy';
  end if;

  for v_desc in
    with recursive tree as (
      select i.id, 1 as rel_depth
      from work.ideas i
      where i.parent_id = p_idea_id
      union all
      select c.id, t.rel_depth + 1
      from work.ideas c
      join tree t on c.parent_id = t.id
      where t.rel_depth < 8
    )
    select id, rel_depth from tree
  loop
    v_abs := v_new_depth + v_desc.rel_depth;
    if v_root_kind = 'project' and v_abs > 2 then
      raise exception 'project hierarchy max depth is 3 levels';
    end if;
    if v_root_kind = 'container' and v_abs > 1 then
      raise exception 'container hierarchy max depth is 2 levels';
    end if;
  end loop;
end;
$$;

create or replace function work.ideas_validate_parent_trigger()
returns trigger
language plpgsql
set search_path = work
as $$
begin
  perform work.validate_idea_parent(
    new.id,
    new.parent_id,
    coalesce(new.idea_kind, 'standard')
  );
  -- INSERT has no descendants; subtree check is for UPDATE of parent/kind
  if tg_op = 'UPDATE' then
    perform work.validate_idea_subtree(
      new.id,
      new.parent_id,
      coalesce(new.idea_kind, 'standard')
    );
  end if;
  return new;
end;
$$;

drop trigger if exists ideas_validate_parent on work.ideas;
create trigger ideas_validate_parent
  before insert or update of parent_id, idea_kind
  on work.ideas
  for each row
  execute function work.ideas_validate_parent_trigger();

-- ── insert_idea_for_session: active user check + hierarchy via trigger ────

create or replace function work.insert_idea_for_session(
  p_user_id text,
  p_idea jsonb
)
returns work.ideas
language plpgsql
security definer
set search_path = work
as $$
declare
  v_uid text;
  v_level text;
  v_row work.ideas;
  v_kind text;
  v_parent_id text;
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

  v_kind := coalesce(p_idea->>'idea_kind', 'standard');
  v_parent_id := nullif(p_idea->>'parent_id', '');

  perform work.validate_idea_parent(
    p_idea->>'id',
    v_parent_id,
    v_kind
  );

  insert into work.ideas (
    id, external_id, title, description, category, department, idea_source,
    priority, workflow_status, created_at, target_start_date, planned_date,
    send_to_maybe_inbox, sent_to_execution, sent_to_execution_at,
    check_cadence, last_checked_at,
    created_by_user_id, guest_session_id,
    author_name, author_role, author_initials, tags, goals, attachments,
    progress, progress_step, concept_image_url, idea_kind, parent_id,
    assignee_user_id, assignee_user_ids, assignee_group_ids, visibility,
    cancel_reason, cancelled_at
  )
  values (
    p_idea->>'id',
    p_idea->>'external_id',
    p_idea->>'title',
    p_idea->>'description',
    p_idea->>'category',
    coalesce(p_idea->>'department', ''),
    coalesce(nullif(p_idea->>'idea_source', ''), 'mitamim'),
    coalesce(p_idea->>'priority', 'medium'),
    coalesce(p_idea->>'workflow_status', 'pending'),
    coalesce((p_idea->>'created_at')::date, current_date),
    coalesce((p_idea->>'target_start_date')::date, current_date),
    case when p_idea ? 'planned_date' then nullif(p_idea->>'planned_date', '')::date else null end,
    coalesce((p_idea->>'send_to_maybe_inbox')::boolean, false),
    coalesce((p_idea->>'sent_to_execution')::boolean, false),
    case when p_idea ? 'sent_to_execution_at' then nullif(p_idea->>'sent_to_execution_at', '')::timestamptz else null end,
    nullif(p_idea->>'check_cadence', ''),
    case when p_idea ? 'last_checked_at' then nullif(p_idea->>'last_checked_at', '')::date else null end,
    coalesce(nullif(p_idea->>'created_by_user_id', ''), v_uid),
    nullif(p_idea->>'guest_session_id', ''),
    coalesce(p_idea->>'author_name', ''),
    coalesce(p_idea->>'author_role', ''),
    coalesce(p_idea->>'author_initials', ''),
    coalesce(p_idea->'tags', '[]'::jsonb),
    coalesce(p_idea->'goals', '[]'::jsonb),
    coalesce(p_idea->'attachments', '[]'::jsonb),
    coalesce((p_idea->>'progress')::integer, 0),
    coalesce(p_idea->>'progress_step', ''),
    nullif(p_idea->>'concept_image_url', ''),
    v_kind,
    v_parent_id,
    nullif(p_idea->>'assignee_user_id', ''),
    coalesce(
      (select array_agg(x) from jsonb_array_elements_text(coalesce(p_idea->'assignee_user_ids', '[]'::jsonb)) t(x)),
      '{}'::text[]
    ),
    coalesce(
      (select array_agg(x) from jsonb_array_elements_text(coalesce(p_idea->'assignee_group_ids', '[]'::jsonb)) t(x)),
      '{}'::text[]
    ),
    coalesce(p_idea->>'visibility', 'team'),
    nullif(p_idea->>'cancel_reason', ''),
    case when p_idea ? 'cancelled_at' then nullif(p_idea->>'cancelled_at', '')::timestamptz else null end
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- ── update_idea_for_session: keep auth rules + explicit hierarchy validate ─

create or replace function work.update_idea_for_session(
  p_user_id text,
  p_idea_id text,
  p_patch jsonb
)
returns work.ideas
language plpgsql
security definer
set search_path = work
as $$
declare
  v_uid text;
  v_level text;
  v_row work.ideas;
  v_next_kind text;
  v_next_parent text;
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

  select * into v_row from work.ideas where id = p_idea_id;
  if not found then
    raise exception 'idea not found';
  end if;

  if v_level = 'manager' or v_level = 'master' then
    if coalesce(v_row.visibility, 'team') = 'master_private'
       and v_row.created_by_user_id <> v_uid
       and v_level <> 'master' then
      raise exception 'not allowed to update idea';
    end if;
    if v_level = 'master'
       and coalesce(v_row.visibility, 'team') = 'master_private'
       and v_row.created_by_user_id <> v_uid then
      raise exception 'not allowed to update idea';
    end if;
  elsif v_row.created_by_user_id <> v_uid
        and not work.is_idea_assignee(v_row, v_uid) then
    raise exception 'not allowed to update idea';
  end if;

  v_next_kind := coalesce(p_patch->>'idea_kind', v_row.idea_kind);
  v_next_parent := case
    when p_patch ? 'parent_id' then nullif(p_patch->>'parent_id', '')
    else v_row.parent_id
  end;

  if (p_patch ? 'parent_id') or (p_patch ? 'idea_kind') then
    perform work.validate_idea_parent(p_idea_id, v_next_parent, v_next_kind);
    perform work.validate_idea_subtree(p_idea_id, v_next_parent, v_next_kind);
  end if;

  update work.ideas i set
    external_id = coalesce(p_patch->>'external_id', i.external_id),
    title = coalesce(p_patch->>'title', i.title),
    description = coalesce(p_patch->>'description', i.description),
    category = coalesce(p_patch->>'category', i.category),
    department = coalesce(p_patch->>'department', i.department),
    idea_source = coalesce(nullif(p_patch->>'idea_source', ''), i.idea_source),
    priority = coalesce(p_patch->>'priority', i.priority),
    workflow_status = coalesce(p_patch->>'workflow_status', i.workflow_status),
    created_at = coalesce((p_patch->>'created_at')::date, i.created_at),
    target_start_date = coalesce((p_patch->>'target_start_date')::date, i.target_start_date),
    planned_date = case
      when p_patch ? 'planned_date' then nullif(p_patch->>'planned_date', '')::date
      else i.planned_date
    end,
    send_to_maybe_inbox = coalesce((p_patch->>'send_to_maybe_inbox')::boolean, i.send_to_maybe_inbox),
    sent_to_execution = coalesce((p_patch->>'sent_to_execution')::boolean, i.sent_to_execution),
    sent_to_execution_at = case
      when p_patch ? 'sent_to_execution_at' then nullif(p_patch->>'sent_to_execution_at', '')::timestamptz
      else i.sent_to_execution_at
    end,
    check_cadence = case
      when p_patch ? 'check_cadence' then nullif(p_patch->>'check_cadence', '')
      else i.check_cadence
    end,
    last_checked_at = case
      when p_patch ? 'last_checked_at' then nullif(p_patch->>'last_checked_at', '')::date
      else i.last_checked_at
    end,
    author_name = coalesce(p_patch->>'author_name', i.author_name),
    author_role = coalesce(p_patch->>'author_role', i.author_role),
    author_initials = coalesce(p_patch->>'author_initials', i.author_initials),
    tags = coalesce(p_patch->'tags', i.tags),
    goals = coalesce(p_patch->'goals', i.goals),
    attachments = coalesce(p_patch->'attachments', i.attachments),
    progress = coalesce((p_patch->>'progress')::integer, i.progress),
    progress_step = coalesce(p_patch->>'progress_step', i.progress_step),
    concept_image_url = case
      when p_patch ? 'concept_image_url' then nullif(p_patch->>'concept_image_url', '')
      else i.concept_image_url
    end,
    idea_kind = coalesce(p_patch->>'idea_kind', i.idea_kind),
    parent_id = case
      when p_patch ? 'parent_id' then nullif(p_patch->>'parent_id', '')
      else i.parent_id
    end,
    assignee_user_id = case
      when p_patch ? 'assignee_user_id' then nullif(p_patch->>'assignee_user_id', '')
      else i.assignee_user_id
    end,
    assignee_user_ids = case
      when p_patch ? 'assignee_user_ids' then coalesce(
        (select array_agg(x) from jsonb_array_elements_text(p_patch->'assignee_user_ids') t(x)),
        '{}'::text[]
      )
      else i.assignee_user_ids
    end,
    assignee_group_ids = case
      when p_patch ? 'assignee_group_ids' then coalesce(
        (select array_agg(x) from jsonb_array_elements_text(p_patch->'assignee_group_ids') t(x)),
        '{}'::text[]
      )
      else i.assignee_group_ids
    end,
    visibility = coalesce(p_patch->>'visibility', i.visibility),
    cancel_reason = case
      when p_patch ? 'cancel_reason' then nullif(p_patch->>'cancel_reason', '')
      else i.cancel_reason
    end,
    cancelled_at = case
      when p_patch ? 'cancelled_at' then nullif(p_patch->>'cancelled_at', '')::timestamptz
      else i.cancelled_at
    end
  where i.id = p_idea_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function work.would_create_idea_parent_cycle(text, text)
from public, anon, authenticated;

revoke all on function work.idea_chain_depth_under_root(text)
from public, anon, authenticated;

revoke all on function work.validate_idea_parent(text, text, text)
from public, anon, authenticated;

revoke all on function work.validate_idea_subtree(text, text, text)
from public, anon, authenticated;

revoke all on function work.ideas_validate_parent_trigger()
from public, anon, authenticated;

revoke all on function work.insert_idea_for_session(text, jsonb) from public;
grant execute on function work.insert_idea_for_session(text, jsonb)
to anon, authenticated;

revoke all on function work.update_idea_for_session(text, text, jsonb) from public;
grant execute on function work.update_idea_for_session(text, text, jsonb)
to anon, authenticated;
