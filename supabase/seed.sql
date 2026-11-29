-- Enlaces de las biografías y del canal (atribución desde el primer día).
insert into public.initiatives (id, tipo, red, titulo) values
  ('00000000-0000-4000-8000-000000000001','bio','tiktok','Enlace de la bio de TikTok'),
  ('00000000-0000-4000-8000-000000000002','bio','instagram','Enlace de la bio de Instagram'),
  ('00000000-0000-4000-8000-000000000003','bio','youtube','Descripción del canal de YouTube')
on conflict do nothing;
insert into public.links (slug, destino, initiative_id) values
  ('tt','/','00000000-0000-4000-8000-000000000001'),
  ('ig','/','00000000-0000-4000-8000-000000000002'),
  ('yt','/','00000000-0000-4000-8000-000000000003'),
  ('test-tt','/test','00000000-0000-4000-8000-000000000001'),
  ('uci','/guia-uci','00000000-0000-4000-8000-000000000002')
on conflict do nothing;
