// Un mismo mando para los dos reproductores: VdoCipher (cursos) y un vídeo público (pruebas).
export interface Mando { ir(s: number): void; pausa(): void; cerrar(): void }
export interface Avisos { tiempo(s: number): void; play(): void; pausa(): void; fin(): void }
export type Permiso = { tipo: 'prueba'; src: string; marca: string } | { tipo: 'vdocipher'; otp: string; playbackInfo: string };

interface VdoVideo { currentTime: number; play(): Promise<void>; pause(): Promise<void>; addEventListener(n: string, f: () => void): void }
declare global { interface Window { VdoPlayer?: { getInstance(f: HTMLIFrameElement): { video: VdoVideo } } } }

let api: Promise<void> | undefined;
const cargarApi = () => (api ??= new Promise((ok, mal) => {
  const s = document.createElement('script');
  s.src = 'https://player.vdocipher.com/v2/api.js';
  s.onload = () => ok();
  s.onerror = () => { api = undefined; mal(new Error('reproductor')); };
  document.head.append(s);
}));

export async function abrir(caja: HTMLElement, p: Permiso, desde: number, av: Avisos): Promise<Mando> {
  let v: VdoVideo | HTMLVideoElement, el: HTMLElement, reloj = 0;
  if (p.tipo === 'vdocipher') {
    await cargarApi();
    const f = document.createElement('iframe');
    f.src = `https://player.vdocipher.com/v2/?otp=${encodeURIComponent(p.otp)}&playbackInfo=${encodeURIComponent(p.playbackInfo)}`;
    f.allow = 'encrypted-media; fullscreen; autoplay';
    f.allowFullscreen = true;
    f.title = 'Vídeo de la clase';
    caja.replaceChildren(f);
    v = window.VdoPlayer!.getInstance(f).video;
    el = f;
  } else {
    const n = document.createElement('video');
    Object.assign(n, { src: p.src, controls: true, playsInline: true, preload: 'metadata' });
    n.setAttribute('controlslist', 'nodownload');
    n.setAttribute('aria-label', 'Vídeo de la clase');
    const marca = document.createElement('span');
    marca.className = 'marca';
    marca.textContent = p.marca;
    caja.replaceChildren(n, marca);
    const sitios = [[5, 6], [50, 10], [28, 38], [6, 60], [48, 56]];
    let i = 0;
    reloj = window.setInterval(() => { const [x, y] = sitios[++i % sitios.length]; marca.style.left = `${x}%`; marca.style.top = `${y}%`; }, 6000);
    v = n;
    el = n;
  }
  let listo = false;
  const colocar = () => { if (!listo) { listo = true; if (desde > 0) v.currentTime = desde; } };
  v.addEventListener('loadedmetadata', colocar);
  v.addEventListener('timeupdate', () => { if (listo) av.tiempo(v.currentTime); });
  v.addEventListener('playing', () => av.play());
  v.addEventListener('pause', () => av.pausa());
  v.addEventListener('ended', () => av.fin());
  void v.play()?.catch(() => { /* el navegador pide tocar el botón: es normal */ });
  return {
    ir: (s) => { v.currentTime = s; void v.play()?.catch(() => {}); },
    pausa: () => void v.pause(),
    cerrar: () => { clearInterval(reloj); if (el instanceof HTMLVideoElement) { el.pause(); el.removeAttribute('src'); el.load(); } el.remove(); },
  };
}
