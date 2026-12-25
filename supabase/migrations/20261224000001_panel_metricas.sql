-- Panel interno de métricas (24 dic 2026).
-- 1) Medición: visitas reales, origen, dispositivo, país y acciones, siempre contadas por día y sin identificar a nadie.
-- 2) Origen de cada alta (canal que la trajo) en contact_interests.
-- 3) panel_metricas(): todas las cifras del panel en una sola llamada. No lee el esquema `salud`.
-- 4) Acceso al panel con un código enviado por correo a las personas dadas de alta en panel_usuarios.

-- ───────────── 1. Medición ─────────────
create table public.eventos_diarios (
  dia         date not null,
  evento      text not null,                 -- pagina, intento, descarga, video, test_inicio, test_paso, test_fin, salida
  ruta        text not null,
  objeto      text not null default '',      -- producto, archivo, paso del test o red
  origen      text not null default '',      -- web, app o utm_source que trajo la visita ('' = directo)
  link_slug   text not null default '',
  dispositivo text not null default 'otro',
  pais        text not null default '',
  n           integer not null default 0,
  entradas    integer not null default 0,    -- veces que esa página fue la primera de una visita
  primary key (dia, evento, ruta, objeto, origen, link_slug, dispositivo, pais)
);
alter table public.eventos_diarios enable row level security;

create or replace function public.registrar_evento(
  p_evento text, p_ruta text, p_objeto text, p_origen text, p_link_slug text,
  p_dispositivo text, p_pais text, p_entrada boolean
) returns void language sql security definer set search_path = public as $$
  insert into public.eventos_diarios as e (dia, evento, ruta, objeto, origen, link_slug, dispositivo, pais, n, entradas)
  values (
    (now() at time zone 'Europe/Madrid')::date, p_evento, left(p_ruta, 100), left(coalesce(p_objeto, ''), 60), left(coalesce(p_origen, ''), 80),
    coalesce((select slug from public.links where slug = p_link_slug), ''),   -- solo enlaces dados de alta
    coalesce(p_dispositivo, 'otro'), left(coalesce(p_pais, ''), 2), 1, case when p_entrada then 1 else 0 end
  )
  on conflict (dia, evento, ruta, objeto, origen, link_slug, dispositivo, pais)
  do update set n = e.n + 1, entradas = e.entradas + excluded.entradas;
$$;

-- ───────────── 2. Canales y origen de las altas ─────────────
alter table public.contact_interests add column if not exists origen text;   -- null = alta anterior a esta medición

-- Red a la que pertenece cada enlace corto.
alter table public.links add column if not exists red text
  check (red in ('tiktok','instagram','youtube','linkedin','email','web','prensa','otro'));
update public.links l set red = coalesce(
  (select i.red from public.initiatives i where i.id = l.initiative_id),
  case
    when l.slug ~ '^ig(-|$)' or l.slug in ('auxilios', 'reserva') then 'instagram'   -- las dos palabras clave son de ManyChat
    when l.slug ~ '^tt(-|$)' then 'tiktok'
    when l.slug ~ '^yt(-|$)' then 'youtube'
  end)
where l.red is null;

-- El canal se calcula al leer: si se afina la clasificación, se corrige también el histórico.
create or replace function public.canal_de(p_link text, p_origen text) returns text
language sql stable set search_path = public as $$
  select coalesce(
    (select case l.red when 'email' then 'correo' when 'prensa' then 'otras-webs' when 'web' then 'otras-webs' when 'otro' then 'otras-webs' else l.red end
       from public.links l where l.slug = nullif(p_link, '')),
    case
      when p_origen is null then 'sin-dato'
      when p_origen = '' then 'directo'
      when p_origen ~ 'instagram|^ig$' then 'instagram'
      when p_origen ~ 'tiktok' then 'tiktok'
      when p_origen ~ 'youtube|youtu\.be' then 'youtube'
      when p_origen ~ 'linkedin|lnkd\.in' then 'linkedin'
      when p_origen ~ 'facebook|^fb' then 'facebook'
      when p_origen ~ 'whatsapp|wa\.me' then 'whatsapp'
      when p_origen ~ 'chatgpt|openai|perplexity|claude|gemini|copilot' then 'ia'
      when p_origen ~ 'mail|outlook|brevo|sendib|email|newsletter' then 'correo'
      when p_origen ~ '(^|\.)(google|bing|duckduckgo|ecosia|yahoo|yandex|qwant)(\.|$)|search\.brave' then 'buscadores'
      else 'otras-webs'
    end);
