-- Academia (30 dic 2026): cursos de pago, alumnos, pedidos, permisos, dispositivos y progreso.
-- Las tablas viven en el esquema `academia`, que la API de Supabase no expone. El servidor solo llama a las funciones
-- public.academia_*, y cada una comprueba el permiso del alumno dentro de la base de datos.

create schema if not exists academia;

-- ───────────── Contenido ─────────────
create table academia.cursos (
  id          text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,48}$'),   -- mismo id que en productos.ts
  titulo      text not null,
  descripcion text not null default '',
  portada     text not null default 'uci',
  estado      text not null default 'borrador' check (estado in ('borrador','publicado')),
  personas    smallint not null default 1 check (personas between 1 and 10),   -- accesos por compra (titular incluido)
  meses       smallint not null default 12 check (meses between 1 and 120),    -- duración del acceso
  orden       smallint not null default 0
);
create table academia.capitulos (
  id       uuid primary key default gen_random_uuid(),
  curso_id text not null references academia.cursos(id) on delete cascade,
  titulo   text not null,
  orden    smallint not null,
  unique (curso_id, orden)
);
create table academia.clases (
  id          uuid primary key default gen_random_uuid(),
  capitulo_id uuid not null references academia.capitulos(id) on delete cascade,
  titulo      text not null,
  orden       smallint not null,
  duracion    integer not null default 0,           -- segundos
  video       text not null default '',             -- id de VdoCipher, o 'prueba:<url>' para un vídeo público de prueba
  texto       jsonb not null default '[]'::jsonb,    -- [{"s": segundo, "t": "frase"}]
  estado      text not null default 'borrador' check (estado in ('borrador','publicado')),
  unique (capitulo_id, orden)
);
create table academia.materiales (
  id          uuid primary key default gen_random_uuid(),
  curso_id    text not null references academia.cursos(id) on delete cascade,
  capitulo_id uuid references academia.capitulos(id) on delete cascade,   -- null = de todo el curso
  titulo      text not null,
  ruta        text not null,                        -- ruta en el almacén privado `academia`
  version     smallint not null default 1,          -- súbela al cambiar el archivo: se vuelven a generar las copias
  estado      text not null default 'borrador' check (estado in ('borrador','publicado')),
  orden       smallint not null default 0
);

