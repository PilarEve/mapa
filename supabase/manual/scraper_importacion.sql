-- Propuesta: ejecutar SOLO en el Supabase del mapa, después de autorización.
-- No actualiza, borra ni renumera filas históricas. No se ejecuta automáticamente.
-- Primera prueba: sustituir únicamente el COMMIT final por ROLLBACK.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
do $$
begin
  if to_regprocedure('private.es_administrador()') is null then
    raise exception 'Falta el control de administrador';
  end if;
  if to_regclass('private.noticias_rechazadas') is null then
    raise exception 'Falta la moderación histórica; verificar antes de importar';
  end if;
  if not exists (select 1 from pg_class where oid = 'public.dataset_principal'::regclass
      and relrowsecurity and not relforcerowsecurity) then
    raise exception 'Revisar RLS de dataset_principal antes de importar';
  end if;
end $$;

alter table public.dataset_principal
  add column fecha_evento date,
  add column fecha_evento_precision text check (fecha_evento_precision in ('exacta','aproximada')),
  add column nivel_geocodificacion text check (nivel_geocodificacion in ('punto','barrio_o_zona')),
  add column scraper_origen_id uuid;

alter table public.dataset_principal
  add constraint dataset_principal_fecha_evento_check
  check (fecha_evento is null or fecha_evento <= fecha_publicacion);
create unique index dataset_principal_scraper_origen_uidx
  on public.dataset_principal(scraper_origen_id) where scraper_origen_id is not null;

-- Conserva la ruta original; únicamente descarta parámetros, fragmentos y prefijos.
create function private.scraper_url_clave(p_url text) returns text
language sql immutable set search_path = ''
as $$ select pg_catalog.regexp_replace(
  pg_catalog.regexp_replace(
    pg_catalog.regexp_replace(pg_catalog.btrim(p_url), '^https?://(www\.)?', '', 'i'),
    '[?#].*$', '', 'g'), '/+$', '', 'g') $$;

-- Reconstruir únicamente campos permitidos; nunca copiar IDs ni creado_en del origen.
create function private.scraper_validar(p jsonb)
returns public.dataset_principal language plpgsql stable set search_path = ''
as $$
declare r public.dataset_principal;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'Registro inválido'; end if;
  r := jsonb_populate_record(null::public.dataset_principal, p);
  r.scraper_origen_id := r.id;
  if r.scraper_origen_id is null or r.fecha_publicacion is null or r.fecha_evento is null
      or r.fecha_evento > r.fecha_publicacion or r.fecha_publicacion > timezone('America/Asuncion',now())::date
      or r.latitud is null or r.longitud is null or not (r.latitud between -26.5 and -24.5)
      or not (r.longitud between -58.5 and -56.5)
      or r.ciudad is null or r.ciudad not in ('Asunción','Luque','San Lorenzo','Fernando de la Mora',
        'Lambaré','Capiatá','Limpio','Mariano Roque Alonso','Villa Elisa','Ñemby','San Antonio')
      or coalesce(char_length(btrim(r.titulo)),0) not between 1 and 300
      or coalesce(char_length(btrim(r.ubicacion_texto)),0) not between 1 and 250
      or coalesce(char_length(r.descripcion),0)>700 or coalesce(char_length(r.barrio_zona),0)>100
      or r.url is null or char_length(r.url)>2000 or r.url ~ '[[:space:]]'
      or r.fuente is null or r.nivel_geocodificacion is null
      or r.nivel_geocodificacion not in ('punto','barrio_o_zona')
      or (r.fecha_evento_precision is not null and r.fecha_evento_precision not in ('exacta','aproximada'))
      or (r.tipo_evento is not null and r.tipo_evento not in ('crecida_rio','raudal_pluvial','desborde_arroyo','falla_infraestructura'))
      or (r.gravedad is not null and r.gravedad not in ('alta','media','sin_datos_de_magnitud'))
      then raise exception 'Campos de evento inválidos';
  end if;
  if not (case r.fuente
    when 'ABC Color Digital' then r.url ~ '^https://(www\.)?abc\.com\.py/'
    when 'Última Hora' then r.url ~ '^https://(www\.)?ultimahora\.com/'
    when 'Diario Hoy' then r.url ~ '^https://(www\.)?hoy\.com\.py/'
    when 'La Nación' then r.url ~ '^https://(www\.)?lanacion\.com\.py/'
    when 'Crónica' then r.url ~ '^https://(www\.)?cronica\.com\.py/'
    else false end) then raise exception 'Medio no habilitado'; end if;
  if r.imagen_url is not null and (
      char_length(r.imagen_url)>2000 or r.imagen_url ~ '[[:space:]]' or not
      (r.imagen_url ~ '^https://(www\.)?(abc\.com\.py|ultimahora\.com|hoy\.com\.py|lanacion\.com\.py|cronica\.com\.py)/'
       or (r.fuente='ABC Color Digital' and r.imagen_url ~ '^https://cloudfront-us-east-1\.images\.arcpublishing\.com/abc/')
       or (r.fuente='Última Hora' and r.imagen_url ~ '^https://grupovierci\.brightspotcdn\.com/dims4/')))
      then raise exception 'Imagen no habilitada'; end if;
  return r;