$$;

-- Historia y medición nueva juntas. Las visitas antiguas sin origen mezclaban directas e internas: 'sin-dato'.
create or replace view public.panel_actividad with (security_invoker = true) as
select dia, evento, ruta, objeto, origen, link_slug, dispositivo, pais, n, entradas, public.canal_de(link_slug, origen) as canal
from public.eventos_diarios
union all
select dia, 'pagina', ruta, '', referer_host, link_slug, '', '', visitas, 0, public.canal_de(link_slug, nullif(referer_host, ''))
from public.pageviews_daily;

create or replace view public.panel_altas with (security_invoker = true) as
select ci.contact_id, ci.interes, ci.ruta, coalesce(ci.link_slug, '') as link_slug, coalesce(ci.origen, '') as origen, ci.created_at,
       (ci.created_at at time zone 'Europe/Madrid')::date as dia,
       public.canal_de(ci.link_slug, ci.origen) as canal,
       row_number() over (partition by ci.contact_id order by ci.created_at, ci.interes) = 1 as primera,
       s.perfil, s.precio
from public.contact_interests ci
left join lateral (
  select perfil, precio from public.interest_signals s
  where s.contact_id = ci.contact_id and s.tipo = 'producto' and s.producto = ci.interes
  order by s.created_at desc limit 1
) s on true;

revoke all on public.panel_actividad, public.panel_altas from public, anon, authenticated;
grant select on public.panel_actividad, public.panel_altas to service_role;

