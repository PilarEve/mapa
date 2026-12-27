-- FASE 1: adaptar identidad de noticias, conservando evento_id por compatibilidad.
-- Solo ejecutar después de respaldar la tabla COMPLETA, verificar el CSV de los
-- 124 eventos y coordinar que no se ejecute el importador local anterior.
-- Primera prueba: sustituir ÚNICAMENTE el COMMIT final por ROLLBACK.
-- No borra ni reinserta noticias; solo asigna origen y referencia a las existentes.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
lock table public.dataset_principal in share row exclusive mode;

do $$
begin
  if (select count(*) from public.dataset_principal) <> 124
     or exists(select 1 from public.dataset_principal where scraper_origen_id is not null or evento_id is null)
     or (select count(distinct url) from public.dataset_principal) <> 124 then
    raise exception 'La tabla ya no coincide con las 124 filas verificadas; detener y revisar respaldo';
  end if;
  if to_regprocedure('private.es_administrador()') is null
     or to_regprocedure('private.scraper_url_clave(text)') is null
     or to_regclass('private.noticias_rechazadas') is null then
    raise exception 'Falta la migración anterior de importación / moderación';
  end if;
  if not exists (select 1 from pg_class where oid='public.dataset_principal'::regclass
      and relrowsecurity and not relforcerowsecurity) then
    raise exception 'Revisar RLS antes de migrar';
  end if;
end $$;

-- Comparación dentro de la transacción: los datos previos deben permanecer idénticos.
create temporary table noticias_antes_identidad on commit drop as
  select id, to_jsonb(d) - 'scraper_origen_id' as datos from public.dataset_principal d;

alter table public.dataset_principal add column origen text;
update public.dataset_principal set origen='scraper_local', scraper_origen_id=id;
alter table public.dataset_principal
  alter column origen set not null,
  alter column scraper_origen_id set not null,
  alter column evento_id drop not null,
  add constraint dataset_principal_origen_check check (origen in ('scraper_local','scraper_web')),
  add constraint dataset_principal_scraper_origen_key unique (scraper_origen_id);

-- El índice anterior era parcial: PostgREST no puede inferirlo con on_conflict.
-- Ahora la referencia es obligatoria y tiene una restricción UNIQUE completa.
drop index public.dataset_principal_scraper_origen_uidx;

-- Evita que un upsert directo cambie la identidad u origen de un registro.
-- Una URL de otro origen se rechaza de forma conservadora; los distintos
-- eventos de una misma noticia del mismo origen no se prohíben aquí.
create function private.scraper_proteger_identidad() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op='UPDATE' then
    if new.id is distinct from old.id
      or new.scraper_origen_id is distinct from old.scraper_origen_id
      or new.origen is distinct from old.origen then
      raise exception 'La identidad y el origen de un registro son inmutables' using errcode='23514';
    end if;
  end if;
  if exists(select 1 from public.dataset_principal d
    where d.scraper_origen_id=new.scraper_origen_id and d.origen is distinct from new.origen) then
    raise exception 'La referencia pertenece a otro origen' using errcode='23514';
  end if;
  if exists(select 1 from public.dataset_principal d
    where d.origen is distinct from new.origen
      and private.scraper_url_clave(d.url)=private.scraper_url_clave(new.url)) then
    raise exception 'La URL ya existe en otro origen; requiere revisión' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function private.scraper_proteger_identidad() from public, anon, authenticated;
create trigger dataset_principal_proteger_identidad
  before insert or update on public.dataset_principal
  for each row execute function private.scraper_proteger_identidad();

create or replace function private.scraper_validar(p jsonb)
returns public.dataset_principal language plpgsql stable set search_path = ''
as $$
declare r public.dataset_principal;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'Registro inválido'; end if;
  r := jsonb_populate_record(null::public.dataset_principal, p);
  r.scraper_origen_id := r.id;
  r.origen := 'scraper_web';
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

create or replace function private.scraper_evaluar(r public.dataset_principal) returns text
language plpgsql volatile set search_path = ''
as $$
begin
  if exists(select 1 from public.dataset_principal d where d.scraper_origen_id=r.scraper_origen_id and d.origen is distinct from 'scraper_web')
    then return 'invalida'; end if;
  if exists(select 1 from public.dataset_principal d where d.scraper_origen_id=r.scraper_origen_id and d.origen='scraper_web')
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

create or replace function public.scraper_importar_confirmados(p_registros jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare item jsonb; r public.dataset_principal; estado text;
  salida jsonb := '[]'::jsonb;
begin
  if private.es_administrador() is distinct from true then raise exception 'No autorizado' using errcode='42501'; end if;
  if jsonb_typeof(p_registros) is distinct from 'array' or jsonb_array_length(p_registros) not between 1 and 50
    then raise exception 'Lote inválido'; end if;
  -- Serializa las confirmaciones con las escrituras directas del importador local.
  lock table public.dataset_principal in share row exclusive mode;
  for item in select value from jsonb_array_elements(p_registros) loop
    begin
      r:=private.scraper_validar(item);
      estado:=private.scraper_evaluar(r);
    exception when data_exception or raise_exception then estado:='invalida';
    end;
    if estado='nueva' then
      insert into public.dataset_principal(origen,fecha_publicacion,titulo,descripcion,fuente,url,
        imagen_url,ubicacion_texto,latitud,longitud,ciudad,barrio_zona,tipo_evento,gravedad,
        fecha_evento,fecha_evento_precision,nivel_geocodificacion,scraper_origen_id)
      values('scraper_web',r.fecha_publicacion,r.titulo,r.descripcion,r.fuente,r.url,
        r.imagen_url,r.ubicacion_texto,r.latitud,r.longitud,r.ciudad,r.barrio_zona,r.tipo_evento,r.gravedad,
        r.fecha_evento,r.fecha_evento_precision,r.nivel_geocodificacion,r.scraper_origen_id);
      estado:='importada';
    end if;
    salida:=salida||jsonb_build_array(jsonb_build_object('id',item->>'id','estado',estado));
  end loop;
  return salida;
end $$;

-- CREATE OR REPLACE conserva los permisos; reafirmar los mínimos.
revoke all on function private.scraper_validar(jsonb), private.scraper_evaluar(public.dataset_principal)
  from public, anon, authenticated;
revoke all on function public.scraper_importar_confirmados(jsonb) from public, anon, authenticated;
grant execute on function public.scraper_importar_confirmados(jsonb) to authenticated;

do $$
begin
  if (select count(*) from public.dataset_principal) <> 124
    or exists(select 1 from public.dataset_principal d where d.origen <> 'scraper_local' or d.scraper_origen_id <> d.id)
    or exists(select 1 from pg_temp.noticias_antes_identidad a
      left join public.dataset_principal d on d.id=a.id
      where d.id is null or a.datos is distinct from (to_jsonb(d) - 'scraper_origen_id' - 'origen')) then
    raise exception 'Los datos históricos no se conservaron exactamente; se revierte todo';
  end if;
end $$;

notify pgrst,'reload schema';
commit;