end $$;

-- Comparación conservadora frente a TODA la tabla, incluidas noticias ocultas.
create function private.scraper_evaluar(r public.dataset_principal) returns text
language plpgsql volatile set search_path = ''
as $$
begin
  if exists(select 1 from public.dataset_principal d where d.scraper_origen_id=r.scraper_origen_id)
    then return 'ya_importada'; end if;
  if exists(select 1 from private.noticias_rechazadas d where private.scraper_url_clave(d.url)=private.scraper_url_clave(r.url))
    then return 'url_rechazada'; end if;
  if exists(select 1 from public.dataset_principal d where private.scraper_url_clave(d.url)=private.scraper_url_clave(r.url))
    then return 'url_existente'; end if;
  if exists(select 1 from public.dataset_principal d where d.ciudad=r.ciudad
    and abs(coalesce(d.fecha_evento,d.fecha_publicacion)-r.fecha_evento)<=3
    and (lower(btrim(d.ubicacion_texto))=lower(btrim(r.ubicacion_texto))
      or (r.nivel_geocodificacion='punto' and d.nivel_geocodificacion is distinct from 'barrio_o_zona'
          and abs(d.latitud-r.latitud)<=0.0015 and abs(d.longitud-r.longitud)<=0.0016)))
    then return 'posible_duplicado'; end if;
  return 'nueva';
end $$;

create function public.scraper_importar_previa(p_registros jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare item jsonb; r public.dataset_principal; salida jsonb := '[]'::jsonb; estado text;
begin
  if private.es_administrador() is distinct from true then raise exception 'No autorizado' using errcode='42501'; end if;
  if jsonb_typeof(p_registros) is distinct from 'array' or jsonb_array_length(p_registros)>50
    then raise exception 'Lote inválido'; end if;
  for item in select value from jsonb_array_elements(p_registros) loop
    begin
      r:=private.scraper_validar(item);
      estado:=private.scraper_evaluar(r);
    exception when data_exception or raise_exception then estado:='invalida';
    end;
    salida:=salida||jsonb_build_array(jsonb_build_object('id',item->>'id','estado',estado));
  end loop;
  return salida;
end $$;

create function public.scraper_importar_confirmados(p_registros jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare item jsonb; r public.dataset_principal; estado text; siguiente bigint;
  salida jsonb := '[]'::jsonb;
begin
  if private.es_administrador() is distinct from true then raise exception 'No autorizado' using errcode='42501'; end if;
  if jsonb_typeof(p_registros) is distinct from 'array' or jsonb_array_length(p_registros) not between 1 and 50
    then raise exception 'Lote inválido'; end if;
  -- Serializa los importadores y bloquea inserciones concurrentes mientras calculamos nuevos IDs.
  lock table public.dataset_principal in share row exclusive mode;
  select coalesce(max(evento_id),0)+1 into siguiente from public.dataset_principal;
  for item in select value from jsonb_array_elements(p_registros) loop
    begin
      r:=private.scraper_validar(item);
      estado:=private.scraper_evaluar(r);
    exception when data_exception or raise_exception then estado:='invalida';
    end;
    if estado='nueva' then
      insert into public.dataset_principal(evento_id,fecha_publicacion,titulo,descripcion,fuente,url,
        imagen_url,ubicacion_texto,latitud,longitud,ciudad,barrio_zona,tipo_evento,gravedad,
        fecha_evento,fecha_evento_precision,nivel_geocodificacion,scraper_origen_id)
      values(siguiente,r.fecha_publicacion,r.titulo,r.descripcion,r.fuente,r.url,
        r.imagen_url,r.ubicacion_texto,r.latitud,r.longitud,r.ciudad,r.barrio_zona,r.tipo_evento,r.gravedad,
        r.fecha_evento,r.fecha_evento_precision,r.nivel_geocodificacion,r.scraper_origen_id);
      siguiente:=siguiente+1;
      estado:='importada';
    end if;
    salida:=salida||jsonb_build_array(jsonb_build_object('id',item->>'id','estado',estado));
  end loop;
  return salida;
end $$;

revoke all on function private.scraper_url_clave(text), private.scraper_validar(jsonb),
  private.scraper_evaluar(public.dataset_principal) from public,anon,authenticated;
revoke all on function public.scraper_importar_previa(jsonb),
  public.scraper_importar_confirmados(jsonb) from public,anon,authenticated;
grant execute on function public.scraper_importar_previa(jsonb),
  public.scraper_importar_confirmados(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