-- ───────────── Personas y permisos ─────────────
create table academia.alumnos (
  id         uuid primary key default gen_random_uuid(),
  email      extensions.citext not null unique,
  nombre     text not null default '',
  bloqueado  boolean not null default false,
  created_at timestamptz not null default now()
);
create table academia.pedidos (
  id         uuid primary key default gen_random_uuid(),
  numero     bigint generated always as identity (start with 2001) unique,
  titular_id uuid not null references academia.alumnos(id) on delete restrict,
  curso_id   text not null references academia.cursos(id) on delete restrict,
  origen     text not null default 'manual' check (origen in ('manual','stripe')),
  referencia text unique,                           -- id de Stripe: evita duplicar un pedido
  centimos   integer not null default 0,
  estado     text not null default 'activo' check (estado in ('activo','devuelto')),
  caduca     timestamptz not null,
  created_at timestamptz not null default now()
);
create table academia.accesos (                     -- quién entra con cada pedido
  pedido_id  uuid not null references academia.pedidos(id) on delete cascade,
  alumno_id  uuid not null references academia.alumnos(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (pedido_id, alumno_id)
);
create index accesos_alumno on academia.accesos (alumno_id);
create index pedidos_titular on academia.pedidos (titular_id);

-- ───────────── Entrada y dispositivos ─────────────
create table academia.codigos (
  id         bigint generated always as identity primary key,
  alumno_id  uuid not null references academia.alumnos(id) on delete cascade,
  hash       text not null,
  intentos   smallint not null default 0,
  usado      boolean not null default false,
  created_at timestamptz not null default now()
);
create index codigos_alumno on academia.codigos (alumno_id, created_at desc);
create table academia.sesiones (
  id          uuid primary key default gen_random_uuid(),
  hash        text not null unique,
  alumno_id   uuid not null references academia.alumnos(id) on delete cascade,
  dispositivo text not null default '',
  visto       timestamptz not null default now(),
  caduca      timestamptz not null default now() + interval '60 days',
  created_at  timestamptz not null default now()
);
create index sesiones_alumno on academia.sesiones (alumno_id);

-- ───────────── Uso ─────────────
create table academia.reproducciones (              -- un solo vídeo a la vez por persona
  alumno_id uuid primary key references academia.alumnos(id) on delete cascade,
  sesion_id uuid not null references academia.sesiones(id) on delete cascade,
  clase_id  uuid not null references academia.clases(id) on delete cascade,
  latido    timestamptz not null default now()
);
create table academia.progreso (
  alumno_id  uuid not null references academia.alumnos(id) on delete cascade,
  clase_id   uuid not null references academia.clases(id) on delete cascade,
  segundo    integer not null default 0,
  terminada  boolean not null default false,
  nota       text not null default '' check (char_length(nota) <= 5000),
  updated_at timestamptz not null default now(),
  primary key (alumno_id, clase_id)
);
create table academia.registro (                    -- permisos de vídeo y descargas, para rastrear una filtración
  id         bigint generated always as identity primary key,
  alumno_id  uuid not null references academia.alumnos(id) on delete cascade,
  sesion_id  uuid,
  tipo       text not null check (tipo in ('video','pdf')),
  objeto     uuid not null,
  created_at timestamptz not null default now()
);
create index registro_alumno on academia.registro (alumno_id, tipo, created_at desc);

-- ───────────── Ayudas internas ─────────────
-- Pedido vigente que da acceso a un curso (null = sin permiso). Todas las funciones pasan por aquí.
create function academia.pedido_vigente(p_alumno uuid, p_curso text) returns uuid
language sql stable set search_path = '' as $$
  select p.id from academia.accesos a
  join academia.pedidos p on p.id = a.pedido_id
  join academia.cursos c on c.id = p.curso_id
  join academia.alumnos al on al.id = a.alumno_id
  where a.alumno_id = p_alumno and p.curso_id = p_curso and p.estado = 'activo' and p.caduca > now()
    and c.estado = 'publicado' and not al.bloqueado
  order by p.caduca desc limit 1;
$$;
create function academia.curso_de(p_clase uuid) returns text
language sql stable set search_path = '' as $$
  select k.curso_id from academia.clases c join academia.capitulos k on k.id = c.capitulo_id
  where c.id = p_clase and c.estado = 'publicado';
$$;
create function academia.puede_ver(p_alumno uuid, p_clase uuid) returns boolean
language sql stable set search_path = '' as $$
  select academia.pedido_vigente(p_alumno, academia.curso_de(p_clase)) is not null;
$$;

-- ───────────── Altas ─────────────
-- Da acceso a un curso. La usa Miguel a mano y, en la fase 2, el aviso de pago de Stripe (con su referencia).
create function public.academia_dar_acceso(p_email text, p_nombre text, p_curso text, p_origen text default 'manual', p_referencia text default null, p_centimos integer default 0)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_alumno uuid; v_pedido uuid; v_numero bigint;
begin
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo no válido' using errcode = '22023'; end if;
  insert into academia.alumnos (email, nombre) values (lower(trim(p_email))::extensions.citext, left(trim(coalesce(p_nombre, '')), 80))
  on conflict (email) do update set nombre = case when alumnos.nombre = '' then excluded.nombre else alumnos.nombre end
  returning id into v_alumno;
  insert into academia.pedidos (titular_id, curso_id, origen, referencia, centimos, caduca)
  select v_alumno, c.id, p_origen, p_referencia, p_centimos, now() + make_interval(months => c.meses) from academia.cursos c where c.id = p_curso
  on conflict (referencia) do nothing
  returning id, numero into v_pedido, v_numero;
  if v_pedido is null then
    select numero into v_numero from academia.pedidos where referencia = p_referencia;   -- aviso repetido del mismo pago
    if v_numero is null then raise exception 'no existe el curso %', p_curso using errcode = '22023'; end if;
    return v_numero;
  end if;
  insert into academia.accesos (pedido_id, alumno_id) values (v_pedido, v_alumno);
  return v_numero;
end $$;

-- ───────────── Entrada ─────────────
create function public.academia_pedir_codigo(p_email text, p_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  select id into v from academia.alumnos where email = p_email::extensions.citext and not bloqueado for update;
  if v is null then return false; end if;
  delete from academia.codigos where created_at < now() - interval '1 day';
  delete from academia.sesiones where caduca < now();
  if (select count(*) from academia.codigos where alumno_id = v and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from academia.codigos where alumno_id = v) >= 12 then return false; end if;
  insert into academia.codigos (alumno_id, hash) values (v, p_hash);
  return true;
end $$;

-- Cambia un código por una sesión. Vale el último, 10 minutos y 5 intentos. Hasta 3 dispositivos: el cuarto cierra el que lleva más sin usarse.
create function public.academia_entrar(p_email text, p_hash text, p_sesion text, p_dispositivo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a academia.alumnos; v academia.codigos; v_cerrado text;
begin
  select * into a from academia.alumnos where email = p_email::extensions.citext and not bloqueado for update;
  if a.id is null then return null; end if;
  select * into v from academia.codigos where alumno_id = a.id order by id desc limit 1 for update;
  if v.id is null or v.usado or v.intentos >= 5 or v.created_at < now() - interval '10 minutes' then return null; end if;
  if v.hash <> p_hash then
    update academia.codigos set intentos = intentos + 1 where id = v.id;
    return null;
  end if;
  update academia.codigos set usado = true where id = v.id;
  delete from academia.sesiones where alumno_id = a.id and caduca < now();
  with viejas as (
    delete from academia.sesiones where id in (
      select id from academia.sesiones where alumno_id = a.id order by visto desc offset 2)
    returning dispositivo)
  select string_agg(dispositivo, ', ') into v_cerrado from viejas;
  insert into academia.sesiones (hash, alumno_id, dispositivo) values (p_sesion, a.id, left(coalesce(p_dispositivo, ''), 60));
  return jsonb_build_object('nombre', a.nombre, 'cerrado', v_cerrado);
end $$;

create function public.academia_sesion(p_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  select s.id, s.visto, a.id as alumno, a.nombre, a.email into r
  from academia.sesiones s join academia.alumnos a on a.id = s.alumno_id
  where s.hash = p_hash and s.caduca > now() and not a.bloqueado;
  if r.id is null then return null; end if;
  if r.visto < now() - interval '5 minutes' then update academia.sesiones set visto = now() where id = r.id; end if;
  return jsonb_build_object('sesion', r.id, 'alumno', r.alumno, 'nombre', r.nombre, 'email', r.email);
end $$;

-- ───────────── Lectura ─────────────
create function public.academia_inicio(p_alumno uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mis as (
    select c.*, (select caduca from academia.pedidos where id = academia.pedido_vigente(p_alumno, c.id)) as caduca
    from academia.cursos c where academia.pedido_vigente(p_alumno, c.id) is not null
  ), cl as (
    select k.curso_id, l.id, l.titulo, l.duracion, k.titulo as capitulo, k.orden as ko, l.orden as lo,
           coalesce(g.terminada, false) as terminada, coalesce(g.segundo, 0) as segundo, g.updated_at
    from mis join academia.capitulos k on k.curso_id = mis.id
    join academia.clases l on l.capitulo_id = k.id and l.estado = 'publicado'
    left join academia.progreso g on g.clase_id = l.id and g.alumno_id = p_alumno
  )
  select jsonb_build_object(
    'cursos', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'titulo', m.titulo, 'portada', m.portada, 'caduca', m.caduca,
        'clases', (select count(*) from cl where cl.curso_id = m.id), 'hechas', (select count(*) from cl where cl.curso_id = m.id and terminada)) order by m.orden, m.titulo) from mis m), '[]'::jsonb),
    -- Sigue la última clase vista sin terminar; si no hay, la primera pendiente del último curso usado.
    'seguir', (select jsonb_build_object('id', x.id, 'titulo', x.titulo, 'capitulo', x.capitulo, 'curso', m.titulo, 'portada', m.portada, 'segundo', x.segundo, 'duracion', x.duracion)
      from cl x join mis m on m.id = x.curso_id where not x.terminada
      order by x.updated_at desc nulls last, (select max(y.updated_at) from cl y where y.curso_id = x.curso_id) desc nulls last, m.orden, x.ko, x.lo limit 1),
    'materiales', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo, 'curso', m.titulo) order by m.orden, t.orden)
      from academia.materiales t join mis m on m.id = t.curso_id where t.estado = 'publicado'), '[]'::jsonb));
