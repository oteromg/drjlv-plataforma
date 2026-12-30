import { abrir, type Mando, type Permiso } from './video';

type Clase = { id: string; titulo: string; duracion: number; terminada: boolean };
type Material = { id: string; titulo: string; curso?: string };
type Curso = { id: string; titulo: string; descripcion: string; portada: string; capitulos: { titulo: string; orden: number; clases: Clase[] }[]; materiales: Material[] };
type Inicio = { nombre: string; cursos: { id: string; titulo: string; portada: string; caduca: string; clases: number; hechas: number }[]; seguir: null | { id: string; titulo: string; capitulo: string; curso: string; portada: string; segundo: number; duracion: number }; materiales: Material[] };
type Detalle = Clase & { texto: { s: number; t: string }[]; conVideo: boolean; segundo: number; nota: string; curso: Curso; materiales: Material[] };
type Cuenta = { nombre: string; email: string; dispositivos: { id: string; nombre: string; visto: string; este: boolean }[]; pedidos: { id: string; numero: number; curso: string; caduca: string; personas: number; titular: boolean; invitados: { nombre: string; email: string }[] }[] };

const app = document.getElementById('app')!;
const $ = <T extends HTMLElement = HTMLElement>(s: string) => app.querySelector<T>(s);
/** Todo texto que viene del servidor pasa por aquí antes de entrar en la página. */
const e = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);
const ic = (n: string) => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const min = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fecha = (d: string) => new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
const foto = (p: string) => `/img/${['uci', 'auxilios', 'emergencias'].includes(p) ? p : 'uci'}.webp`;
const barra = (v: number, t: string) => `<div class="jlv-progress"><div class="jlv-progress__track" role="progressbar" aria-label="${e(t)}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100"><div class="jlv-progress__bar" style="width:${v}%"></div></div></div>`;
const logo = '<svg class="jlv-logo__mark" viewBox="0 0 64 64" aria-hidden="true"><rect class="jlv-logo__tile" width="64" height="64" rx="15"/><polyline class="jlv-logo__beat" points="8,31 18,31 27,47 37,15 43,31 56,31"/></svg>';

