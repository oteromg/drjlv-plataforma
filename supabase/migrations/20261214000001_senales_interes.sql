-- Validación de demanda (doctor, 14 dic 2026): quién dice "Me interesa" a cada producto en valoración,
-- con su perfil y si le encaja el precio previsto, y qué temas propone la gente en "¿Qué te gustaría aprender?".
create table public.interest_signals (
  id          bigint generated always as identity primary key,
  contact_id  uuid not null references public.contacts(id) on delete cascade,
  tipo        text not null check (tipo in ('producto','propuesta')),
  producto    text,
  perfil      text check (perfil in ('general','familiar','enfermeria','medicina','tcae','fisioterapia','otro-sanitario')),
  precio      text check (precio in ('si','quiza','no')),
  tema        text check (char_length(tema) <= 2000),
  novedades   boolean not null default false,
  ruta        text,
  link_slug   text references public.links(slug) on delete set null,
  created_at  timestamptz not null default now(),
  check (tipo <> 'producto' or producto is not null),
  check (tipo <> 'propuesta' or tema is not null)
);
create index interest_signals_producto on public.interest_signals (producto, created_at desc);
alter table public.interest_signals enable row level security;

-- Resumen por producto para decidir qué preparar primero.
create or replace view public.demanda_productos with (security_invoker = true) as
select producto,
       count(distinct contact_id)                                   as interesados,
       count(distinct contact_id) filter (where precio = 'si')      as precio_si,
       count(distinct contact_id) filter (where precio = 'quiza')   as precio_quiza,
       count(distinct contact_id) filter (where precio = 'no')      as precio_no,
       jsonb_object_agg(coalesce(perfil, 'sin-perfil'), n)          as por_perfil
from (
  select producto, contact_id, precio, perfil,
         count(*) over (partition by producto, perfil) as n
  from public.interest_signals where tipo = 'producto'
) s
group by producto;