$$;

create function public.academia_curso(p_alumno uuid, p_curso text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'titulo', c.titulo, 'descripcion', c.descripcion, 'portada', c.portada,
    'capitulos', coalesce((select jsonb_agg(jsonb_build_object('titulo', k.titulo, 'orden', k.orden,
      'clases', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'titulo', l.titulo, 'duracion', l.duracion, 'terminada', coalesce(g.terminada, false)) order by l.orden)
        from academia.clases l left join academia.progreso g on g.clase_id = l.id and g.alumno_id = p_alumno
        where l.capitulo_id = k.id and l.estado = 'publicado'), '[]'::jsonb)) order by k.orden)
      from academia.capitulos k where k.curso_id = c.id), '[]'::jsonb),
    'materiales', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo) order by t.orden)
      from academia.materiales t where t.curso_id = c.id and t.estado = 'publicado'), '[]'::jsonb))
  from academia.cursos c where c.id = p_curso and academia.pedido_vigente(p_alumno, c.id) is not null;
$$;

create function public.academia_clase(p_alumno uuid, p_clase uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', l.id, 'titulo', l.titulo, 'duracion', l.duracion, 'texto', l.texto, 'conVideo', l.video <> '',
    'segundo', coalesce(g.segundo, 0), 'terminada', coalesce(g.terminada, false), 'nota', coalesce(g.nota, ''),
    'curso', public.academia_curso(p_alumno, k.curso_id),
    'materiales', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'titulo', t.titulo) order by t.orden)
      from academia.materiales t where t.curso_id = k.curso_id and t.estado = 'publicado' and (t.capitulo_id is null or t.capitulo_id = k.id)), '[]'::jsonb))
  from academia.clases l join academia.capitulos k on k.id = l.capitulo_id
  left join academia.progreso g on g.clase_id = l.id and g.alumno_id = p_alumno
  where l.id = p_clase and academia.puede_ver(p_alumno, l.id);
