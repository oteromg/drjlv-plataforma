-- El panel cuenta también como visitas las de antes del 25 dic 2026 que llegaron desde otra web o red:
-- solo la primera página traía ese origen, así que cada una es una visita. Las que no traían origen mezclan
-- visitas directas y paso de una página a otra: siguen contando solo como páginas vistas.
create or replace view public.panel_actividad with (security_invoker = true) as
select dia, evento, ruta, objeto, origen, link_slug, dispositivo, pais, n, entradas, public.canal_de(link_slug, origen) as canal
from public.eventos_diarios
union all
select dia, 'pagina', ruta, '', o.origen, link_slug, '', '', visitas,
       case when o.origen <> '' then visitas else 0 end,
       public.canal_de(link_slug, nullif(o.origen, ''))
from public.pageviews_daily
cross join lateral (select case when referer_host in ('drjuanluisvicente.com', 'drjlv-plataforma.pages.dev') then '' else referer_host end as origen) o;
