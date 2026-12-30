-- SOLO para una base local vacía con supabase.sql, revisiones.sql y auth.uid() simulado vía test.uid.
begin;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
insert into public.risk_access select id,'00000000-0000-0000-0000-000000000001',
  case right(id::text,1) when '1' then 'admin' else 'risk' end,nullif(right(id::text,1),'1') from auth.users;
insert into public.risk_workspace(owner_id,payload) values ('00000000-0000-0000-0000-000000000001',
  '{"people":[],"researchers":[],"types":[],"departments":[],"cases":[{"id":"A","person":"2","assigned":"2025-01-01","closed":false}]}');
do $$ begin
  assert (select file_size_limit=26214400 and not public from storage.buckets where id='risk-reviews');
end $$;
set local role authenticated;
do $$
declare
  admin constant text := '00000000-0000-0000-0000-000000000001';
  analyst constant text := '00000000-0000-0000-0000-000000000002';
  stranger constant text := '00000000-0000-0000-0000-000000000003';
  doc constant jsonb := '{"files":[{"name":"a.docx","size":12},{"name":"b.docx","size":12}]}';
  meta constant jsonb := '{"size":12,"mimetype":"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}';
  prepared jsonb;
  token uuid;
begin
  perform set_config('test.uid',stranger,true);
  begin
    perform risk_doc_action('A',null,'prepare',doc);
    raise exception 'Acceso ajeno';
  exception when insufficient_privilege then null; end;
  perform set_config('test.uid',analyst,true);
  begin
    perform risk_doc_action('A',null,'prepare',jsonb_set(doc,'{files,0,size}','26214401'));
    raise exception 'Se aceptó un documento de más de 25 MiB';
  exception when others then if sqlerrm <> 'Documento inválido' then raise; end if; end;
  prepared := risk_doc_action('A',null,'prepare',jsonb_set(doc,'{files,0,size}','26214400'));
  assert prepared#>>'{files,0,size}' = '26214400';
  begin
    perform risk_doc_action('A',null,'prepare',jsonb_set(doc,'{files,0,name}',to_jsonb(repeat('ñ',251)||'.docx')));
    raise exception 'Se aceptó un nombre de 256 caracteres';
  exception when others then if sqlerrm not like 'El nombre no puede superar 255%' then raise; end if; end;
  prepared := risk_doc_action('A',null,'prepare',jsonb_set(doc,'{files,0,name}',to_jsonb(repeat('ñ',250)||'.docx')));
  assert prepared#>>'{files,0,name}' = repeat('ñ',250)||'.docx';
  insert into storage.objects values('risk-reviews',prepared#>>'{files,0,path}',meta);
  begin
    perform risk_doc_action('A',null,'send',prepared);
    raise exception 'Lote incompleto';
  exception when others then if sqlerrm <> 'La carga no está completa' then raise; end if; end;
  insert into storage.objects values('risk-reviews',prepared#>>'{files,1,path}',meta);
  perform risk_doc_action('A',null,'send',prepared);
  token := (risk_doc_inbox()#>>'{items,0,token}')::uuid;
  assert token is not null;
  begin
    perform risk_doc_action('A',token,'close','{"date":"2025-01-04","office":"Of. 14"}');
    raise exception 'El analista cerró el caso';
  exception when insufficient_privilege then null; end;
  perform set_config('test.uid',stranger,true);
  assert jsonb_array_length(risk_doc_inbox()->'items')=0;
  assert (select count(*) from storage.objects)=0;
  perform set_config('test.uid',admin,true);
  assert (risk_doc_inbox()->>'cleanupNeeded')::boolean=false;
  assert (select count(*) from storage.objects)=2;
  delete from storage.objects;
  assert (select count(*) from storage.objects)=2;
  perform risk_doc_action('A',token,'return','{"message":"Revisar plazos"}');
  begin
    perform risk_doc_action('A',token,'return','{"message":"Otro"}');
    raise exception 'Se aceptó una versión obsoleta';
  exception when serialization_failure then null; end;
  perform set_config('test.uid',analyst,true);
  token := (risk_doc_inbox()#>>'{items,0,token}')::uuid;
  prepared := risk_doc_action('A',token,'prepare',doc);
  insert into storage.objects select 'risk-reviews', f->>'path',meta from jsonb_array_elements(prepared->'files') f;
  perform risk_doc_action('A',token,'send',prepared);
  assert (select count(*) from storage.objects)=2;
  perform set_config('test.uid',admin,true);
  assert (risk_doc_inbox()->>'cleanupNeeded')::boolean;
  assert jsonb_array_length(risk_doc_cleanup())=2;
  token := (risk_doc_inbox()#>>'{items,0,token}')::uuid;
  perform risk_doc_action('A',token,'close','{"date":"2025-01-04","office":"Of. 14"}');
  assert (select payload#>>'{cases,0,closedAt}' from risk_workspace)='2025-01-04';
  assert jsonb_array_length(risk_doc_cleanup())=4;
  delete from storage.objects;
  assert jsonb_array_length(risk_doc_cleanup())=0;
end $$;
rollback;