class Fallo extends Error { constructor(public estado: number, m: string) { super(m); } }
async function api<T>(ruta: string, method = 'GET', cuerpo?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/${ruta}`, { method, headers: cuerpo ? { 'content-type': 'application/json' } : {}, body: cuerpo ? JSON.stringify(cuerpo) : undefined }); }
  catch { throw new Fallo(0, 'No hay conexión. Comprueba internet y prueba de nuevo.'); }
  const d = await r.json().catch(() => ({}));
  if (r.ok) return d as T;
  if (r.status === 401 && ruta !== 'acceso') { entrar(); throw new Fallo(401, ''); }
  throw new Fallo(r.status, (d as { error?: string }).error || 'Algo ha fallado. Prueba de nuevo en un momento.');
}

/* ───────── Marco ───────── */
let mando: Mando | null = null;
let turno = 0; // cada pantalla nueva invalida lo que estuviera cargando la anterior
let limpiar: (() => void) | null = null;
const cerrarTodo = () => { limpiar?.(); limpiar = null; mando?.cerrar(); mando = null; };

function marco(activa: string, cuerpo: string, atras?: { a: string; t: string }) {
  const nav = [['', 'house', 'Inicio'], ['cursos', 'book-open', 'Cursos'], ['guias', 'file-text', 'Guías'], ['cuenta', 'user-round', 'Cuenta']];
  app.innerHTML = `<a class="saltar" href="#contenido">Saltar al contenido</a>
    <nav class="nav" aria-label="Academia"><a class="nav__logo jlv-logo" href="#/" aria-label="Academia, inicio">${logo}<b>Academia</b></a>
    ${nav.map(([r, i, t]) => `<a href="#/${r}" ${activa === r ? 'aria-current="page"' : ''}>${ic(i)}<span>${t}</span></a>`).join('')}</nav>
    <main id="contenido" tabindex="-1">${atras ? `<a class="atras" href="#/${atras.a}">${ic('chevron-left')}${e(atras.t)}</a>` : ''}${cuerpo}</main>`;
  const h = $('h1');
  document.title = `${h?.textContent || 'Academia'} · Dr. Juan Luis Vicente`;
  window.scrollTo(0, 0);
}

/* ───────── Entrar ───────── */
function entrar(aviso = '') {
  turno++; cerrarTodo();
  app.innerHTML = `<main class="entrar"><div class="jlv-logo">${logo}<span class="jlv-logo__text"><span class="jlv-logo__name">Dr. Juan Luis Vicente</span><span class="jlv-logo__tag">Médico UCI · Ph.D</span></span></div>
    <h1>Entra en tu academia</h1><p class="gris">Escribe el correo con el que hiciste la compra. No necesitas contraseña.</p>
    <form id="f"><div class="jlv-field"><label for="email">Correo electrónico</label><input class="jlv-input" id="email" type="email" autocomplete="email" inputmode="email" required></div>
    <p class="error" role="alert">${e(aviso)}</p><button class="jlv-btn jlv-btn--primary">Enviarme un código</button></form></main>`;
  $<HTMLFormElement>('#f')!.onsubmit = async (ev) => {
    ev.preventDefault();
    const email = $<HTMLInputElement>('#email')!.value.trim();
    await enviar(async () => { await api('acceso', 'POST', { email }); pedirCodigo(email); });
  };
}
async function enviar(hacer: () => Promise<void>) {
  const b = $<HTMLButtonElement>('form button')!, err = $('.error')!;
  b.disabled = true; err.textContent = '';
  try { await hacer(); } catch (x) { err.textContent = (x as Error).message; } finally { b.disabled = false; }
}
function pedirCodigo(email: string) {
  app.innerHTML = `<main class="entrar"><div class="jlv-logo">${logo}</div><h1>Mira tu correo</h1>
    <p class="gris">Si <b>${e(email)}</b> tiene una compra, le acabamos de enviar un código de seis números. Vale durante 10 minutos.</p>
    <form id="f"><div class="jlv-field"><label for="codigo">Código</label><input class="jlv-input codigo" id="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></div>
    <p class="error" role="alert"></p><button class="jlv-btn jlv-btn--primary">Entrar</button></form>
    <p class="gris">¿No llega? Mira en correo no deseado o <button class="enlace" id="otro">usa otro correo o pide otro código</button>.</p></main>`;
  const c = $<HTMLInputElement>('#codigo')!;
  c.focus();
  $('#otro')!.onclick = () => entrar();
  const f = $<HTMLFormElement>('#f')!;
  c.oninput = () => { if (c.value.replace(/\D/g, '').length === 6) f.requestSubmit(); };
  let en = false;
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (en) return;
    en = true;
    await enviar(async () => {
      const r = await api<{ cerrado: string | null }>('acceso', 'POST', { email, codigo: c.value });
      avisoEntrada = r.cerrado ? `Puedes usar tres dispositivos. Hemos cerrado la sesión en ${r.cerrado}.` : '';
      await ver();
    });
    en = false;
  };
}
let avisoEntrada = '';

/* ───────── Pantallas ───────── */
const filaPdf = (m: Material) => `<li class="pdf"><span class="bola">${ic('file-text')}</span><a class="pdf__t" href="/api/pdf?id=${e(m.id)}" target="_blank" rel="noopener"><b>${e(m.titulo)}</b><span>${m.curso ? e(m.curso) : 'Con tu nombre en cada página'}</span></a><a class="redondo" href="/api/pdf?id=${e(m.id)}&descargar=1" aria-label="Descargar ${e(m.titulo)}">${ic('download')}</a></li>`;
const fichaCurso = (c: Inicio['cursos'][number]) => {
  const p = c.clases ? Math.round((c.hechas / c.clases) * 100) : 0;
  return `<a class="ficha" href="#/curso/${e(c.id)}"><img src="${foto(c.portada)}" alt="" width="96" height="96" loading="lazy"><span><b>${e(c.titulo)}</b><span class="gris">${c.hechas ? `${c.hechas} de ${c.clases} clases` : c.clases ? 'Sin empezar' : 'Próximamente'}</span>${barra(p, `Progreso de ${c.titulo}`)}</span>${ic('chevron-right')}</a>`;
};
const sinCursos = `<div class="jlv-panel"><h2>Aquí verás tus cursos</h2><p>Ahora mismo no hay ningún curso activo con este correo. Si has comprado con otro, sal desde Cuenta y entra con él.</p></div>`;

async function inicio() {
  const d = await api<Inicio>('inicio');
  return () => {
    const s = d.seguir;
    const nombre = d.nombre.split(' ')[0];
    marco('', `<h1>${nombre ? `Hola, ${e(nombre)}` : 'Hola'}</h1>${avisoEntrada ? `<p class="jlv-callout">${e(avisoEntrada)}</p>` : ''}
      ${s ? `<a class="seguir" data-theme="noche" href="#/clase/${e(s.id)}"><img src="${foto(s.portada)}" alt=""><span class="seguir__t"><span>${s.segundo ? `Sigue donde lo dejaste, minuto ${min(s.segundo)}` : 'Tu siguiente clase'}</span><b>${e(s.titulo)}</b><span>${e(s.curso)}</span><span class="jlv-btn jlv-btn--primary">${ic('play')}${s.segundo ? 'Continuar' : 'Empezar'}</span></span></a>` : ''}
      ${d.cursos.length ? `<div class="dos"><section><h2>Tus cursos</h2>${d.cursos.map(fichaCurso).join('')}</section>${d.materiales.length ? `<section><h2>Tus guías</h2><ul class="lista">${d.materiales.map(filaPdf).join('')}</ul></section>` : ''}</div>` : sinCursos}`);
    avisoEntrada = '';
  };
}
async function cursos() {
  const d = await api<Inicio>('inicio');
  return () => marco('cursos', `<h1>Tus cursos</h1>${d.cursos.length ? `<div class="dos">${d.cursos.map(fichaCurso).join('')}</div>` : sinCursos}`);
}
async function guias() {
  const d = await api<Inicio>('inicio');
  return () => marco('guias', `<h1>Tus guías</h1><p class="gris">Cada guía lleva tu nombre y tu número de pedido. Es para ti: no la reenvíes.</p>${d.materiales.length ? `<ul class="lista">${d.materiales.map(filaPdf).join('')}</ul>` : '<p>Todavía no tienes guías para descargar.</p>'}`);
}
const lista = (c: Curso, ahora = '') => c.capitulos.map((k) => `<section class="cap"><h2>${k.orden}. ${e(k.titulo)}</h2>${k.clases.length ? `<ol>${k.clases.map((l) => `<li><a href="#/clase/${e(l.id)}" ${l.id === ahora ? 'aria-current="true"' : ''}><span class="punto ${l.terminada ? 'hecha' : ''}">${ic(l.terminada ? 'check' : 'play')}</span><span>${e(l.titulo)}${l.terminada ? '<span class="sr"> (terminada)</span>' : ''}</span>${l.duracion ? `<span class="gris">${min(l.duracion)}</span>` : ''}</a></li>`).join('')}</ol>` : '<p class="gris">Próximamente</p>'}</section>`).join('');

async function curso(id: string) {
  const c = await api<Curso>(`curso?id=${encodeURIComponent(id)}`);
  return () => {
    const t = c.capitulos.flatMap((k) => k.clases), h = t.filter((l) => l.terminada).length;
    marco('cursos', `<h1>${e(c.titulo)}</h1><p class="gris">${e(c.descripcion)}</p>${t.length ? `<div class="avance">${barra(Math.round((h / t.length) * 100), 'Progreso del curso')}<span class="gris">${h} de ${t.length} clases</span></div>` : ''}
      <div class="dos"><div>${lista(c)}</div>${c.materiales.length ? `<section><h2>Guías</h2><ul class="lista">${c.materiales.map(filaPdf).join('')}</ul></section>` : ''}</div>`, { a: 'cursos', t: 'Tus cursos' });
  };
}

async function clase(id: string) {
  const d = await api<Detalle>(`clase?id=${encodeURIComponent(id)}`);
  return () => {
    const mio = turno;
    const todas = d.curso.capitulos.flatMap((k) => k.clases), sig = todas[todas.findIndex((l) => l.id === id) + 1];
    const pest = [d.texto.length ? ['texto', 'Texto'] : null, d.materiales.length ? ['material', 'Guías'] : null, ['notas', 'Mis notas']].filter((x): x is string[] => !!x);
    marco('cursos', `<div class="clase"><div>
      <div class="video" id="video"></div>
      <h1>${e(d.titulo)}</h1>
      <div class="acciones"><button class="jlv-btn jlv-btn--primary" id="hecha">${sig ? 'Terminada, ir a la siguiente' : 'Terminar el curso'}${ic('arrow-right')}</button></div>
      <p class="error" role="alert" id="err"></p>
      <div class="jlv-chips" role="group" aria-label="Contenido de la clase">${pest.map(([k, t], i) => `<button class="jlv-chip" data-p="${k}" aria-pressed="${!i}">${t}</button>`).join('')}</div>
      <div data-panel="texto" class="texto">${d.texto.map((x) => `<button data-s="${Number(x.s) || 0}">${e(x.t)}</button>`).join('')}</div>
      <div data-panel="material"><ul class="lista">${d.materiales.map(filaPdf).join('')}</ul></div>
      <div data-panel="notas"><div class="jlv-field"><label for="nota">Solo las ves tú</label><textarea class="jlv-input" id="nota" maxlength="5000" rows="6">${e(d.nota)}</textarea><span class="jlv-field__hint" id="nota-ok" role="status"></span></div></div>
      </div><aside aria-label="Clases del curso">${lista(d.curso, id)}</aside></div>`, { a: `curso/${d.curso.id}`, t: d.curso.titulo });

    const ver1 = (k: string) => { app.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== k)); app.querySelectorAll('[data-p]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.p === k))); };
    ver1(pest[0][0]);
    app.querySelectorAll<HTMLElement>('[data-p]').forEach((b) => (b.onclick = () => ver1(b.dataset.p!)));

    // Notas: se guardan solas al parar de escribir y al salir de la clase.
    const nota = $<HTMLTextAreaElement>('#nota')!, ok = $('#nota-ok')!;
    let guardada = d.nota, espera = 0;
    const guardar = async () => {
      clearTimeout(espera);
      const v = nota.value;
      if (v === guardada) return;
      try { await api('clase', 'POST', { id, nota: v }); guardada = v; ok.textContent = 'Guardado'; } catch (x) { ok.textContent = (x as Error).message; }
    };
    nota.oninput = () => { ok.textContent = ''; clearTimeout(espera); espera = window.setTimeout(guardar, 900); };

    const caja = $('#video')!;
    let seg = d.segundo >= d.duracion - 5 && d.duracion ? 0 : d.segundo, viendo = false, ocupado = false;
    const frases = [...app.querySelectorAll<HTMLElement>('[data-s]')];
    const marcar = (s: number) => { let a = -1; frases.forEach((f, i) => { if (Number(f.dataset.s) <= s) a = i; }); frases.forEach((f, i) => f.classList.toggle('ahora', i === a)); };
    const latir = async () => {
      try {
        const r = await api<{ sigue: boolean }>('video', 'PUT', { id, segundo: Math.floor(seg) });
        if (mio === turno && !r.sigue && viendo) { viendo = false; mando?.cerrar(); mando = null; tapa('Se está viendo un vídeo en otro dispositivo.', 'Ver aquí', true); }
      } catch { /* sin conexión un momento: se reintenta en el siguiente latido */ }
    };
    const reloj = window.setInterval(() => { if (viendo) void latir(); }, 15000);
    limpiar = () => { clearInterval(reloj); void guardar(); if (viendo) void latir(); viendo = false; };

    const tapa = (texto: string, boton: string, forzar: boolean) => {
      caja.innerHTML = `<div class="tapa"><img src="${foto(d.curso.portada)}" alt=""><div>${texto ? `<p role="status">${e(texto)}</p>` : ''}${boton ? `<button class="jlv-btn jlv-btn--primary">${ic('play')}${boton}</button>` : ''}</div></div>`;
      const b = caja.querySelector('button');
      if (b) b.onclick = () => { b.disabled = true; void empezar(forzar); };
    };
    const empezar = async (forzar: boolean) => {
      if (ocupado) return;
      ocupado = true;
      try {
        const p = await api<Permiso>('video', 'POST', { id, forzar });
        if (mio !== turno) return;
        const m = await abrir(caja, p, seg, {
          tiempo: (s) => { seg = s; marcar(s); },
          play: () => { viendo = true; },
          pausa: () => { if (viendo) { viendo = false; void latir(); } },
          fin: () => { viendo = false; seg = 0; void api('clase', 'POST', { id, terminada: true }).catch(() => {}); },
        });
        if (mio !== turno) m.cerrar(); else mando = m;
      } catch (x) {
        if (mio !== turno) return;
        const f = x as Fallo;
        if (f.estado === 409) tapa('Se está viendo un vídeo en otro dispositivo. Si sigues aquí, se parará allí.', 'Ver aquí', true);
        else tapa(f.estado ? f.message : f.message || 'No se ha podido abrir el vídeo.', 'Reintentar', forzar);
      } finally { ocupado = false; }
    };
    if (d.conVideo) tapa('', seg ? `Continuar en ${min(seg)}` : 'Ver la clase', false); else tapa('Este vídeo todavía no está listo.', '', false);
    marcar(seg);
    frases.forEach((f) => (f.onclick = () => { seg = Number(f.dataset.s); marcar(seg); if (mando) mando.ir(seg); else void empezar(false); }));

    const hecha = $<HTMLButtonElement>('#hecha')!;
    hecha.onclick = async () => {
      hecha.disabled = true;
      try { await api('clase', 'POST', { id, terminada: true }); if (mio === turno) location.hash = sig ? `#/clase/${sig.id}` : `#/curso/${d.curso.id}`; }
      catch (x) { hecha.disabled = false; const er = $('#err'); if (er) er.textContent = (x as Error).message; }
    };
  };
}

