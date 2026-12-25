// Panel interno de métricas: acceso, filtros y vistas. Todo el texto que llega de la base de datos entra con textContent.
type Metrica = 'visitas' | 'paginas' | 'intentos' | 'altas' | 'personas' | 'tests' | 'clics';
type Cifras = Record<Metrica, number>;
type Producto = { id: string; titulo: string; ruta: string; precio: number; preguntaPrecio: boolean };
type Paso = [string, string, string];
type Config = {
  productos: Producto[]; perfiles: Record<string, string>;
  objetivos: Record<string, { meta: number; cuenta: 'compraria' | 'altas' }>; decision: { fecha: string; texto: string }; lanzamiento: string;
  tests: { id: string; titulo: string; ruta: string; pasos: Paso[]; opcional: Paso[] }[];
};
type Datos = {
  nombre: string; desde: string; hasta: string; hoy: string; medicion_desde: string | null;
  totales: { actual: Cifras; anterior: Cifras };
  serie: (Cifras & { dia: string })[];
  canales: { canal: string; visitas: number; visitas_antes: number; paginas: number; intentos: number; altas: number; personas: number }[];
  origenes: { canal: string; origen: string; link_slug: string; visitas: number; paginas: number; intentos: number; altas: number; personas: number }[];
  paginas: { ruta: string; paginas: number; entradas: number }[];
  dispositivos: { dispositivo: string; visitas: number }[];
  paises: { pais: string; visitas: number }[];
  eventos: { evento: string; objeto: string; n: number }[];
  enlaces: { slug: string; destino: string; canal: string; titulo: string | null; clics: number; visitas: number; intentos: number; altas: number; personas: number }[];
  productos: { interes: string; altas: number; si: number; quiza: number; no: number; perfiles: Record<string, number>; canales: Record<string, number> }[];
  ultimas: { created_at: string; interes: string; perfil: string | null; precio: string | null; canal: string; link_slug: string; ruta: string | null }[];
  temas: { created_at: string; perfil: string | null; tema: string }[];
  mensajes: { motivo: string; n: number }[];
  acumulado: { personas: number; productos: Record<string, { altas: number; compraria: number }> };
};
type Correo = { configurado: boolean; avisos: string[]; confirmados: number | null; bajas: number | null; cartas: { asunto: string; fecha: string | null; entregados: number; abiertos: number; clics: number; bajas: number }[] | null };

