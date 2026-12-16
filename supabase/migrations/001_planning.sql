begin;
-- Serialize changes to each owner's tree. Existing JSON documents stay intact.
create or replace function public.waqti_tree_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare parent text := nullif(new.data->>'parentId','');
begin
  if new.deleted or parent is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,0));
  if exists (
    with recursive ancestors(id) as (
      select parent
      union
      select p.data->>'parentId' from public.projects p join ancestors a on a.id=p.id
      where p.user_id=new.user_id and not p.deleted
    ) select 1 from ancestors where id=new.id
  ) then raise exception 'Circular project hierarchy' using errcode='23514'; end if;
  return new;
end $$;
drop trigger if exists waqti_tree on public.projects;
create trigger waqti_tree before insert or update on public.projects
for each row execute function public.waqti_tree_guard();

-- Keep the original raw reporting API available for legacy consumers.
create or replace view public.waqti_ledger with (security_invoker=true) as
with raw as (
  select user_id,id,data->>'id' task_id,data->>'pid' project_id,
    case when data->>'s' ~ '^[0-9]{1,15}$' then (data->>'s')::bigint end s,
    case when data->>'e' ~ '^[0-9]{1,15}$' then (data->>'e')::bigint end e
  from public.sessions where not deleted
), clipped as (
  select user_id,id,task_id,project_id,e,
    greatest(s,max(e) over(partition by user_id order by s,id collate "C"
      rows between unbounded preceding and 1 preceding)) s
  from raw where e>s
)
select user_id,id,task_id,project_id,s,e from clipped where e>s;
commit;