async function cuenta() {
  const d = await api<Cuenta>('cuenta');
  return () => {
    marco('cuenta', `<h1>Tu cuenta</h1><p class="gris">${e(d.nombre)}${d.nombre ? ' · ' : ''}${e(d.email)}</p><div class="dos">
      <section><h2>Tus compras</h2>${d.pedidos.map((p) => `<div class="jlv-panel compra"><h3>${e(p.curso)}</h3><p>Pedido ${p.numero}. Tienes acceso hasta el ${fecha(p.caduca)}.</p>
        ${p.titular && p.personas > 1 ? `<h4>Accesos para tu familia</h4><ul class="familia"><li>${e(d.nombre || d.email)} (tú)</li>${p.invitados.map((i) => `<li>${e(i.nombre || i.email)}</li>`).join('')}</ul>
        ${p.invitados.length + 1 < p.personas ? `<form data-pedido="${e(p.id)}"><div class="jlv-field"><label for="n-${p.numero}">Nombre</label><input class="jlv-input" id="n-${p.numero}" name="nombre" maxlength="80" required></div><div class="jlv-field"><label for="c-${p.numero}">Correo</label><input class="jlv-input" id="c-${p.numero}" name="email" type="email" required></div><p class="error" role="alert"></p><button class="jlv-btn jlv-btn--secondary">${ic('plus')}Invitar</button></form>` : ''}` : ''}</div>`).join('') || '<p>No hay compras activas con este correo.</p>'}</section>
      <section><h2>Tus dispositivos</h2><p class="gris">Puedes usar tres a la vez.</p><ul class="lista">${d.dispositivos.map((x) => `<li class="disp"><span class="bola">${ic('smartphone')}</span><span><b>${e(x.nombre)}</b><span class="gris">${x.este ? 'Este dispositivo' : `Usado el ${fecha(x.visto)}`}</span></span>${x.este ? '' : `<button class="enlace" data-cerrar="${e(x.id)}" aria-label="Cerrar sesión en ${e(x.nombre)}">Cerrar</button>`}</li>`).join('')}</ul>
      <button class="jlv-btn jlv-btn--secondary" id="salir">${ic('log-out')}Salir de la academia</button><p class="error" role="alert" id="err"></p></section></div>`);
    const mal = (x: unknown) => { const er = $('#err'); if (er) er.textContent = (x as Error).message; };
    $('#salir')!.onclick = () => api('acceso', 'DELETE').then(() => entrar(), mal);
    app.querySelectorAll<HTMLElement>('[data-cerrar]').forEach((b) => (b.onclick = () => api(`cuenta?sesion=${b.dataset.cerrar}`, 'DELETE').then(() => ver(), mal)));
    app.querySelectorAll<HTMLFormElement>('form[data-pedido]').forEach((f) => (f.onsubmit = async (ev) => {
      ev.preventDefault();
      const b = f.querySelector('button')!, er = f.querySelector('.error')!, q = new FormData(f);
      b.disabled = true; er.textContent = '';
      try { await api('cuenta', 'POST', { pedido: f.dataset.pedido, nombre: q.get('nombre'), email: q.get('email') }); await ver(); }
      catch (x) { er.textContent = (x as Error).message; b.disabled = false; }
    }));
  };
}

/* ───────── Rutas ───────── */
async function ver() {
  const mio = ++turno;
  const [, r = '', id = ''] = location.hash.split('/');
  cerrarTodo();
  try {
    const pintar = await (r === 'curso' ? curso(decodeURIComponent(id)) : r === 'clase' ? clase(id) : r === 'cursos' ? cursos() : r === 'guias' ? guias() : r === 'cuenta' ? cuenta() : inicio());
    if (mio !== turno) return;
    pintar();
    if (mio > 1) document.getElementById('contenido')?.focus({ preventScroll: true });
  } catch (x) {
    if (mio !== turno || (x as Fallo).estado === 401) return;
    marco('-', `<h1>No se ha podido abrir</h1><p>${e((x as Error).message)}</p><p><a class="jlv-btn jlv-btn--primary" href="#/">Ir al inicio</a> <button class="jlv-btn jlv-btn--secondary" id="otra">Reintentar</button></p>`);
    $('#otra')!.onclick = () => void ver();
  }
}
addEventListener('hashchange', () => { if (location.hash.startsWith('#/') || !location.hash) void ver(); });
void ver();