const cfg: Config = JSON.parse(document.getElementById('pn-config')!.textContent!);
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// ───────────── Utilidades ─────────────
type Hijo = Node | string | number | null | undefined | false;
function h(tag: string, attrs: Record<string, unknown> = {}, ...hijos: (Hijo | Hijo[])[]): HTMLElement {
  const el = document.createElement(tag);
  poner(el, attrs);
  for (const c of hijos.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
function s(tag: string, attrs: Record<string, unknown> = {}, texto?: string): SVGElement {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  poner(el, attrs);
  if (texto) el.textContent = texto;
  return el;
}
function poner(el: Element, attrs: Record<string, unknown>) {
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (v !== false && v !== undefined && v !== null) el.setAttribute(k, v === true ? '' : String(v));
  }
}
const num = (n: number) => n.toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toLocaleString('es-ES', { maximumFractionDigits: a / b < 0.1 ? 1 : 0 })} %` : '—');
const plural = (n: number, uno: string, varios: string) => `${num(n)} ${n === 1 ? uno : varios}`;
const fecha = (iso: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-ES', { timeZone: 'UTC', ...o });
const momento = (iso: string) => new Date(iso).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const sumarDias = (iso: string, n: number) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const hoyMadrid = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });

const CANALES: Record<string, string> = {
  instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', facebook: 'Facebook', whatsapp: 'WhatsApp',
  buscadores: 'Buscadores', ia: 'Asistentes de IA', correo: 'Correo', 'otras-webs': 'Otras webs', directo: 'Directo o sin identificar', 'sin-dato': 'Origen no registrado (antes del 25 dic)',
};
const canal = (c: string) => CANALES[c] ?? c;
const origenTexto = (o: string) => (o === '' ? 'Sin web de origen' : o.startsWith('app-') ? `App de ${canal(o.slice(4))}` : o);
const INTERESES: Record<string, string> = {
  ...Object.fromEntries(cfg.productos.map((p) => [p.id, p.titulo])),
  cartas: 'Cartas desde la UCI', test: 'Informe del Test de Reserva', propuesta: '¿Qué te gustaría aprender?', contacto: 'Empresas y prensa', general: 'Lista general',
};
const interes = (i: string) => INTERESES[i] ?? i;
const perfil = (p: string | null) => (!p || p === 'sin-perfil' ? 'Sin indicar' : (cfg.perfiles[p] ?? p));
const PRECIO: Record<string, string> = { si: 'Sí', quiza: 'Quizá', no: 'No' };
const PAGINAS: Record<string, string> = {
  '/': 'Inicio', '/test': 'Test de Reserva', '/test-primeros-auxilios': 'Test de emergencias', '/cursos-y-guias': 'Cursos y guías', '/guia-uci': 'Guía UCI', '/guias': 'Guías prácticas',
  '/formacion': 'Formación sanitaria', '/club': 'Club', '/sobre-mi': 'Sobre mí', '/empresas': 'Empresas y prensa', '/gracias': 'Gracias (alta confirmada)',
};
const METRICAS: Record<Metrica, { t: string; ayuda: string }> = {
  visitas: { t: 'Visitas', ayuda: 'Veces que alguien llega a la web' },
  paginas: { t: 'Páginas vistas', ayuda: 'Todas las páginas abiertas' },
  intentos: { t: 'Clics en Me interesa', ayuda: 'Abren el formulario de un producto' },
  altas: { t: 'Apuntados a productos', ayuda: 'Una persona cuenta una vez por producto' },
  personas: { t: 'Personas nuevas', ayuda: 'Dejan su correo por primera vez' },
  tests: { t: 'Tests terminados', ayuda: 'Llegan al resultado de un test' },
  clics: { t: 'Clics en enlaces /r/', ayuda: 'Desde vídeos, historias y bios' },
};

// ───────────── Estado ─────────────
const VISTAS = { resumen: 'Resumen', trafico: 'Tráfico', enlaces: 'Enlaces', productos: 'Productos', tests: 'Tests', correo: 'Correo' } as const;
type Vista = keyof typeof VISTAS;
type Periodo = 'hoy' | '7' | '28' | '90' | 'lanzamiento' | 'fechas';
const PERIODOS: Record<Periodo, string> = { hoy: 'Hoy', 7: 'Últimos 7 días', 28: 'Últimos 28 días', 90: 'Últimos 90 días', lanzamiento: 'Desde el lanzamiento', fechas: 'Elegir fechas' };
const est = { periodo: '7' as Periodo, desde: '', hasta: '', canal: '', origen: null as string | null, link: '', metrica: 'visitas' as Metrica, producto: cfg.productos[0].id };
let datos: Datos | null = null;
let correo: Correo | { error: string } | null = null;
let turno = 0;
const vista = (): Vista => { const v = location.hash.slice(1); return v in VISTAS ? (v as Vista) : 'resumen'; };

function rango(): [string, string] {
  const hoy = hoyMadrid();
  if (est.periodo === 'fechas') return [est.desde, est.hasta];
  if (est.periodo === 'hoy') return [hoy, hoy];
  if (est.periodo === 'lanzamiento') return [cfg.lanzamiento > hoy ? hoy : cfg.lanzamiento, hoy];
  return [sumarDias(hoy, 1 - Number(est.periodo)), hoy];
}

// ───────────── Datos ─────────────
async function cargar() {
  const mio = ++turno;
  const [desde, hasta] = rango();
  const q = new URLSearchParams({ desde, hasta });
  if (est.canal) q.set('canal', est.canal);
  if (est.origen !== null) q.set('origen', est.origen);
  if (est.link) q.set('link', est.link);
  $('pn-vista').setAttribute('aria-busy', 'true');
  try {
    const r = await fetch(`/api/panel/datos?${q}`);
    if (mio !== turno) return;
    if (r.status === 401) return login();
    const j = await r.json();
    if (mio !== turno) return;
    if (!r.ok) throw new Error(j.error);
    datos = j;
    try { localStorage.setItem('equipo', '1'); } catch { /* sin almacenamiento: sus visitas sí cuentan */ }
    $('pn-aviso').hidden = true;
    $('pn-login').hidden = true; $('pn-app').hidden = false; $('pn-user').hidden = false;
    $('pn-nombre').textContent = datos!.nombre;
    pintar();
  } catch (e) {
    if (mio !== turno) return;
    $('pn-login').hidden = true; $('pn-app').hidden = false;
    $('pn-aviso').textContent = (e as Error).message || 'No se han podido leer los datos. Prueba de nuevo en un momento.';
    $('pn-aviso').hidden = false;
    pintarMarco();
  } finally {
    if (mio === turno) $('pn-vista').removeAttribute('aria-busy');
  }
}
async function cargarCorreo() {
  correo = null;
  try {
    const r = await fetch('/api/panel/correo');
    if (r.status === 401) return login();
    correo = await r.json();
  } catch { correo = { error: 'Brevo no ha respondido. Prueba de nuevo en un momento.' }; }
  if (vista() === 'correo') pintar();
}
const filtrar = (f: Partial<typeof est>) => { Object.assign(est, f); pintarMarco(); void cargar(); };

// ───────────── Piezas ─────────────
const tarjeta = (titulo: string, nota: string | null, ...hijos: Hijo[]) => h('section', { class: 'jlv-panel' }, h('div', { class: 'pn-h' }, h('h2', {}, titulo), nota && h('p', { class: 'pn-nota' }, nota)), ...hijos);
const vacio = (t: string) => h('p', { class: 'pn-vacio' }, t);

function variacion(a: number, b: number): HTMLElement {
  if (!b) return h('span', { class: 'pn-kpi__d' }, a ? 'Antes no había ninguna' : 'Tampoco había antes');
  const d = Math.round(((a - b) / b) * 100);
  return h('span', { class: 'pn-kpi__d' }, h('b', { class: d > 0 ? 'pn-sube' : d < 0 ? 'pn-baja' : '' }, d === 0 ? 'Igual' : `${d > 0 ? '▲' : '▼'} ${num(Math.abs(d))} %`), ` · antes ${num(b)}`);
}
function kpi(titulo: string, valor: string, detalle: Hijo, metrica?: Metrica): HTMLElement {
  const c = [h('span', { class: 'pn-kpi__k' }, titulo), h('span', { class: 'pn-kpi__v' }, valor), detalle];
  return metrica
    ? h('button', { class: 'pn-kpi', type: 'button', 'aria-pressed': String(est.metrica === metrica), onclick: () => { est.metrica = metrica; pintar(); } }, c)
    : h('div', { class: 'pn-kpi' }, c);
}
type Barra = { t: string; n: number; sub?: string; de?: number; clic?: () => void };
function barras(filas: Barra[], siVacio: string): HTMLElement {
  if (!filas.length) return vacio(siVacio);
  const max = Math.max(...filas.map((f) => f.de ?? f.n), 1);
  return h('ul', { class: 'pn-bars' }, filas.map((f) => h('li', {}, h(f.clic ? 'button' : 'div', { class: 'pn-bar', type: f.clic && 'button', onclick: f.clic || (() => {}) },
    h('span', { class: 'pn-bar__t' }, f.t),
    h('span', { class: 'pn-bar__n' }, num(f.n), f.sub && h('small', {}, ` ${f.sub}`)),
    h('span', { class: 'pn-bar__p', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, (f.n / (f.de ?? max)) * 100)}%`, 'data-cero': f.n === 0 }))))));
}
type Celda = Hijo | { c: string; v: Hijo };
function tabla(cab: string[], filas: Celda[][], siVacio: string, izq: number[] = []): HTMLElement {
  if (!filas.length) return vacio(siVacio);
  const cl = (i: number) => (izq.includes(i) ? 'izq' : undefined);
  return h('div', { class: 'pn-tabla', tabindex: '0', role: 'region', 'aria-label': `Tabla: ${cab[0]}` }, h('table', {},
    h('thead', {}, h('tr', {}, cab.map((c, i) => h('th', { scope: 'col', class: cl(i) }, c)))),
    h('tbody', {}, filas.map((f) => h('tr', {}, f.map((c, i) => {
      const o = c && typeof c === 'object' && !(c instanceof Node) ? c : null;
      return h('td', { class: [cl(i), o?.c].filter(Boolean).join(' ') || undefined }, o ? o.v : (c as Hijo));
    }))))));
}
const enlace = (t: string, clic: () => void) => h('button', { class: 'pn-link', type: 'button', onclick: clic }, t);