-- ───────────── 3. Cifras del panel ─────────────
-- Todo respeta los filtros (canal, origen, enlace) salvo `acumulado`, que cuenta desde el principio para los objetivos.
create or replace function public.panel_metricas(
  p_desde date, p_hasta date, p_productos text[],
  p_canal text default null, p_origen text default null, p_link text default null
) returns jsonb language sql stable security definer set search_path = public as $$
with r as (select p_desde d1, p_hasta h1, p_desde - (p_hasta - p_desde + 1) d0),
a as materialized (
  select t.*, t.dia >= r.d1 as act from panel_actividad t, r
  where t.dia between r.d0 and r.h1
    and (p_canal is null or t.canal = p_canal) and (p_origen is null or t.origen = p_origen) and (p_link is null or t.link_slug = p_link)
),
s as materialized (
  select t.*, t.dia >= r.d1 as act, t.interes = any (p_productos) as es_producto from panel_altas t, r
  where t.dia between r.d0 and r.h1
    and (p_canal is null or t.canal = p_canal) and (p_origen is null or t.origen = p_origen) and (p_link is null or t.link_slug = p_link)
),
c as materialized (
  select t.dia, t.link_slug, t.dia >= r.d1 as act
  from (select (k.created_at at time zone 'Europe/Madrid')::date dia, k.link_slug, canal_de(k.link_slug, null) canal from clicks k) t, r
  where t.dia between r.d0 and r.h1
    and (p_canal is null or t.canal = p_canal) and p_origen is null and (p_link is null or t.link_slug = p_link)
),
-- Una fila por medida, unidas para agregarlas igual en cada corte.
m as materialized (
  select dia, act, canal, origen, link_slug,
         entradas::int visitas, case when evento = 'pagina' then n else 0 end paginas,
         case when evento = 'intento' and objeto = any (p_productos) then n else 0 end intentos,
         0 altas, 0 personas, case when evento = 'test_fin' then n else 0 end tests, 0 clics
  from a
  union all select dia, act, canal, origen, link_slug, 0, 0, 0, es_producto::int, primera::int, 0, 0 from s
  union all select dia, act, canal_de(link_slug, null), '', link_slug, 0, 0, 0, 0, 0, 0, 1 from c
)
select jsonb_build_object(
  'desde', p_desde, 'hasta', p_hasta,
  'hoy', (now() at time zone 'Europe/Madrid')::date,
  'medicion_desde', (select min(dia) from eventos_diarios),
  'totales', (select jsonb_build_object('actual', x.v, 'anterior', y.v) from
     (select to_jsonb(t) v from (select coalesce(sum(visitas),0) visitas, coalesce(sum(paginas),0) paginas, coalesce(sum(intentos),0) intentos, coalesce(sum(altas),0) altas, coalesce(sum(personas),0) personas, coalesce(sum(tests),0) tests, coalesce(sum(clics),0) clics from m where act) t) x,
     (select to_jsonb(t) v from (select coalesce(sum(visitas),0) visitas, coalesce(sum(paginas),0) paginas, coalesce(sum(intentos),0) intentos, coalesce(sum(altas),0) altas, coalesce(sum(personas),0) personas, coalesce(sum(tests),0) tests, coalesce(sum(clics),0) clics from m where not act) t) y),
  -- Todos los días del periodo anterior y del actual, también los que están a cero.
  'serie', (select jsonb_agg(to_jsonb(t) order by t.dia) from (
     select g::date dia, coalesce(sum(visitas),0) visitas, coalesce(sum(paginas),0) paginas, coalesce(sum(intentos),0) intentos, coalesce(sum(altas),0) altas, coalesce(sum(personas),0) personas, coalesce(sum(tests),0) tests, coalesce(sum(clics),0) clics
     from r cross join generate_series(r.d0::timestamp, r.h1::timestamp, interval '1 day') g left join m on m.dia = g::date group by g) t),
  'canales', (select coalesce(jsonb_agg(to_jsonb(t) order by t.visitas desc, t.paginas desc), '[]') from (
     select canal, coalesce(sum(visitas) filter (where act),0) visitas, coalesce(sum(visitas) filter (where not act),0) visitas_antes, coalesce(sum(paginas) filter (where act),0) paginas, coalesce(sum(intentos) filter (where act),0) intentos, coalesce(sum(altas) filter (where act),0) altas, coalesce(sum(personas) filter (where act),0) personas
     from m group by canal having bool_or(act)) t),
  'origenes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.visitas desc, t.paginas desc), '[]') from (
     select canal, origen, link_slug, sum(visitas) visitas, sum(paginas) paginas, sum(intentos) intentos, sum(altas) altas, sum(personas) personas
     from m where act group by 1, 2, 3 having sum(visitas + paginas + intentos + altas + personas) > 0 order by 4 desc, 5 desc limit 200) t),
  'paginas', (select coalesce(jsonb_agg(to_jsonb(t) order by t.paginas desc), '[]') from (
     select ruta, sum(n) paginas, sum(entradas) entradas from a where act and evento = 'pagina' group by 1 order by 2 desc limit 100) t),
  'dispositivos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.visitas desc), '[]') from (
     select dispositivo, sum(entradas) visitas from a where act group by 1 having sum(entradas) > 0) t),
  'paises', (select coalesce(jsonb_agg(to_jsonb(t) order by t.visitas desc), '[]') from (
     select pais, sum(entradas) visitas from a where act group by 1 having sum(entradas) > 0 order by 2 desc limit 50) t),
  'eventos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.n desc), '[]') from (
     select evento, objeto, sum(n) n from a where act and evento <> 'pagina' group by 1, 2 order by 3 desc limit 300) t),
  'enlaces', (select coalesce(jsonb_agg(to_jsonb(t) order by t.clics desc, t.visitas desc, t.slug), '[]') from (
     select l.slug, l.destino, canal_de(l.slug, null) canal, i.titulo, l.activo,
            coalesce(sum(m.clics),0) clics, coalesce(sum(m.visitas),0) visitas, coalesce(sum(m.intentos),0) intentos, coalesce(sum(m.altas),0) altas, coalesce(sum(m.personas),0) personas
     from links l left join initiatives i on i.id = l.initiative_id left join m on m.link_slug = l.slug and m.act
     where (p_canal is null or canal_de(l.slug, null) = p_canal) and (p_link is null or l.slug = p_link)
     group by l.slug, i.titulo) t),
  'productos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.altas desc), '[]') from (
     select interes, count(*) altas,
            count(*) filter (where precio = 'si') si, count(*) filter (where precio = 'quiza') quiza, count(*) filter (where precio = 'no') no,
            (select jsonb_object_agg(k, v) from (select coalesce(z.perfil, 'sin-perfil') k, count(*) v from s z where z.act and z.interes = s.interes group by 1) q) perfiles,
            (select jsonb_object_agg(k, v) from (select z.canal k, count(*) v from s z where z.act and z.interes = s.interes group by 1) q) canales
     from s where act group by interes) t),
  'ultimas', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]') from (
     select created_at, interes, perfil, precio, canal, link_slug, ruta from s where act order by created_at desc limit 50) t),
  'temas', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]') from (
     select i.created_at, i.perfil, i.tema from interest_signals i, r
     where i.tipo = 'propuesta' and (i.created_at at time zone 'Europe/Madrid')::date between r.d1 and r.h1
       and (p_canal is null and p_origen is null and p_link is null or exists (select 1 from s where s.contact_id = i.contact_id and s.interes = 'propuesta'))
     order by i.created_at desc limit 100) t),
  'mensajes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.n desc), '[]') from (
     select motivo, count(*) n from contact_requests, r where (created_at at time zone 'Europe/Madrid')::date between r.d1 and r.h1 group by 1) t),
  'acumulado', jsonb_build_object(
     'personas', (select count(*) from contacts),
     'productos', (select coalesce(jsonb_object_agg(interes, v), '{}') from (
        select interes, jsonb_build_object('altas', count(*), 'compraria', count(*) filter (where precio in ('si','quiza'))) v
        from panel_altas where interes = any (p_productos) group by interes) t))
);
$$;

