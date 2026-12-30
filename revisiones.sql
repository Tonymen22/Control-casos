-- Ejecutar completo en el SQL Editor de Gestión de Riesgos. Se puede volver a ejecutar.
begin;
create schema if not exists risk_docs;
revoke all on schema risk_docs from public, anon, authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('risk-reviews','risk-reviews',false,26214400,
  array['application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public=false, file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

-- Los binarios viven exclusivamente en Storage. Un lote nunca se sobrescribe.
create table if not exists risk_docs.batches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  case_id text not null,
  sender uuid not null,
  created_at timestamptz not null default now(),
  state text not null check (state in ('staged','live','retired')),
  files jsonb not null
);
create index if not exists risk_doc_batches_owner on risk_docs.batches(owner_id,state);
create table if not exists risk_docs.reviews (
  owner_id uuid not null, case_id text not null,
  token uuid not null default gen_random_uuid(),
  batch uuid not null references risk_docs.batches,
  state text not null check (state in ('review','changes')),
  round int not null, changed_at timestamptz not null default now(),
  message text not null, office text, proposed date,
  primary key(owner_id,case_id)
);
revoke all on risk_docs.batches, risk_docs.reviews from public, anon, authenticated;

create or replace function risk_docs.can_read_case(p_owner uuid,p_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.risk_access a join public.risk_workspace w on w.owner_id=a.workspace_owner
    cross join lateral jsonb_array_elements(w.payload->'cases') c
    where a.user_id=auth.uid() and w.owner_id=p_owner and c->>'id'=p_id
      and (c->>'closed') is distinct from 'true'
      and (a.role='admin' or (a.role='risk' and c->>'person'=a.catalog_id)
           or (a.role='research' and c->>'researcher'=a.catalog_id))
  )
$$;

create or replace function risk_docs.allowed(p_path text,p_op text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from risk_docs.batches b join public.risk_access a on a.workspace_owner=b.owner_id
    where a.user_id=auth.uid() and b.id::text=split_part(p_path,'/',1)
      and b.files @> jsonb_build_array(jsonb_build_object('path',p_path))
      and case b.state
        when 'staged' then p_op in ('insert','select') and b.sender=a.user_id
          and b.created_at > now()-interval '1 hour' and risk_docs.can_read_case(b.owner_id,b.case_id)
        when 'live' then p_op='select' and risk_docs.can_read_case(b.owner_id,b.case_id)
        -- Storage necesita SELECT además de DELETE para remove().
        when 'retired' then p_op in ('select','delete') and a.role='admin'
        else false end
  )
$$;
revoke all on function risk_docs.allowed(text,text),risk_docs.can_read_case(uuid,text) from public,anon,authenticated;
grant execute on function risk_docs.allowed(text,text) to authenticated;

-- Las políticas restrictivas también limitan políticas permisivas generales preexistentes.
drop policy if exists risk_doc_insert on storage.objects;
drop policy if exists risk_doc_read on storage.objects;
drop policy if exists risk_doc_delete on storage.objects;
drop policy if exists risk_doc_guard_read on storage.objects;
drop policy if exists risk_doc_guard_insert on storage.objects;
drop policy if exists risk_doc_guard_delete on storage.objects;
drop policy if exists risk_doc_guard_update on storage.objects;
create policy risk_doc_insert on storage.objects for insert to authenticated with check (bucket_id='risk-reviews');
create policy risk_doc_read on storage.objects for select to authenticated using (bucket_id='risk-reviews');
create policy risk_doc_delete on storage.objects for delete to authenticated using (bucket_id='risk-reviews');
create policy risk_doc_guard_read on storage.objects as restrictive for select to anon,authenticated
  using (bucket_id <> 'risk-reviews' or risk_docs.allowed(name,'select'));
create policy risk_doc_guard_insert on storage.objects as restrictive for insert to anon,authenticated
  with check (bucket_id <> 'risk-reviews' or risk_docs.allowed(name,'insert'));
create policy risk_doc_guard_delete on storage.objects as restrictive for delete to anon,authenticated
  using (bucket_id <> 'risk-reviews' or risk_docs.allowed(name,'delete'));
create policy risk_doc_guard_update on storage.objects as restrictive for update to anon,authenticated
  using (bucket_id <> 'risk-reviews') with check (bucket_id <> 'risk-reviews');
grant execute on function risk_docs.allowed(text,text) to anon;

create or replace function public.risk_doc_inbox()
returns jsonb language sql stable security definer set search_path = '' as $$
  -- Comparar los casos visibles una sola vez por bandeja, no una vez por revisión.
  with member as (
    select workspace_owner,role,catalog_id from public.risk_access where user_id=auth.uid()
  ), visible as (
    select c->>'id' as case_id from member a
      join public.risk_workspace w on w.owner_id=a.workspace_owner
      cross join lateral jsonb_array_elements(w.payload->'cases') c
    where c->>'closed' is distinct from 'true' and
      (a.role='admin' or (a.role='risk' and c->>'person'=a.catalog_id)
       or (a.role='research' and c->>'researcher'=a.catalog_id))
  )
  select jsonb_build_object('version',1,'cleanupNeeded',exists (
    select from member m join risk_docs.batches x on x.owner_id=m.workspace_owner
    where m.role='admin' and (x.state='retired' or
      (x.state='staged' and x.created_at<=now()-interval '1 hour'))
  ),'items',coalesce(jsonb_agg(jsonb_build_object(
    'caseId',r.case_id,'state',r.state,'round',r.round,'token',r.token,
    'message',r.message,'office',r.office,'date',r.proposed,'updated',r.changed_at,'files',b.files
  )), '[]'::jsonb))
  from risk_docs.reviews r join risk_docs.batches b on b.id=r.batch
  join member a on a.workspace_owner=r.owner_id
  where r.case_id in (select case_id from visible)
$$;

-- La misma transacción comprueba turno, permisos y versión. Reservar no publica cambios.
create or replace function public.risk_doc_action(
  p_id text, p_token uuid, p_action text, p_input jsonb default '{}'::jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.risk_access%rowtype;
  w public.risk_workspace%rowtype;
  r risk_docs.reviews%rowtype;
  b risk_docs.batches%rowtype;
  item jsonb;
  pos bigint;
  files jsonb;
  f jsonb;
  batch_id uuid;
  msg text := btrim(coalesce(p_input->>'message',''));
  office text := nullif(btrim(p_input->>'office'),'');
  proposed date := nullif(p_input->>'date','')::date;
  today date := (now() at time zone 'America/Guatemala')::date;
  admin boolean;
begin
  select * into a from public.risk_access where user_id=auth.uid() for share;
  if not found then raise exception 'Sin acceso' using errcode='42501'; end if;
  admin := a.role='admin';
  select * into w from public.risk_workspace where owner_id=a.workspace_owner for update;
  select c.value,c.ordinality-1 into item,pos
    from jsonb_array_elements(w.payload->'cases') with ordinality c where c.value->>'id'=p_id;
  if item is null or not risk_docs.can_read_case(a.workspace_owner,p_id)
    or item->>'closureReview' is not null then
    raise exception 'Caso no disponible' using errcode='42501';
  end if;
  select * into r from risk_docs.reviews where owner_id=a.workspace_owner and case_id=p_id for update;
  if p_token is distinct from r.token then raise exception 'La revisión cambió' using errcode='40001'; end if;
  if p_action is null or not (
    (admin and r.state is not distinct from 'review' and p_action in ('prepare','return','close'))
    or (not admin and coalesce(r.state,'changes')='changes' and p_action in ('prepare','send'))
    or (admin and r.token is not null and p_action='cancel')
  ) then raise exception 'Acción no permitida' using errcode='42501'; end if;

  if p_action='prepare' then
    files := p_input->'files';
    if jsonb_typeof(files) is distinct from 'array' or jsonb_array_length(files) not between 1 and 5
      then raise exception 'Adjunta de 1 a 5 documentos'; end if;
    batch_id := gen_random_uuid();
    b.files := '[]'::jsonb;
    for f in select value from jsonb_array_elements(files) loop
      if char_length(f->>'name') > 255 then
        raise exception 'El nombre no puede superar 255 caracteres, incluida la extensión'; end if;
      if coalesce(f->>'name','') !~* '^.+[.]docx$' or (f->>'name') ~ '[[:cntrl:]/\\]'
        or coalesce((f->>'size')::bigint,0) not between 1 and 26214400 then
        raise exception 'Documento inválido'; end if;
      b.files := b.files || jsonb_build_object('name',f->>'name','size',(f->>'size')::bigint,
        'path',batch_id::text||'/'||gen_random_uuid()::text||'.docx');
    end loop;
    if (select count(*) from risk_docs.batches where state='staged' and sender=a.user_id
        and created_at > now()-interval '1 hour') >= 8 then raise exception 'Demasiadas cargas en curso'; end if;
    insert into risk_docs.batches(id,owner_id,case_id,sender,state,files)
      values(batch_id,a.workspace_owner,p_id,a.user_id,'staged',b.files);
    return jsonb_build_object('batch',batch_id,'files',b.files);
  end if;

  if p_action in ('close','cancel') then
    if p_action='close' then
      if proposed is null or proposed>today or proposed<nullif(item->>'assigned','')::date
        or coalesce(office,'') !~ '[0-9]' or length(office)>100
        or exists (select from jsonb_array_elements(w.payload->'cases') c
          where c->>'sourceMatrixId'=p_id and nullif(c->>'assigned','')::date<proposed)
        then raise exception 'Revisa la fecha y el oficio de cierre'; end if;
      update public.risk_workspace set revision=w.revision+1,
        payload=jsonb_set(w.payload,array['cases',pos::text],item || jsonb_build_object(
          'closed',true,'closedAt',proposed,'responseOffice',office,'closureReview',null,'closureRejection',null))
        where owner_id=w.owner_id;
    else
      delete from risk_docs.reviews where owner_id=w.owner_id and case_id=p_id;
      update risk_docs.batches set state='retired' where owner_id=w.owner_id and case_id=p_id;
    end if;
    return '{}'::jsonb;
  end if;

  if length(msg)>1500 or (p_action='return' and msg='') then raise exception 'Revisa el comentario'; end if;
  if p_action='return' then
    proposed := r.proposed;
    office := r.office;
  elsif proposed>today or proposed<nullif(item->>'assigned','')::date
    or length(office)>100 or office !~ '[0-9]' then raise exception 'Revisa la fecha y el oficio'; end if;
  batch_id := (p_input->>'batch')::uuid;
  if batch_id is null and p_action='return' then
    batch_id := r.batch;
  else
    select * into b from risk_docs.batches where id=batch_id and owner_id=w.owner_id and case_id=p_id
      and sender=a.user_id and state='staged' and created_at>now()-interval '1 hour' for update;
    if not found then raise exception 'La carga caducó'; end if;
    if exists (select from jsonb_array_elements(b.files) doc where not exists (
      select from storage.objects o where o.bucket_id='risk-reviews' and o.name=doc->>'path'
        and o.metadata->>'size'=doc->>'size'
        and o.metadata->>'mimetype'='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )) then raise exception 'La carga no está completa'; end if;
    update risk_docs.batches set state='live' where id=b.id;
    update risk_docs.batches set state='retired' where id=r.batch;
  end if;
  insert into risk_docs.reviews(owner_id,case_id,batch,state,round,message,office,proposed)
    values(w.owner_id,p_id,batch_id,case when admin then 'changes' else 'review' end,
      coalesce(r.round,0)+case when admin then 0 else 1 end,msg,office,proposed)
    on conflict(owner_id,case_id) do update set batch=excluded.batch,state=excluded.state,
      round=excluded.round,message=excluded.message,office=excluded.office,proposed=excluded.proposed,
      token=gen_random_uuid(),changed_at=now();
  return '{}'::jsonb;
end;
$$;

-- Cubre también cierres y eliminaciones realizados desde el editor existente.
create or replace function risk_docs.workspace_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select from risk_docs.reviews r join jsonb_array_elements(new.payload->'cases') c
      on c->>'id'=r.case_id where r.owner_id=new.owner_id and c->>'closureReview' is not null) then
    raise exception 'Ya hay una revisión documental en curso';
  end if;
  delete from risk_docs.reviews r where r.owner_id=new.owner_id and not exists (
    select from jsonb_array_elements(new.payload->'cases') c
      where c->>'id'=r.case_id and c->>'closed' is distinct from 'true');
  update risk_docs.batches b set state='retired' where b.owner_id=new.owner_id and b.state<>'retired'
    and not exists (select from jsonb_array_elements(new.payload->'cases') c
      where c->>'id'=b.case_id and c->>'closed' is distinct from 'true');
  return new;
end;
$$;
drop trigger if exists risk_doc_workspace_changed on public.risk_workspace;
create trigger risk_doc_workspace_changed after update of payload on public.risk_workspace
  for each row execute function risk_docs.workspace_changed();

-- Solo devuelve rutas retiradas. El cliente borra los objetos mediante la API de Storage.
create or replace function public.risk_doc_cleanup()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
  paths jsonb;
begin
  select workspace_owner into owner from public.risk_access where user_id=auth.uid() and role='admin';
  if owner is null then raise exception 'Sin acceso' using errcode='42501'; end if;
  update risk_docs.batches set state='retired' where owner_id=owner and state='staged'
    and created_at<=now()-interval '1 hour';
  delete from risk_docs.batches b where b.owner_id=owner and b.state='retired' and not exists (
    select from jsonb_array_elements(b.files) f join storage.objects o
    on o.bucket_id='risk-reviews' and o.name=f->>'path');
  select coalesce(jsonb_agg(name),'[]'::jsonb) into paths from (
    select o.name from risk_docs.batches b cross join lateral jsonb_array_elements(b.files) f
      join storage.objects o on o.bucket_id='risk-reviews' and o.name=f->>'path'
      where b.owner_id=owner and b.state='retired' limit 100
  ) pending;
  return paths;
end;
$$;

revoke all on function risk_docs.workspace_changed() from public,anon,authenticated;
revoke all on function public.risk_doc_action(text,uuid,text,jsonb),public.risk_doc_inbox(),
  public.risk_doc_cleanup() from public,anon,authenticated;
grant execute on function public.risk_doc_action(text,uuid,text,jsonb),public.risk_doc_inbox(),
  public.risk_doc_cleanup() to authenticated;
notify pgrst,'reload schema';
commit;