/** Evolución diaria del periodo (verde) sobre el periodo anterior (gris), en la misma escala. */
function grafico(d: Datos, m: Metrica): HTMLElement {
  const mitad = d.serie.length / 2, act = d.serie.slice(mitad), ant = d.serie.slice(0, mitad);
  if (act.length < 2) return vacio('Con un solo día no hay evolución que dibujar. Elige un periodo más largo.');
  const W = Math.max(320, Math.min(1080, $('pn-vista').clientWidth - 48)), H = 240, L = 44, R = 12, T = 12, B = 30;
  const tope = Math.max(...d.serie.map((x) => x[m]), 1);
  const base = 10 ** Math.floor(Math.log10(tope / 4 || 1)), paso = Math.max(1, [1, 2, 5, 10].map((k) => k * base).find((k) => k * 4 >= tope) ?? base * 10);
  const max = Math.ceil(tope / paso) * paso;
  const x = (i: number) => L + (i / (act.length - 1)) * (W - L - R), y = (v: number) => T + (1 - v / max) * (H - T - B);
  const linea = (xs: Datos['serie']) => xs.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[m]).toFixed(1)}`).join('');
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, tabindex: '0', role: 'img', 'aria-label': `${METRICAS[m].t} por día. Total: ${num(d.totales.actual[m])}. Usa las flechas para recorrer los días.` });
  for (let v = 0; v <= max; v += paso) svg.append(s('line', { class: 'rej', x1: L, x2: W - R, y1: y(v), y2: y(v) }), s('text', { class: 'eje', x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, num(v)));
  const cada = Math.ceil(act.length / Math.max(2, Math.floor((W - L) / 90)));
  act.forEach((p, i) => { if (i % cada === 0) svg.append(s('text', { class: 'eje', x: x(i), y: H - 8, 'text-anchor': i === 0 ? 'start' : i === act.length - 1 ? 'end' : 'middle' }, fecha(p.dia))); });
  svg.append(s('path', { class: 'area', d: `${linea(act)}L${x(act.length - 1)},${y(0)}L${x(0)},${y(0)}Z` }), s('path', { class: 'ant', d: linea(ant) }), s('path', { class: 'act', d: linea(act) }));
  const guia = s('line', { class: 'guia', y1: T, y2: H - B, visibility: 'hidden' }), pto = s('circle', { class: 'pto', r: 5, visibility: 'hidden' });
  svg.append(guia, pto);
  const tip = h('div', { class: 'pn-tip', hidden: true });
  let i = act.length - 1;
  const ver = (k: number) => {
    i = Math.max(0, Math.min(act.length - 1, k));
    poner(guia, { x1: x(i), x2: x(i), visibility: 'visible' });
    poner(pto, { cx: x(i), cy: y(act[i][m]), visibility: 'visible' });
    tip.replaceChildren(h('b', {}, num(act[i][m])), ` ${fecha(act[i].dia, { weekday: 'short', day: 'numeric', month: 'short' })}`, h('br'), `${num(ant[i][m])} el ${fecha(ant[i].dia)}`);
    tip.hidden = false;
    const izq = (x(i) / W) * 100;
    tip.style.left = `${izq}%`; tip.style.transform = izq > 60 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)';
  };
  const ocultar = () => { tip.hidden = true; [guia, pto].forEach((e) => e.setAttribute('visibility', 'hidden')); };
  const mover = (e: Event) => { const b = svg.getBoundingClientRect(); ver(Math.round(((((e as PointerEvent).clientX - b.left) / b.width) * W - L) / (W - L - R) * (act.length - 1))); };
  svg.addEventListener('pointermove', mover); svg.addEventListener('pointerdown', mover);
  svg.addEventListener('pointerleave', ocultar); svg.addEventListener('blur', ocultar); svg.addEventListener('focus', () => ver(i));
  svg.addEventListener('keydown', (e) => { const k = (e as KeyboardEvent).key; if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); ver(i + (k === 'ArrowLeft' ? -1 : 1)); } });
  return h('div', {}, h('div', { class: 'pn-graf' }, svg, tip),
    h('div', { class: 'pn-ley' }, h('span', {}, h('i'), 'Este periodo'), h('span', {}, h('i', { class: 'ant' }), `Periodo anterior (${fecha(ant[0].dia)} – ${fecha(ant[ant.length - 1].dia)})`)),
    h('details', { class: 'pn-mas' }, h('summary', {}, 'Ver los datos por día'),
      tabla(['Día', 'Visitas', 'Páginas', 'Clics en Me interesa', 'Apuntados', 'Personas nuevas', 'Tests'], [...act].reverse().map((p) => [fecha(p.dia, { weekday: 'short', day: 'numeric', month: 'short' }), num(p.visitas), num(p.paginas), num(p.intentos), num(p.altas), num(p.personas), num(p.tests)]), 'Sin datos')));
}

const ev = (d: Datos, evento: string, objeto: string) => d.eventos.find((e) => e.evento === evento && e.objeto === objeto)?.n ?? 0;
const vistas = (d: Datos, ruta: string) => d.paginas.find((p) => p.ruta === ruta)?.paginas ?? 0;
const prod = (d: Datos, id: string) => d.productos.find((p) => p.interes === id) ?? { interes: id, altas: 0, si: 0, quiza: 0, no: 0, perfiles: {}, canales: {} };

// ───────────── Claves: frases que ayudan a decidir ─────────────
function claves(d: Datos): HTMLElement {
  const out: [string, 'dato' | 'aviso'][] = [];
  const t = d.totales.actual, quedan = Math.round((Date.parse(cfg.decision.fecha) - Date.parse(d.hoy)) / 864e5);
  if (quedan >= 0) {
    // El objetivo que va más retrasado es el que pide actuar.
    const metas = Object.entries(cfg.objetivos).map(([id, o]) => ({ id, o, n: d.acumulado.productos[id]?.[o.cuenta] ?? 0 })).filter((x) => x.n < x.o.meta).sort((a, b) => a.n / a.o.meta - b.n / b.o.meta || b.o.meta - a.o.meta);
    if (metas[0]) {
      const { id, o, n } = metas[0], alDia = Math.ceil((o.meta - n) / Math.max(1, quedan));
      out.push([`${interes(id)}: ${num(n)} de ${num(o.meta)}. ${quedan ? `Para llegar al ${fecha(cfg.decision.fecha, { day: 'numeric', month: 'long' })} hacen falta unas ${num(alDia)} al día.` : 'Hoy es el día de decidir.'}`, 'aviso']);
    }
  }
  const MIN = 30; // con menos visitas, un porcentaje engaña
  const conPeso = d.canales.filter((c) => c.visitas >= MIN && !['sin-dato', 'directo'].includes(c.canal));
  const mejor = [...conPeso].sort((a, b) => b.personas / b.visitas - a.personas / a.visitas)[0];
  const mayor = [...conPeso].sort((a, b) => b.visitas - a.visitas)[0];
  if (mejor?.personas && mayor && mejor !== mayor) out.push([`${canal(mejor.canal)} convence más: deja su correo el ${pct(mejor.personas, mejor.visitas)}, frente al ${pct(mayor.personas, mayor.visitas)} de ${canal(mayor.canal)}, que es quien más visitas trae.`, 'dato']);
  else if (mayor) out.push([`${canal(mayor.canal)} es la red o web que más visitas trae: ${num(mayor.visitas)}, el ${pct(mayor.visitas, t.visitas)} del total.`, 'dato']);
  // Solo el producto que más gente pierde entre abrir el formulario y apuntarse.
  cfg.productos.map((p) => ({ p, i: ev(d, 'intento', p.id), a: prod(d, p.id).altas })).filter((x) => x.i >= 20 && x.a / x.i < 0.3).sort((x, y) => (y.i - y.a) - (x.i - x.a)).slice(0, 1).forEach(({ p, i, a }) => {
    out.push([`${p.titulo}: el formulario se abre ${num(i)} veces y se apuntan ${num(a)}. El interés está; revisad el formulario o el precio.`, 'aviso']);
  });
  d.enlaces.filter((e) => e.clics >= MIN && !e.personas).slice(0, 1).forEach((e) => out.push([`El enlace /r/${e.slug} lleva ${num(e.clics)} clics y ninguna persona nueva. Comprobad que la página responde a lo que promete el vídeo.`, 'aviso']));
  cfg.tests.forEach((x) => {
    const ini = ev(d, 'test_inicio', x.id), fin = ev(d, 'test_fin', x.id);
    if (ini >= 20 && fin / ini < 0.5) out.push([`${x.titulo}: lo termina el ${pct(fin, ini)} de quienes lo empiezan. Mirad en Tests en qué paso se van.`, 'aviso']);
  });
  if (t.visitas < MIN) out.push([`Solo hay ${plural(t.visitas, 'visita', 'visitas')} en este periodo. Es pronto para comparar canales.`, 'dato']);
  return h('ul', { class: 'pn-claves' }, out.slice(0, 5).map(([x, tipo]) => h('li', { 'data-t': tipo }, x)));
}

// ───────────── Vistas ─────────────
const filaCanal = (c: Datos['canales'][number]): Barra => ({ t: canal(c.canal), n: c.visitas, sub: c.visitas ? `· ${plural(c.personas, 'persona nueva', 'personas nuevas')}` : `· ${num(c.paginas)} páginas`, clic: () => { filtrar({ canal: c.canal, origen: null, link: '' }); location.hash = 'trafico'; } });

const pinta: Record<Vista, (d: Datos) => Hijo[]> = {
  resumen(d) {
    const a = d.totales.actual, b = d.totales.anterior;
    const k = (m: Metrica) => kpi(METRICAS[m].t, num(a[m]), variacion(a[m], b[m]), m);
    return [
      h('div', { class: 'pn-kpis pn-kpis--6' }, k('visitas'), k('intentos'), k('altas'), k('personas'), k('tests'),
        kpi('Conversión', pct(a.personas, a.visitas), h('span', { class: 'pn-kpi__d' }, `Personas nuevas entre visitas · antes ${pct(b.personas, b.visitas)}`))),
      tarjeta('En qué fijarse', null, claves(d)),
      tarjeta(`${METRICAS[est.metrica].t} por día`, `${METRICAS[est.metrica].ayuda}. Pulsa otra cifra de arriba para verla aquí.`, grafico(d, est.metrica)),
      h('div', { class: 'pn-2' },
        tarjeta('De dónde vienen', 'Visitas por canal. Pulsa uno para ver solo ese.', barras(d.canales.map(filaCanal), 'Todavía no hay visitas en este periodo.')),
        tarjeta('Camino a los objetivos', `Desde el principio, sin filtros. Para ${cfg.decision.texto} el ${fecha(cfg.decision.fecha, { day: 'numeric', month: 'long' })}.`,
          barras(Object.entries(cfg.objetivos).map(([id, o]) => ({ t: `${interes(id)}${o.cuenta === 'compraria' ? ' (dicen sí o quizá al precio)' : ''}`, n: d.acumulado.productos[id]?.[o.cuenta] ?? 0, de: o.meta, sub: `de ${num(o.meta)}`, clic: () => { est.producto = id; location.hash = 'productos'; } })), ''))),
    ];
  },

  trafico(d) {
    const salidas = d.eventos.filter((e) => e.evento === 'salida' || e.evento === 'descarga' || e.evento === 'video');
    const ACC: Record<string, (o: string) => string> = { salida: (o) => `Salen a ${canal(o)}`, video: () => 'Ven el vídeo de presentación', descarga: (o) => `Descargan ${({ 'tu_reserva_fisica.pdf': 'la guía Tu reserva física', 'guia-uci-capitulo-1.pdf': 'el capítulo 1 de la Guía UCI', 'hoja-preguntas-parte-medico.pdf': 'la hoja de preguntas para el parte médico' } as Record<string, string>)[o] ?? o}` };
    const DISP: Record<string, string> = { '': 'Sin dato', movil: 'Móvil', escritorio: 'Ordenador', tableta: 'Tableta', otro: 'Otro' };
    const paises = new Intl.DisplayNames('es', { type: 'region', fallback: 'code' });
    const pais = (p: string) => { if (!p || p === 'XX') return 'Sin dato'; if (p === 'T1') return 'Red Tor'; try { return paises.of(p) ?? p; } catch { return p; } };
    const cab = ['Visitas', 'Páginas', 'Clics en Me interesa', 'Apuntados', 'Personas nuevas', 'Conversión'];
    const cifras = (x: { visitas: number; paginas: number; intentos: number; altas: number; personas: number }) => [num(x.visitas), num(x.paginas), num(x.intentos), num(x.altas), num(x.personas), pct(x.personas, x.visitas)];
    return [
      tarjeta('Canales', 'Pulsa un canal para ver solo ese en todo el panel. Conversión: personas nuevas entre visitas.',
        tabla(['Canal', ...cab, 'Visitas antes'], d.canales.map((c) => [enlace(canal(c.canal), () => filtrar({ canal: c.canal, origen: null, link: '' })), ...cifras(c), num(c.visitas_antes)]), 'Todavía no hay visitas en este periodo.')),
      tarjeta('Webs, apps y enlaces concretos', 'El máximo detalle: la web o app exacta y el enlace /r/ por el que entraron.',
        tabla(['Origen', 'Enlace', ...cab], d.origenes.map((o) => [
          o.canal === 'sin-dato' ? 'Sin dato' : enlace(origenTexto(o.origen), () => filtrar({ canal: o.canal, origen: o.origen, link: '' })),
          o.link_slug ? enlace(`/r/${o.link_slug}`, () => filtrar({ canal: '', origen: null, link: o.link_slug })) : '—', ...cifras(o)]), 'Sin datos en este periodo.', [1])),
      h('div', { class: 'pn-2' },
        tarjeta('Páginas', 'Veces que se abre cada una y cuántas visitas empiezan en ella.', tabla(['Página', 'Vistas', 'Entradas'], d.paginas.map((p) => [PAGINAS[p.ruta] ? h('span', {}, PAGINAS[p.ruta], h('small', {}, p.ruta)) : p.ruta, num(p.paginas), num(p.entradas)]), 'Sin datos en este periodo.')),
        h('div', { class: 'pn-vista', style: 'padding:0' },
          tarjeta('Dispositivo', null, barras(d.dispositivos.map((x) => ({ t: DISP[x.dispositivo] ?? x.dispositivo, n: x.visitas, sub: `· ${pct(x.visitas, d.totales.actual.visitas)}` })), 'Sin datos en este periodo.')),
          tarjeta('País', null, barras(d.paises.slice(0, 12).map((x) => ({ t: pais(x.pais), n: x.visitas, sub: `· ${pct(x.visitas, d.totales.actual.visitas)}` })), 'Sin datos en este periodo.')),
          tarjeta('Qué más hacen', 'Descargas, vídeo y saltos a las redes.', barras(salidas.map((e) => ({ t: ACC[e.evento](e.objeto), n: e.n })), 'Sin datos en este periodo.')))),
    ];
  },

  enlaces(d) {
    const con = d.enlaces.filter((e) => e.clics || e.visitas || e.altas || e.personas), sin = d.enlaces.filter((e) => !con.includes(e));
    return [
      tarjeta('Enlaces de vídeos, historias y bios', 'Cada enlace drjuanluisvicente.com/r/… dice qué pieza trae gente que se apunta, no solo clics.',
        tabla(['Enlace', 'Canal', 'Lleva a', 'Clics', 'Visitas', 'Clics en Me interesa', 'Apuntados', 'Personas nuevas', 'Conversión'],
          con.map((e) => [h('span', {}, enlace(`/r/${e.slug}`, () => { filtrar({ canal: '', origen: null, link: e.slug }); location.hash = 'resumen'; }), e.titulo && h('small', {}, e.titulo)), canal(e.canal), e.destino, num(e.clics), num(e.visitas), num(e.intentos), num(e.altas), num(e.personas), pct(e.personas, e.visitas)]),
          'Ningún enlace /r/ se ha usado en este periodo. Sin ellos, muchas visitas de las redes aparecen como directas.', [1, 2])),
      sin.length ? tarjeta('Preparados y sin usar en este periodo', 'Listos para copiar en una historia, un vídeo o la bio.', tabla(['Enlace', 'Canal', 'Lleva a'], sin.map((e) => [`drjuanluisvicente.com/r/${e.slug}`, canal(e.canal), e.destino]), '', [1, 2])) : null,
    ];
  },

  productos(d) {
    const p = cfg.productos.find((x) => x.id === est.producto) ?? cfg.productos[0], x = prod(d, p.id), i = ev(d, 'intento', p.id);
    const o = cfg.objetivos[p.id], ac = d.acumulado.productos[p.id] ?? { altas: 0, compraria: 0 };
    const respuestas = x.si + x.quiza + x.no;
    const desc = (r: Record<string, number>, f: (k: string) => string): Barra[] => Object.entries(r).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ t: f(k), n, sub: `· ${pct(n, x.altas)}` }));
    const embudo: Barra[] = [...(p.ruta ? [{ t: `Vistas de ${PAGINAS[p.ruta] ?? p.ruta}`, n: vistas(d, p.ruta) }] : []), { t: 'Abren el formulario', n: i }, { t: 'Se apuntan', n: x.altas }];
    return [
      tarjeta('Todos los productos', 'Vistas de su página, clics en Me interesa y personas apuntadas. Pulsa uno para ver su detalle debajo.',
        tabla(['Producto', 'Su página', 'Me interesa', 'Apuntados', 'De clic a alta', 'Total histórico'],
          cfg.productos.map((q) => { const y = prod(d, q.id), n = ev(d, 'intento', q.id); return [enlace(q.titulo, () => { est.producto = q.id; pintar(); $('pn-detalle')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }), q.ruta ? num(vistas(d, q.ruta)) : '—', num(n), num(y.altas), pct(Math.min(y.altas, n), n), num(d.acumulado.productos[q.id]?.altas ?? 0)]; }), '')),
      h('div', { class: 'pn-h', id: 'pn-detalle', style: 'margin:0;scroll-margin-top:16px' }, h('h2', { class: 'h-m' }, p.titulo)),
      h('div', { class: 'pn-kpis' },
        kpi('Apuntados en el periodo', num(x.altas), h('span', { class: 'pn-kpi__d' }, `${num(ac.altas)} desde el principio`)),
        o ? kpi('Objetivo', `${num(ac[o.cuenta])} de ${num(o.meta)}`, h('span', { class: 'pn-kpi__d' }, o.cuenta === 'compraria' ? 'Dicen sí o quizá al precio' : 'Personas apuntadas')) : null,
        p.preguntaPrecio ? kpi('Ingresos si compran los del sí', `${num(x.si * p.precio)} €`, h('span', { class: 'pn-kpi__d' }, `${num(x.si)} × ${num(p.precio)} €. Orientativo: decir sí no es comprar`)) : null),
      h('div', { class: 'pn-2' },
        tarjeta('Del interés al alta', p.id === 'construye-tu-reserva' ? 'La mayoría se apunta con la casilla del informe del test, sin abrir otro formulario.' : null, barras(embudo, '')),
        p.preguntaPrecio
          ? tarjeta(`¿Pagarían ${num(p.precio)} €?`, `${num(respuestas)} de ${num(x.altas)} han contestado.`, barras(respuestas ? (['si', 'quiza', 'no'] as const).map((k) => ({ t: PRECIO[k], n: x[k], sub: `· ${pct(x[k], respuestas)}` })) : [], 'Todavía no hay respuestas en este periodo.'))
          : tarjeta('Precio', null, vacio('Ahora la web no pregunta el precio de este producto.')),
        tarjeta('Quiénes son', 'Perfil que indican al apuntarse.', barras(desc(x.perfiles, perfil), 'Nadie se ha apuntado en este periodo.')),
        tarjeta('Qué canal los trajo', null, barras(desc(x.canales, canal), 'Nadie se ha apuntado en este periodo.'))),
      tarjeta('Qué quieren aprender', 'Respuestas a «¿Qué te gustaría aprender?». Aquí salen los próximos productos.', tabla(['Tema', 'Perfil', 'Cuándo'], d.temas.map((t) => [{ c: 'txt', v: t.tema }, perfil(t.perfil), momento(t.created_at)]), 'Nadie ha propuesto temas en este periodo.', [1])),
      tarjeta('Últimas altas', 'Sin nombres ni correos: para escribir a la gente está Brevo.',
        tabla(['Cuándo', 'Se apunta a', 'Perfil', '¿Pagaría?', 'Canal', 'Enlace'], d.ultimas.map((u) => [momento(u.created_at), interes(u.interes), perfil(u.perfil), u.precio ? PRECIO[u.precio] : '—', canal(u.canal), u.link_slug ? `/r/${u.link_slug}` : '—']), 'Nadie se ha apuntado en este periodo.', [1, 2, 3, 4, 5])),
    ];
  },

  tests(d) {
    return [
      ...cfg.tests.map((t) => {
        const ini = ev(d, 'test_inicio', t.id), fin = ev(d, 'test_fin', t.id);
        const fila = ([e, o, texto]: Paso): Barra => { const n = ev(d, e, o); return { t: texto, n, sub: `· ${pct(n, ini)}`, de: Math.max(ini, 1) }; };
        const despues: Barra[] = t.id === 'reserva'
          ? [{ t: 'Descargan la guía gratuita', n: ev(d, 'descarga', 'tu_reserva_fisica.pdf') }, { t: 'Piden el informe por correo', n: prod(d, 'test').altas }, { t: 'Se apuntan a Construye tu reserva', n: prod(d, 'construye-tu-reserva').altas }]
          : ['guia-primeros-auxilios', 'guia-emergencias'].map((g) => ({ t: `Se apuntan a ${interes(g)} (desde toda la web)`, n: prod(d, g).altas }));
        return h('div', { class: 'pn-vista', style: 'padding:0' },
          h('h2', { class: 'h-m' }, t.titulo),
          h('div', { class: 'pn-kpis' }, kpi('Vistas de su página', num(vistas(d, t.ruta)), null), kpi('Lo empiezan', num(ini), h('span', { class: 'pn-kpi__d' }, `${pct(ini, vistas(d, t.ruta))} de las vistas`)), kpi('Lo terminan', num(fin), h('span', { class: 'pn-kpi__d' }, `${pct(fin, ini)} de quienes empiezan`))),
          h('div', { class: 'pn-2' },
            tarjeta('Dónde se van', 'Cuántos llegan a cada paso.', ini ? barras([...t.pasos.map(fila), fila(['test_fin', t.id, 'Ven su resultado'])], '') : vacio('Nadie lo ha empezado en este periodo.')),
            h('div', { class: 'pn-vista', style: 'padding:0' },
              tarjeta('Qué hacen después', null, barras(despues, '')),
              t.opcional.length ? tarjeta('Pruebas físicas opcionales', 'Cuántos llegan a cada una. Saltárselas no es abandonar.', ini ? barras(t.opcional.map(fila), '') : vacio('Nadie lo ha empezado en este periodo.')) : null)));
      }),
      h('p', { class: 'pn-nota' }, 'Aquí nunca aparecen las respuestas ni los resultados del Test de Reserva: son datos de salud y la política de privacidad solo permite usarlos para enviar el informe.'),
    ];
  },

  correo(d) {
    if (!correo) { return [vacio('Leyendo Brevo…')]; }
    const otras = tarjeta('Altas por formulario', 'En el periodo elegido.', barras(d.productos.map((p) => ({ t: interes(p.interes), n: p.altas })), 'Nadie se ha apuntado en este periodo.'));
    const msj = tarjeta('Mensajes de empresas y prensa', 'En el periodo elegido. Los mensajes llegan al correo.', barras(d.mensajes.map((m) => ({ t: m.motivo, n: m.n })), 'Ningún mensaje en este periodo.'));
    if ('error' in correo) return [h('p', { class: 'pn-err' }, correo.error), h('div', { class: 'pn-2' }, otras, msj)];
    if (!correo.configurado) return [vacio('Brevo no está conectado en Cloudflare.'), h('div', { class: 'pn-2' }, otras, msj)];
    const valor = (n: number | null) => (n === null ? '—' : num(n));
    return [
      ...correo.avisos.map((a) => h('p', { class: 'pn-err' }, a)),
      h('div', { class: 'pn-kpis' },
        kpi('En la lista ahora', valor(correo.confirmados), h('span', { class: 'pn-kpi__d' }, 'Han confirmado desde su correo')),
        kpi('Han dejado su correo', num(d.acumulado.personas), h('span', { class: 'pn-kpi__d' }, 'Desde el principio, confirmados o no')),
        kpi('Bajas de la lista', valor(correo.bajas), h('span', { class: 'pn-kpi__d' }, 'Desde el principio'))),
      tarjeta('Cartas enviadas', 'Las 20 últimas. Apple abre correos por su cuenta, así que fíate más de los clics que de las aperturas.',
        !correo.cartas ? vacio('No se han podido leer.') : tabla(['Asunto', 'Enviada', 'Entregados', 'Abren', 'Hacen clic', 'Bajas'], correo.cartas.map((c) => [{ c: 'txt', v: c.asunto }, c.fecha ? momento(c.fecha) : '—', num(c.entregados), `${num(c.abiertos)} · ${pct(c.abiertos, c.entregados)}`, `${num(c.clics)} · ${pct(c.clics, c.entregados)}`, num(c.bajas)]), 'Todavía no se ha enviado ninguna carta.', [1])),
      h('div', { class: 'pn-2' }, otras, msj),
    ];
  },
};

// ───────────── Marco ─────────────
function pintarMarco() {
  const v = vista();
  $('pn-tabs').replaceChildren(...(Object.keys(VISTAS) as Vista[]).map((k) => h('a', { href: `#${k}`, 'aria-current': k === v && 'page' }, VISTAS[k])));
  const activa = $('pn-tabs').querySelector<HTMLElement>('[aria-current]');
  if (activa) $('pn-tabs').scrollLeft = activa.offsetLeft - ($('pn-tabs').clientWidth - activa.offsetWidth) / 2;
  const per = h('select', { class: 'pn-sel', 'aria-label': 'Periodo', onchange: (e: Event) => {
    const p = (e.target as HTMLSelectElement).value as Periodo;
    if (p === 'fechas') [est.desde, est.hasta] = rango();
    filtrar({ periodo: p });
  } }, (Object.keys(PERIODOS) as Periodo[]).sort((a, b) => ORDEN.indexOf(a) - ORDEN.indexOf(b)).map((p) => h('option', { value: p, selected: p === est.periodo }, PERIODOS[p])));
  const dia = (k: 'desde' | 'hasta') => h('input', { class: 'pn-date', type: 'date', value: est[k], max: hoyMadrid(), 'aria-label': k === 'desde' ? 'Desde' : 'Hasta', onchange: (e: Event) => {
    const val = (e.target as HTMLInputElement).value;
    if (!val) return;
    est[k] = val;
    if (est.desde > est.hasta) est[k === 'desde' ? 'hasta' : 'desde'] = val;
    filtrar({});
  } });
  const can = h('select', { class: 'pn-sel', 'aria-label': 'Canal', onchange: (e: Event) => filtrar({ canal: (e.target as HTMLSelectElement).value, origen: null, link: '' }) },
    h('option', { value: '' }, 'Todos los canales'), Object.entries(CANALES).map(([k, t]) => h('option', { value: k, selected: k === est.canal }, t)));
  const [d1, d2] = rango();
  const quitar = (t: string, f: Partial<typeof est>) => h('button', { class: 'pn-chip', type: 'button', 'aria-label': `Quitar filtro: ${t}`, onclick: () => filtrar(f) }, t, h('span', { 'aria-hidden': 'true' }, '✕'));
  $('pn-filtros').replaceChildren(per,
    ...(est.periodo === 'fechas' ? [h('span', { class: 'pn-fechas' }, dia('desde'), 'a', dia('hasta'))] : [h('span', { class: 'pn-rango' }, d1 === d2 ? fecha(d1) : `${fecha(d1)} – ${fecha(d2)}`)]),
    can,
    ...(est.canal && est.origen === null ? [quitar(canal(est.canal), { canal: '' })] : []),
    ...(est.origen !== null ? [quitar(origenTexto(est.origen), { canal: '', origen: null })] : []),
    ...(est.link ? [quitar(`/r/${est.link}`, { link: '' })] : []));
}
const ORDEN: Periodo[] = ['hoy', '7', '28', '90', 'lanzamiento', 'fechas'];

