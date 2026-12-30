-- Solo vincula cuentas verificadas a un perfil activo y libre del propio equipo.
-- El alta pública en Auth no concede ningún permiso. Las reasignaciones se gestionan por separado.
begin;
create schema if not exists risk_accounts;
revoke all on schema risk_accounts from public, anon, authenticated;
grant usage on schema risk_accounts to authenticated;

create or replace function risk_accounts.link_analyst(p_email text, p_role text, p_catalog text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  admin_id uuid := auth.uid();
  target uuid;
  roster jsonb;
begin
  if admin_id is null or p_role is null or p_role not in ('risk','research') or
     not exists(select from public.risk_access where user_id=admin_id and workspace_owner=admin_id and role='admin') then
    raise exception 'Sin permiso para vincular esta cuenta.' using errcode='42501';
  end if;
  select payload->(case when p_role='risk' then 'people' else 'researchers' end)
    into roster from public.risk_workspace where owner_id=admin_id for update;
  if not found or not exists(select from jsonb_array_elements(roster) entry
      where entry->>'id'=p_catalog and entry->>'active'='true') then
    raise exception 'Elige una persona activa del catálogo.' using errcode='P0001';
  end if;
  select id into target from auth.users
    where lower(email)=lower(btrim(p_email)) and email_confirmed_at is not null and deleted_at is null
      and (banned_until is null or banned_until<=now()) and not is_anonymous and not is_sso_user;
  if target is null or exists(select from public.risk_access where user_id=target or
     (workspace_owner=admin_id and role=p_role and catalog_id=p_catalog)) then
    raise exception 'Revisa la verificación del correo y si la cuenta o el perfil ya tienen un vínculo.' using errcode='P0001';
  end if;
  insert into public.risk_access(user_id,workspace_owner,role,catalog_id) values(target,admin_id,p_role,p_catalog);
end;
$$;
revoke all on function risk_accounts.link_analyst(text,text,text) from public,anon,authenticated;
grant execute on function risk_accounts.link_analyst(text,text,text) to authenticated;

create or replace function public.risk_link_analyst(p_email text,p_role text,p_catalog text)
returns void language sql security invoker set search_path = '' as $$
  select risk_accounts.link_analyst(p_email,p_role,p_catalog);
$$;
revoke all on function public.risk_link_analyst(text,text,text) from public,anon,authenticated;
grant execute on function public.risk_link_analyst(text,text,text) to authenticated;
commit;