$$;

-- ───────────── Vídeo y PDF ─────────────
-- Permiso para ver un vídeo: comprueba la compra, que no haya otro dispositivo reproduciendo y que el ritmo sea humano.
create function public.academia_permiso_video(p_alumno uuid, p_sesion uuid, p_clase uuid, p_forzar boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_pedido uuid; v_video text; v_marca text;
begin
  v_pedido := academia.pedido_vigente(p_alumno, academia.curso_de(p_clase));
  if v_pedido is null then return null; end if;
  perform 1 from academia.alumnos where id = p_alumno for update;   -- dos dispositivos a la vez: de uno en uno
  if not p_forzar and exists (select 1 from academia.reproducciones where alumno_id = p_alumno and sesion_id <> p_sesion and latido > now() - interval '45 seconds')
    then return jsonb_build_object('ocupado', true); end if;
  if (select count(*) from academia.registro where alumno_id = p_alumno and tipo = 'video' and created_at > now() - interval '1 hour') >= 60
    then return jsonb_build_object('limite', true); end if;
  insert into academia.reproducciones (alumno_id, sesion_id, clase_id) values (p_alumno, p_sesion, p_clase)
  on conflict (alumno_id) do update set sesion_id = excluded.sesion_id, clase_id = excluded.clase_id, latido = now();
  insert into academia.registro (alumno_id, sesion_id, tipo, objeto) values (p_alumno, p_sesion, 'video', p_clase);
  select video into v_video from academia.clases where id = p_clase;
  -- Nombre corto: «Carmen R. · pedido 2417». Nunca el correo.
  select trim(split_part(trim(a.nombre), ' ', 1) || coalesce(' ' || nullif(left(split_part(trim(a.nombre), ' ', 2), 1), '') || '.', '')) || ' · pedido ' || p.numero
    into v_marca from academia.alumnos a, academia.pedidos p where a.id = p_alumno and p.id = v_pedido;
  return jsonb_build_object('video', v_video, 'marca', trim(both ' ·' from v_marca));
end $$;

-- Latido cada 15 s mientras se ve un vídeo: guarda por dónde va y dice si este dispositivo puede seguir.
create function public.academia_latido(p_alumno uuid, p_sesion uuid, p_clase uuid, p_segundo integer) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not academia.puede_ver(p_alumno, p_clase) then return false; end if;
  update academia.reproducciones set latido = now(), clase_id = p_clase where alumno_id = p_alumno and sesion_id = p_sesion;
  if not found then return false; end if;
  insert into academia.progreso (alumno_id, clase_id, segundo) values (p_alumno, p_clase, greatest(0, least(p_segundo, 86400)))
  on conflict (alumno_id, clase_id) do update set segundo = excluded.segundo, updated_at = now();
  return true;
end $$;

create function public.academia_guardar(p_alumno uuid, p_clase uuid, p_terminada boolean, p_nota text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not academia.puede_ver(p_alumno, p_clase) then return false; end if;
  insert into academia.progreso (alumno_id, clase_id, terminada, nota) values (p_alumno, p_clase, coalesce(p_terminada, false), left(coalesce(p_nota, ''), 5000))
  on conflict (alumno_id, clase_id) do update set terminada = coalesce(p_terminada, progreso.terminada), nota = coalesce(left(p_nota, 5000), progreso.nota), updated_at = now();
  return true;
end $$;

create function public.academia_material(p_alumno uuid, p_sesion uuid, p_material uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if (select count(*) from academia.registro where alumno_id = p_alumno and tipo = 'pdf' and created_at > now() - interval '1 hour') >= 30
    then return jsonb_build_object('limite', true); end if;
  select jsonb_build_object('ruta', t.ruta, 'titulo', t.titulo, 'nombre', a.nombre, 'pedido', p.numero, 'copia', t.id || '/' || t.version || '/' || p.numero || '-' || a.id || '.pdf')
    into v from academia.materiales t
    join academia.pedidos p on p.id = academia.pedido_vigente(p_alumno, t.curso_id)
    join academia.alumnos a on a.id = p_alumno
    where t.id = p_material and t.estado = 'publicado';
  if v is not null then insert into academia.registro (alumno_id, sesion_id, tipo, objeto) values (p_alumno, p_sesion, 'pdf', p_material); end if;
  return v;
end $$;

-- ───────────── Cuenta ─────────────
create function public.academia_cuenta(p_alumno uuid, p_sesion uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', a.nombre, 'email', a.email,
    'dispositivos', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.dispositivo, 'visto', s.visto, 'este', s.id = p_sesion) order by s.id = p_sesion desc, s.visto desc), '[]'::jsonb) from academia.sesiones s where s.alumno_id = a.id and s.caduca > now()),
    'pedidos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'numero', p.numero, 'curso', c.titulo, 'caduca', p.caduca, 'personas', c.personas, 'titular', p.titular_id = a.id,
        -- Solo quien compró ve a sus invitados; nunca qué han visto.
        'invitados', case when p.titular_id = a.id then (select coalesce(jsonb_agg(jsonb_build_object('nombre', i.nombre, 'email', i.email) order by x2.created_at), '[]'::jsonb) from academia.accesos x2 join academia.alumnos i on i.id = x2.alumno_id where x2.pedido_id = p.id and x2.alumno_id <> a.id) else '[]'::jsonb end) order by p.numero desc), '[]'::jsonb)
      from academia.accesos x join academia.pedidos p on p.id = x.pedido_id join academia.cursos c on c.id = p.curso_id where x.alumno_id = a.id and p.estado = 'activo' and p.caduca > now()))
  from academia.alumnos a where a.id = p_alumno;
