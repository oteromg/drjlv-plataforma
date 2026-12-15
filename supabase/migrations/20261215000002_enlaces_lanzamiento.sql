-- Enlaces cortos para calentar las redes y sondear la demanda (15 dic 2026).
-- Uso: drjuanluisvicente.com/r/<slug>. Cada clic se cuenta en clicks y cada alta guarda el enlace de origen.
insert into public.links (slug, destino) values
  ('ig-historias-uci',    '/guia-uci'),
  ('ig-historias-guias',  '/guias'),
  ('ig-historias-test',   '/test'),
  ('ig-historias-cartas', '/#cartas'),
  ('ig-reel-uci',         '/guia-uci'),
  ('ig-reel-guias',       '/guias'),
  ('tt-uci',              '/guia-uci'),
  ('tt-guias',            '/guias'),
  ('yt-uci',              '/guia-uci'),
  ('yt-guias',            '/guias'),
  ('yt-encuesta',         '/cursos-y-guias')
on conflict (slug) do nothing;
