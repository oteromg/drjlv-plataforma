-- Plataforma Dr. Juan Luis Vicente · fase 1: contactos, consentimientos, atribución y test.
-- Todo se escribe desde el servidor (Cloudflare Pages Functions con la clave de servicio).
-- RLS activado en todas las tablas y sin políticas para anon/authenticated: nadie lee ni escribe desde el navegador.

create schema if not exists extensions;
create extension if not exists citext with schema extensions;

-- Iniciativas: cada pieza que trae tráfico (vídeo, post, email, bio, campaña).
create table public.initiatives (
  id           uuid primary key default gen_random_uuid(),
  tipo         text not null check (tipo in ('video','post','email','bio','campana','prensa','otro')),
  red          text check (red in ('tiktok','instagram','youtube','linkedin','email','web','prensa','otro')),
  titulo       text not null,
  url          text,
  pilar        text,
  publicado_en date,
  created_at   timestamptz not null default now()
);

-- Enlaces cortos /r/<slug>: cada uno apunta a una ruta de la web y pertenece a una iniciativa.
create table public.links (
  slug          text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}$'),
  destino       text not null default '/' check (destino like '/%'),
  initiative_id uuid references public.initiatives(id) on delete set null,
  activo        boolean not null default true,
  created_at    timestamptz not null default now()
);

-- Clics en /r/. Sin IP ni identificadores personales: solo país (Cloudflare) y origen.
create table public.clicks (
  id         bigint generated always as identity primary key,
  link_slug  text not null references public.links(slug) on delete cascade,
  pais       text,
  referer    text,
  dispositivo text check (dispositivo in ('movil','escritorio','tableta','otro')),
  created_at timestamptz not null default now()
);
create index clicks_link_fecha on public.clicks (link_slug, created_at desc);

