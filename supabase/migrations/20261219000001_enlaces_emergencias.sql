-- Enlaces cortos del test de emergencias y de las palabras clave de ManyChat (19 dic 2026, lanzamiento del 23 dic).
insert into public.links (slug, destino) values
  ('ig-historias-emergencias', '/test-primeros-auxilios'),
  ('ig-reel-emergencias',      '/test-primeros-auxilios'),
  ('tt-emergencias',           '/test-primeros-auxilios'),
  ('yt-emergencias',           '/test-primeros-auxilios'),
  ('auxilios',                 '/test-primeros-auxilios'),
  ('reserva',                  '/test')
on conflict (slug) do nothing;