function pintar() {
  pintarMarco();
  if (!datos) return;
  const v = vista(), d = datos;
  const avisos: Hijo[] = [];
  if (!d.medicion_desde || d.desde < d.medicion_desde) {
    avisos.push(h('p', { class: 'pn-nota' }, d.medicion_desde
      ? `Las visitas, los canales y los clics se miden desde el ${fecha(d.medicion_desde, { day: 'numeric', month: 'long' })}. De antes solo constan las que llegaron desde otra web o red, además de las páginas vistas, y muchas eran pruebas nuestras.`
      : 'La medición completa acaba de empezar y todavía no ha registrado ninguna visita. De antes solo constan las que llegaron desde otra web o red, además de las páginas vistas.'));
  }
  if (v === 'correo' && !correo) void cargarCorreo();
  $('pn-vista').replaceChildren(...([...avisos, ...pinta[v](d)].filter(Boolean) as Node[]));
}
addEventListener('hashchange', () => { if (datos) { pintar(); scrollTo(0, 0); } });
let ancho = innerWidth;
addEventListener('resize', () => { if (innerWidth !== ancho) { ancho = innerWidth; if (datos && vista() === 'resumen') pintar(); } });

// ───────────── Acceso ─────────────
function login() {
  datos = null; correo = null;
  $('pn-app').hidden = true; $('pn-user').hidden = true; $('pn-login').hidden = false;
  pedirCodigo(false);
}
function pedirCodigo(enviado: boolean) {
  $('pn-cod-f').hidden = !enviado; $('pn-otro').hidden = !enviado;
  $<HTMLInputElement>('pn-email').readOnly = enviado;
  $('pn-enviar').textContent = enviado ? 'Entrar' : 'Enviarme el código';
  $('pn-hint').textContent = enviado ? 'Si este correo tiene acceso, el código llega en menos de un minuto. Mira también en spam.' : 'Te enviaré un código para entrar.';
  $('pn-err').hidden = true;
  if (enviado) $('pn-codigo').focus();
}
$('pn-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $<HTMLInputElement>('pn-email').value.trim(), cod = $<HTMLInputElement>('pn-codigo'), conCodigo = !$('pn-cod-f').hidden, btn = $<HTMLButtonElement>('pn-enviar');
  btn.disabled = true; $('pn-err').hidden = true;
  try {
    const r = await fetch('/api/panel/acceso', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(conCodigo ? { email, codigo: cod.value } : { email }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    if (conCodigo) { cod.value = ''; await cargar(); } else pedirCodigo(true);
  } catch (x) {
    $('pn-err').textContent = (x as Error).message || 'No se ha podido entrar. Prueba de nuevo en un momento.';
    $('pn-err').hidden = false;
  } finally { btn.disabled = false; }
});
$('pn-otro').addEventListener('click', () => { $<HTMLInputElement>('pn-codigo').value = ''; pedirCodigo(false); });
$('pn-salir').addEventListener('click', async () => { await fetch('/api/panel/acceso', { method: 'DELETE' }).catch(() => {}); login(); });

pintarMarco();
void cargar();
