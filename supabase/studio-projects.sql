create table if not exists public.studio_project_history (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.studio_project_history enable row level security;
revoke all on public.studio_project_history from anon, authenticated;
grant select, insert on public.studio_project_history to service_role;

insert into public.studio_project_history(user_id)
select distinct user_id from public.subliminal_projects
where metadata->>'importSource' is distinct from 'upload'
on conflict do nothing;

revoke insert, update, delete on public.subliminal_projects from anon, authenticated;

create or replace function public.save_studio_project(
  p_user_id uuid, p_has_pro boolean, p_project_id uuid, p_title text, p_intention text, p_metadata jsonb
) returns jsonb language plpgsql set search_path = '' as $$
declare
  project public.subliminal_projects;
  claimed uuid;
begin
  if p_project_id is null then
    insert into public.studio_project_history(user_id) values (p_user_id)
    on conflict do nothing returning user_id into claimed;
    if not p_has_pro and claimed is null then
      raise exception 'studio_creation_limit';
    end if;
    insert into public.subliminal_projects(user_id, title, intention, status, metadata)
    values (p_user_id, p_title, p_intention, 'ready', p_metadata) returning * into project;
  else
    if not p_has_pro then raise exception 'studio_pro_required'; end if;
    update public.subliminal_projects
    set title = p_title, intention = p_intention, status = 'ready', metadata = p_metadata, updated_at = now()
    where id = p_project_id and user_id = p_user_id
      and metadata->>'importSource' is distinct from 'upload' returning * into project;
    if not found then raise exception 'studio_project_not_found'; end if;
  end if;
  return jsonb_build_object('project', to_jsonb(project));
end;
$$;

revoke all on function public.save_studio_project(uuid, boolean, uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_studio_project(uuid, boolean, uuid, text, text, jsonb) to service_role;