-- ───────────── 4. Acceso ─────────────
create table public.panel_usuarios (
  email      extensions.citext primary key,
  nombre     text not null,
  activo     boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.panel_codigos (
  id         bigint generated always as identity primary key,
  email      extensions.citext not null references public.panel_usuarios(email) on delete cascade,
  hash       text not null,
  intentos   smallint not null default 0,
  usado      boolean not null default false,
  created_at timestamptz not null default now()
);
create index panel_codigos_email on public.panel_codigos (email, created_at desc);
create table public.panel_sesiones (
  hash       text primary key,
  email      extensions.citext not null references public.panel_usuarios(email) on delete cascade,
  caduca     timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now()
);
alter table public.panel_usuarios enable row level security;
alter table public.panel_codigos  enable row level security;
alter table public.panel_sesiones enable row level security;

-- Guarda el código (resumido) si la persona tiene acceso. Máximo 5 códigos por hora.
create or replace function public.panel_pedir_codigo(p_email text, p_hash text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform 1 from panel_usuarios where email = p_email::citext and activo for update;
  if not found then return false; end if;
  delete from panel_codigos where created_at < now() - interval '1 day';
  delete from panel_sesiones where caduca < now();
  if (select count(*) from panel_codigos where email = p_email::citext and created_at > now() - interval '1 hour') >= 5 then return false; end if;
  insert into panel_codigos (email, hash) values (p_email, p_hash);
  return true;
end $$;

-- Cambia un código válido por una sesión. Vale el último código, durante 10 minutos y con 5 intentos.
create or replace function public.panel_entrar(p_email text, p_hash text, p_sesion text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v panel_codigos; v_nombre text;
begin
  select nombre into v_nombre from panel_usuarios where email = p_email::citext and activo;
  if v_nombre is null then return null; end if;
  select * into v from panel_codigos where email = p_email::citext order by created_at desc, id desc limit 1 for update;
  if v.id is null or v.usado or v.intentos >= 5 or v.created_at < now() - interval '10 minutes' then return null; end if;
  if v.hash <> p_hash then
    update panel_codigos set intentos = intentos + 1 where id = v.id;
    return null;
  end if;
  update panel_codigos set usado = true where id = v.id;
  insert into panel_sesiones (hash, email) values (p_sesion, p_email);
  return v_nombre;
end $$;

create or replace function public.panel_sesion(p_hash text) returns text
language sql stable security definer set search_path = public, extensions as $$
  select u.nombre from panel_sesiones s join panel_usuarios u on u.email = s.email
  where s.hash = p_hash and s.caduca > now() and u.activo;
$$;

-- Todo pasa por el servidor: nadie llama a estas funciones desde el navegador.
revoke execute on function public.registrar_evento(text,text,text,text,text,text,text,boolean) from public, anon, authenticated;
revoke execute on function public.canal_de(text,text) from public, anon, authenticated;
revoke execute on function public.panel_metricas(date,date,text[],text,text,text) from public, anon, authenticated;
revoke execute on function public.panel_pedir_codigo(text,text) from public, anon, authenticated;
revoke execute on function public.panel_entrar(text,text,text) from public, anon, authenticated;
revoke execute on function public.panel_sesion(text) from public, anon, authenticated;
grant execute on function public.registrar_evento(text,text,text,text,text,text,text,boolean) to service_role;
grant execute on function public.canal_de(text,text) to service_role;
grant execute on function public.panel_metricas(date,date,text[],text,text,text) to service_role;
grant execute on function public.panel_pedir_codigo(text,text) to service_role;
grant execute on function public.panel_entrar(text,text,text) to service_role;
grant execute on function public.panel_sesion(text) to service_role;