$$;

create function public.academia_cerrar_sesion(p_alumno uuid, p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from academia.sesiones where id = p_id and alumno_id = p_alumno;
$$;

-- El titular invita a una persona a su pedido. Solo si el curso admite más de una (cursos.personas).
create function public.academia_invitar(p_alumno uuid, p_pedido uuid, p_email text, p_nombre text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_curso academia.cursos; v_id uuid;
begin
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return 'correo'; end if;
  perform 1 from academia.pedidos where id = p_pedido and titular_id = p_alumno and estado = 'activo' and caduca > now() for update;
  if not found then return 'permiso'; end if;
  select c.* into v_curso from academia.cursos c join academia.pedidos p on p.curso_id = c.id where p.id = p_pedido;
  if (select count(*) from academia.accesos where pedido_id = p_pedido) >= v_curso.personas then return 'lleno'; end if;
  insert into academia.alumnos (email, nombre) values (lower(trim(p_email))::extensions.citext, left(trim(coalesce(p_nombre, '')), 80))
  on conflict (email) do update set email = excluded.email returning id into v_id;
  insert into academia.accesos (pedido_id, alumno_id) values (p_pedido, v_id) on conflict do nothing;
  if not found then return 'repetido'; end if;
  return 'ok:' || v_curso.titulo;
end $$;

-- ───────────── Seguridad ─────────────
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'academia' loop
    execute format('alter table academia.%I enable row level security', t.tablename);
  end loop;
  -- Las funciones public.academia_* solo las puede llamar el servidor.
  for t in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'academia\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', t.f);
    execute format('grant execute on function %s to service_role', t.f);
  end loop;
end $$;
revoke all on schema academia from public, anon, authenticated;
revoke all on all tables in schema academia from public, anon, authenticated;
revoke execute on all functions in schema academia from public, anon, authenticated;

-- Almacén privado de los PDF: originales y copias con nombre. Sin políticas: solo entra la clave de servicio.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('academia', 'academia', false, 52428800, array['application/pdf'])
on conflict (id) do update set public = false;

-- ───────────── Contenido inicial ─────────────
insert into academia.cursos (id, titulo, descripcion, portada, estado, orden) values
  ('guia-uci', 'Guía UCI para familias', 'Seis capítulos, en el orden en que lo vives.', 'uci', 'borrador', 1),
  ('guia-primeros-auxilios', 'Primeros auxilios para todos', '', 'auxilios', 'borrador', 2),
  ('guia-emergencias', 'Emergencias médicas. Cómo reconocerlas y actuar', '', 'emergencias', 'borrador', 3),
  ('prueba', 'Curso de prueba', 'Para comprobar la academia. No se vende.', 'uci', 'publicado', 99);
insert into academia.capitulos (curso_id, titulo, orden) values
  ('guia-uci', 'Qué es la UCI y quién es quién', 1), ('guia-uci', 'Las máquinas y los cables', 2), ('guia-uci', 'Cómo hablar con el equipo', 3),
  ('guia-uci', 'Estar al lado de tu familiar', 4), ('guia-uci', 'Cuidarte tú', 5), ('guia-uci', 'Después de la UCI', 6),
  ('prueba', 'Primer capítulo', 1);
-- Vídeo y PDF que ya son públicos en la web: sirven para probar sin exponer nada de pago.
insert into academia.clases (capitulo_id, titulo, orden, duracion, video, estado, texto)
select k.id, x.titulo, x.orden, 104, 'prueba:https://drjuanluisvicente.com/video/presentacion-720.mp4', 'publicado',
  '[{"s":0,"t":"Hola, soy Juan Luis Vicente, médico especialista en Medicina Intensiva, doctor en Biomedicina y docente universitario."},{"s":8,"t":"Y antes de nada quiero darte las gracias por haber llegado hasta aquí y darte la bienvenida a mi página web."},{"s":16,"t":"Probablemente me conozcas por alguno de mis vídeos en redes sociales."},{"s":39,"t":"Y es que creo que entender también es una forma de cuidar."},{"s":57,"t":"Aquí vas a encontrar recursos para cuidar tu salud y la de los tuyos."},{"s":92,"t":"Porque la medicina es compleja, pero entenderla no debería serlo."}]'::jsonb
from academia.capitulos k, (values ('Vídeo de presentación', 1), ('El mismo vídeo, segunda clase', 2)) as x(titulo, orden) where k.curso_id = 'prueba';
insert into academia.materiales (curso_id, titulo, ruta, estado) values
  ('prueba', 'Capítulo 1 de la Guía UCI', 'prueba:https://drjuanluisvicente.com/descargas/guia-uci-capitulo-1.pdf', 'publicado');