-- Contactos (lista de correo). Un contacto por email.
create table public.contacts (
  id            uuid primary key default gen_random_uuid(),
  email         extensions.citext not null unique,
  nombre        text,
  estado        text not null default 'pendiente' check (estado in ('pendiente','confirmado','baja')),
  origen_link   text references public.links(slug) on delete set null,
  primera_ruta  text,
  brevo_id      bigint,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Intereses declarados (qué formulario rellenó): general, test, guia-uci, prehab, lanzamientos...
create table public.contact_interests (
  contact_id uuid not null references public.contacts(id) on delete cascade,
  interes    text not null,
  ruta       text,
  link_slug  text references public.links(slug) on delete set null,
  created_at timestamptz not null default now(),
  primary key (contact_id, interes)
);

-- Registro de consentimientos (RGPD): qué texto aceptó, cuándo y para qué.
create table public.consents (
  id            bigint generated always as identity primary key,
  contact_id    uuid not null references public.contacts(id) on delete cascade,
  finalidad     text not null check (finalidad in ('marketing','datos_salud','contacto')),
  texto_version text not null,
  otorgado      boolean not null,
  created_at    timestamptz not null default now()
);
create index consents_contact on public.consents (contact_id, finalidad, created_at desc);

-- Mensajes del formulario de empresas y prensa.
create table public.contact_requests (
  id           bigint generated always as identity primary key,
  nombre       text not null,
  email        extensions.citext not null,
  organizacion text,
  motivo       text not null,
  mensaje      text,
  link_slug    text references public.links(slug) on delete set null,
  atendido     boolean not null default false,
  created_at   timestamptz not null default now()
);

-- Analítica propia sin cookies: visitas agregadas por día, ruta, origen y enlace.
create table public.pageviews_daily (
  dia           date not null,
  ruta          text not null,
  referer_host  text not null default '',
  link_slug     text not null default '',
  visitas       integer not null default 0,
  primary key (dia, ruta, referer_host, link_slug)
);

create or replace function public.track_pageview(p_ruta text, p_referer_host text, p_link_slug text)
returns void language sql security definer set search_path = public as $$
  insert into public.pageviews_daily as pv (dia, ruta, referer_host, link_slug, visitas)
  values (current_date, left(p_ruta, 200), left(coalesce(p_referer_host, ''), 120), left(coalesce(p_link_slug, ''), 50), 1)
  on conflict (dia, ruta, referer_host, link_slug) do update set visitas = pv.visitas + 1;
$$;

-- Zona de salud: separada del resto, solo accesible con la clave de servicio.
create schema if not exists salud;

create table salud.test_submissions (
  id           uuid primary key default gen_random_uuid(),
  contact_id   uuid not null references public.contacts(id) on delete cascade,
  version_test text not null,
  respuestas   jsonb not null,
  puntuacion   smallint not null check (puntuacion between 0 and 100),
  resultado    text not null check (resultado in ('baja','ajustada','buena')),
  created_at   timestamptz not null default now()
);
create index test_contact on salud.test_submissions (contact_id, created_at desc);

-- Alta o actualización de un contacto con su interés y consentimientos, en una sola llamada.
-- p_texto_marketing nulo = no aceptó la lista (p. ej. solo quiere el informe del test).
create or replace function public.registrar_contacto(
  p_email text, p_nombre text, p_interes text, p_ruta text, p_link_slug text,
  p_texto_marketing text, p_texto_salud text default null,
  p_test jsonb default null
) returns uuid language plpgsql security definer set search_path = public, salud, extensions as $$
declare
  v_id uuid;
  v_link text := (select slug from public.links where slug = nullif(p_link_slug, '') and activo);
begin
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'email no válido' using errcode = '22023';
  end if;

  insert into public.contacts (email, nombre, origen_link, primera_ruta)
  values (lower(trim(p_email)), nullif(trim(p_nombre), ''), v_link, p_ruta)
  on conflict (email) do update
    set nombre = coalesce(excluded.nombre, contacts.nombre),
        estado = case when contacts.estado = 'baja' then 'pendiente' else contacts.estado end,
        updated_at = now()
  returning id into v_id;

  insert into public.contact_interests (contact_id, interes, ruta, link_slug)
  values (v_id, p_interes, p_ruta, v_link)
  on conflict do nothing;

  if p_texto_marketing is not null then
    insert into public.consents (contact_id, finalidad, texto_version, otorgado)
    values (v_id, 'marketing', p_texto_marketing, true);
  end if;

  if p_test is not null then
    if p_texto_salud is null then
      raise exception 'falta el consentimiento de datos de salud' using errcode = '22023';
    end if;
    insert into public.consents (contact_id, finalidad, texto_version, otorgado)
    values (v_id, 'datos_salud', p_texto_salud, true);
    insert into salud.test_submissions (contact_id, version_test, respuestas, puntuacion, resultado)
    values (v_id, p_test->>'version', p_test->'respuestas', (p_test->>'puntuacion')::smallint, p_test->>'resultado');
  end if;

  return v_id;
end $$;

-- Derecho de supresión: borra el contacto y, en cascada, sus respuestas del test.
create or replace function public.borrar_contacto(p_email text) returns boolean
language sql security definer set search_path = public, extensions as $$
  with d as (delete from public.contacts where email = lower(trim(p_email)) returning 1)
  select exists(select 1 from d);
$$;

-- Atribución: clics, contactos y visitas por iniciativa.
create or replace view public.atribucion_iniciativas with (security_invoker = true) as
select i.id, i.titulo, i.red, i.tipo, i.publicado_en,
       count(distinct c.id)  as clics,
       count(distinct ct.id) as contactos
from public.initiatives i
left join public.links l   on l.initiative_id = i.id
left join public.clicks c  on c.link_slug = l.slug
left join public.contacts ct on ct.origen_link = l.slug
group by i.id;

-- Seguridad: RLS en todo, sin políticas públicas; funciones solo para service_role.
alter table public.initiatives        enable row level security;
alter table public.links              enable row level security;
alter table public.clicks             enable row level security;
alter table public.contacts           enable row level security;
alter table public.contact_interests  enable row level security;
alter table public.consents           enable row level security;
alter table public.contact_requests   enable row level security;
alter table public.pageviews_daily    enable row level security;
alter table salud.test_submissions    enable row level security;

revoke all on schema salud from public, anon, authenticated;
revoke all on all tables in schema salud from public, anon, authenticated;
revoke execute on function public.registrar_contacto(text,text,text,text,text,text,text,jsonb) from public, anon, authenticated;
revoke execute on function public.borrar_contacto(text) from public, anon, authenticated;
revoke execute on function public.track_pageview(text,text,text) from public, anon, authenticated;
grant usage on schema salud to service_role;
grant all on all tables in schema salud to service_role;
grant execute on function public.registrar_contacto(text,text,text,text,text,text,text,jsonb) to service_role;
grant execute on function public.borrar_contacto(text) to service_role;
grant execute on function public.track_pageview(text,text,text) to service_role;
