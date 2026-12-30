-- Pruebas de permisos de la academia. Se ejecutan en una base de datos vacía (scripts/test-academia.sh), nunca en producción.
\set ON_ERROR_STOP on
do $$
declare ana uuid; leo uuid; s1 uuid; s2 uuid; c1 uuid; oculta uuid; m uuid; ped uuid; j jsonb; n bigint; r text; i int;
begin
  n := public.academia_dar_acceso('Ana@Ejemplo.com', 'Ana Ruiz Gil', 'prueba', 'stripe', 'cs_1', 1900);
  assert n = public.academia_dar_acceso('ana@ejemplo.com', 'Ana', 'prueba', 'stripe', 'cs_1', 1900), 'un pago repetido no crea otro pedido';
  assert (select count(*) from academia.pedidos) = 1;
  begin perform public.academia_dar_acceso('x@x.com', '', 'no-existe'); assert false, 'curso inexistente'; exception when invalid_parameter_value then null; end;
  select id into ana from academia.alumnos where email = 'ana@ejemplo.com';
  insert into academia.alumnos (email, nombre) values ('leo@ejemplo.com', 'Leo') returning id into leo;
  select l.id into c1 from academia.clases l order by orden limit 1;
  select id into m from academia.materiales limit 1;
  insert into academia.clases (capitulo_id, titulo, orden) select capitulo_id, 'borrador', 9 from academia.clases where id = c1 returning id into oculta;

  -- Códigos
  assert not public.academia_pedir_codigo('nadie@ejemplo.com', 'h');
  assert public.academia_pedir_codigo('ana@ejemplo.com', 'bueno');
  for i in 1..5 loop assert public.academia_entrar('ana@ejemplo.com', 'malo', 't', 'x') is null; end loop;
  assert public.academia_entrar('ana@ejemplo.com', 'bueno', 't', 'x') is null, 'a los 5 fallos el código ya no vale';
  assert public.academia_pedir_codigo('ana@ejemplo.com', 'c2');
  assert public.academia_entrar('ana@ejemplo.com', 'c2', 't1', 'iPhone') ->> 'nombre' = 'Ana Ruiz Gil';
  assert public.academia_entrar('ana@ejemplo.com', 'c2', 't9', 'x') is null, 'un código se usa una vez';
  assert public.academia_pedir_codigo('ana@ejemplo.com', 'c3');
  update academia.codigos set created_at = now() - interval '11 minutes' where hash = 'c3';
  assert public.academia_entrar('ana@ejemplo.com', 'c3', 't9', 'x') is null, 'el código caduca';
  assert public.academia_pedir_codigo('ana@ejemplo.com', 'c4') and public.academia_pedir_codigo('ana@ejemplo.com', 'c5');
  assert not public.academia_pedir_codigo('ana@ejemplo.com', 'c6'), 'máximo 5 códigos por hora';
  -- Dispositivos
  update academia.sesiones set visto = now() - interval '3 days' where hash = 't1';
  for i in 2..4 loop
    delete from academia.codigos; insert into academia.codigos (alumno_id, hash) values (ana, 'k');
    j := public.academia_entrar('ana@ejemplo.com', 'k', 't' || i, 'Disp ' || i);
  end loop;
  assert j ->> 'cerrado' = 'iPhone', 'el cuarto dispositivo cierra el más antiguo';
  assert (select count(*) from academia.sesiones where alumno_id = ana) = 3;
  assert public.academia_sesion('t1') is null and public.academia_sesion('t2') is not null;
  select id into s1 from academia.sesiones where hash = 't2'; select id into s2 from academia.sesiones where hash = 't3';

  -- Sin compra no hay nada
  assert jsonb_array_length(public.academia_inicio(leo) -> 'cursos') = 0 and public.academia_inicio(leo) ->> 'seguir' is null;
  assert public.academia_curso(leo, 'prueba') is null and public.academia_clase(leo, c1) is null;
  assert public.academia_permiso_video(leo, s1, c1, true) is null and public.academia_material(leo, s1, m) is null;
  assert not public.academia_latido(leo, s1, c1, 5) and not public.academia_guardar(leo, c1, true, null);
  -- Con compra, sí, menos los borradores
  assert public.academia_curso(ana, 'guia-uci') is null, 'solo el curso comprado';
  assert public.academia_clase(ana, oculta) is null and public.academia_permiso_video(ana, s1, oculta, true) is null, 'borrador oculto';
  assert public.academia_clase(ana, c1) ->> 'titulo' = 'Vídeo de presentación';
  assert (public.academia_clase(ana, c1))::text not like '%prueba:%', 'el identificador del vídeo no sale con la clase';
  j := public.academia_permiso_video(ana, s1, c1, false);
  assert j ->> 'marca' = 'Ana R. · pedido ' || n, j::text;
  -- Un vídeo a la vez
  assert public.academia_permiso_video(ana, s2, c1, false) ? 'ocupado';
  assert public.academia_permiso_video(ana, s2, c1, true) ? 'video';
  assert not public.academia_latido(ana, s1, c1, 30), 'el primer dispositivo se para';
  assert public.academia_latido(ana, s2, c1, 40);
  assert (public.academia_inicio(ana) -> 'seguir' ->> 'segundo')::int = 40;
  assert public.academia_guardar(ana, c1, null, 'mi nota') and public.academia_guardar(ana, c1, true, null);
  assert public.academia_clase(ana, c1) ->> 'nota' = 'mi nota';
  assert (public.academia_inicio(ana) -> 'cursos' -> 0 ->> 'hechas')::int = 1;
  assert public.academia_inicio(ana) -> 'seguir' ->> 'titulo' like 'El mismo%';
  -- Invitados
  select id into ped from academia.pedidos;
  assert public.academia_invitar(ana, ped, 'leo@ejemplo.com', 'Leo') = 'lleno', 'por defecto, una persona por compra';
  update academia.cursos set personas = 2 where id = 'prueba';
  assert public.academia_invitar(leo, ped, 'otro@ejemplo.com', '') = 'permiso', 'solo invita quien compró';
  r := public.academia_invitar(ana, ped, 'leo@ejemplo.com', 'Leo'); assert r like 'ok:%', r;
  assert public.academia_curso(leo, 'prueba') is not null;
  assert public.academia_cuenta(leo, s1) -> 'pedidos' -> 0 -> 'invitados' = '[]'::jsonb;
  assert public.academia_invitar(ana, ped, 'mas@ejemplo.com', '') = 'lleno';
  -- Nadie cierra sesiones ajenas
  perform public.academia_cerrar_sesion(leo, s1); assert public.academia_sesion('t2') is not null;
  -- Límite de permisos y pérdida de acceso
  insert into academia.registro (alumno_id, tipo, objeto) select ana, 'video', c1 from generate_series(1, 60);
  assert public.academia_permiso_video(ana, s2, c1, false) ? 'limite';
  update academia.pedidos set caduca = now() - interval '1 second';
  assert public.academia_clase(ana, c1) is null and public.academia_clase(leo, c1) is null, 'caducado';
  update academia.pedidos set caduca = now() + interval '1 day', estado = 'devuelto';
  assert public.academia_clase(ana, c1) is null and public.academia_material(ana, s1, m) is null, 'devuelto';
  update academia.pedidos set estado = 'activo'; update academia.alumnos set bloqueado = true where id = ana;
  assert public.academia_clase(ana, c1) is null and public.academia_sesion('t2') is null, 'bloqueado';
end $$;
-- Ni anon ni authenticated pueden tocar nada
do $$ declare f record; rol text; begin
  foreach rol in array array['anon','authenticated'] loop
    assert not has_schema_privilege(rol, 'academia', 'usage');
    for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.proname like 'academia\_%' or n.nspname = 'academia' loop
      assert not has_function_privilege(rol, f.oid, 'execute'), f.oid::regprocedure::text;
    end loop;
  end loop;
end $$;
\echo Permisos de la academia: OK
