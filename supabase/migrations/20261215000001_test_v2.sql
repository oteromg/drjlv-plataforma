-- Test de Reserva v2 (15 dic 2026): el resultado es la clasificación de la escala FRAIL (0–5 puntos).
-- Se mantienen los valores antiguos para no invalidar filas del borrador v1.
alter table salud.test_submissions drop constraint if exists test_submissions_resultado_check;
alter table salud.test_submissions add constraint test_submissions_resultado_check
  check (resultado in ('robusto','prefragil','fragil','baja','ajustada','buena'));
comment on column salud.test_submissions.puntuacion is 'v2: puntuación FRAIL (0–5). v1: puntos del borrador.';
comment on column salud.test_submissions.respuestas is 'Respuestas del test y, en v2, la evaluación calculada (perfil por dimensiones).';
