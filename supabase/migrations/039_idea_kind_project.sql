-- Phase 1: allow idea_kind = 'project' (separate from container).
-- Live schema: work. Does not migrate existing containers.

alter table work.ideas drop constraint ideas_idea_kind_check;

alter table work.ideas
  add constraint ideas_idea_kind_check
  check (idea_kind in ('standard', 'container', 'project'));
