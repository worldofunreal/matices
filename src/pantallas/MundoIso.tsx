// El mundo del juego en isométrico dimétrico 2:1 (?prototipo=iso). Reutiliza el mapa real y el
// pathfinding de src/mundo/mapa.ts: la simulación (colisiones, puertas, ruta) sigue en coordenadas
// del mapa; solo el render proyecta a iso. Personaje personalizable desde el inicio (piel, cabello
// con estilo y color, playera, pantalón) con ciclo de caminado animado y el recoloreado del juego.
// Suelo cacheado, sombras de contacto, profundidad, cámara suave, zoom entero, tinte día/noche.
import { useEffect, useRef, useState } from "react";
import { pieza, piezaYa, precargar, TINTES } from "../lienzo/arte";
import { cargarMapa, libreCerca, rutaA, celdaDe, TILE, type Mapa } from "../mundo/mapa";
import { isoX, isoY, mundoDeIso } from "../mundo/iso";
import type { Hora } from "../datos/guardado";
import "./PrototipoIso.css";

const DIRS = ["se", "sw", "ne", "nw"] as const;
type Dir = (typeof DIRS)[number];
const HAIRS = ["largo", "corto", "coleta"] as const;
const ANIM = ["cuerpo", "ropa", "pants", "shoes"] as const;
const FRAMES = [0, 1, 2];
const CICLO = [0, 1, 0, 2]; // quieto, paso A, quieto, paso B
const MUEBLES = ["cama", "ropero", "mesa", "sillon", "television", "refrigerador", "estufa", "espejo", "maceta", "wc", "lavabo", "fregadero"];
const LUZ: Record<Hora, string | null> = { manana: null, tarde: "#ffe6c4", noche: "#6f7fb8" };
const W = 860, H = 520, VEL = 130, PARED = 46;
const IDS = [
  "lugar_iso/fondo", ...MUEBLES.map((m) => `lugar_iso/${m}`),
  ...DIRS.flatMap((d) => [...ANIM.flatMap((c) => FRAMES.map((f) => `personaje_iso/${c}_${d}_f${f}`)), ...HAIRS.map((h) => `personaje_iso/cabello_${h}_${d}`)]),
  "personaje_iso/cara_se", "personaje_iso/cara_ne",
];

export function MundoIso() {
  const [lugar, setLugar] = useState("casa");
  const [hora, setHora] = useState<Hora>("manana");
  const [zoom, setZoom] = useState(1);
  const [piel, setPiel] = useState(0);
  const [peloColor, setPeloColor] = useState(0);
  const [peloEstilo, setPeloEstilo] = useState<(typeof HAIRS)[number]>("largo");
  const [playera, setPlayera] = useState(0);
  const [pantalon, setPantalon] = useState(0);
  const [tinte, setTinte] = useState(1);
  const [fps, setFps] = useState(0);
  const [msg, setMsg] = useState("Toca el suelo para caminar; toca un objeto o una puerta.");
  const canvas = useRef<HTMLCanvasElement>(null);
  const mapa = useRef<Mapa | null>(null);
  const suelo = useRef<HTMLCanvasElement | null>(null);
  const muros = useRef<{ tx: number; ty: number }[]>([]);
  const pj = useRef({ x: 0, y: 0, dir: "se" as Dir, ruta: [] as { tx: number; ty: number }[] });
  const cam = useRef({ x: 0, y: 0 });
  const listo = useRef(false);
  const muroImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => { precargar(IDS).then(() => { listo.current = true; }); }, []);

  // Calienta el cache recoloreado (pieza) para que piezaYa dibuje. Sin esto el personaje no aparece.
  useEffect(() => {
    const t = TINTES[tinte];
    Promise.all([
      ...DIRS.flatMap((d) => FRAMES.flatMap((f) => [
        pieza(`personaje_iso/cuerpo_${d}_f${f}`, { piel }),
        pieza(`personaje_iso/ropa_${d}_f${f}`, { playera }),
        pieza(`personaje_iso/pants_${d}_f${f}`, { pants: pantalon }),
        pieza(`personaje_iso/shoes_${d}_f${f}`, { tenis: 0 }),
      ])),
      ...DIRS.flatMap((d) => [pieza(`personaje_iso/cabello_${peloEstilo}_${d}`, { cabello: peloColor })]),
      pieza("personaje_iso/cara_se"), pieza("personaje_iso/cara_ne"),
      ...MUEBLES.map((m) => pieza(`lugar_iso/${m}`, m === "cama" || m === "ropero" ? { tinte: t } : {})),
    ]).then(() => { listo.current = true; });
  }, [piel, peloColor, peloEstilo, playera, pantalon, tinte]);

  useEffect(() => {
    let vivo = true;
    const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
    Promise.all([cargarMapa(lugar, "iso", 1, hora), loadImg("assets/lugar_iso/piso_tile.png"), loadImg("assets/lugar_iso/muro_tile.png")]).then(([m, pisoImg, muroImg]) => {
      if (!vivo) return;
      mapa.current = m;
      muroImgRef.current = muroImg;
      pj.current = { x: m.inicio.x, y: m.inicio.y, dir: "se", ruta: [] };
      const ox = m.alto;
      const c = document.createElement("canvas");
      c.width = m.ancho + m.alto; c.height = (m.ancho + m.alto) / 2 + PARED + 40;
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingEnabled = false;
      const paredes: { tx: number; ty: number }[] = [];
      for (let ty = 0; ty < m.filas; ty++) for (let tx = 0; tx < m.columnas; tx++) {
        const sx = isoX(tx * TILE, ty * TILE, ox), sy = isoY(tx * TILE, ty * TILE);
        if (m.muros[ty * m.columnas + tx]) paredes.push({ tx, ty });
        else {
          ctx.drawImage(pisoImg, sx - TILE, sy);
          ctx.strokeStyle = "rgba(90,78,60,0.4)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + TILE, sy + TILE / 2); ctx.lineTo(sx, sy + TILE); ctx.lineTo(sx - TILE, sy + TILE / 2); ctx.closePath(); ctx.stroke();
        }
      }
      muros.current = paredes;
      suelo.current = c;
      cam.current = { x: isoX(pj.current.x, pj.current.y, ox), y: isoY(pj.current.x, pj.current.y) };
      setMsg(`${lugar} · toca para caminar`);
    });
    return () => { vivo = false; };
  }, [lugar, hora]);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    let raf = 0, ultimo = performance.now(), cuadros = 0, tFps = ultimo;

    const paso = (dt: number) => {
      const p = pj.current, m = mapa.current;
      if (!m || !p.ruta.length) return;
      const meta = p.ruta[0];
      const mx = (meta.tx + 0.5) * TILE, my = (meta.ty + 0.5) * TILE;
      const dx = mx - p.x, dy = my - p.y, d = Math.hypot(dx, dy), av = VEL * dt;
      if (d <= av) { p.x = mx; p.y = my; p.ruta.shift(); }
      else { p.x += dx / d * av; p.y += dy / d * av; }
      p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "se" : "nw") : (dy > 0 ? "sw" : "ne");
    };

    const dibuja = (ahora: number) => {
      raf = requestAnimationFrame(dibuja);
      const dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
      cuadros++;
      if (ahora - tFps >= 500) { setFps(Math.round(cuadros * 1000 / (ahora - tFps))); cuadros = 0; tFps = ahora; }
      const m = mapa.current;
      if (!m || !listo.current) return;
      paso(dt);
      const ox = m.alto;
      const px = isoX(pj.current.x, pj.current.y, ox), py = isoY(pj.current.x, pj.current.y);
      cam.current.x += (px - cam.current.x) * 0.12;
      cam.current.y += (py - cam.current.y) * 0.12;
      const z = zoom + 1;
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.setTransform(z, 0, 0, z, Math.round(W / 2 - cam.current.x * z), Math.round(H / 2 - cam.current.y * z));
      if (suelo.current) ctx.drawImage(suelo.current, 0, 0);

      const ents: { prof: number; d: () => void }[] = [];
      const cubo = (sx: number, sy: number, h: number, top: string, izq: string, der: string) => {
        ctx.fillStyle = izq;
        ctx.beginPath(); ctx.moveTo(sx - TILE, sy + TILE / 2); ctx.lineTo(sx, sy + TILE); ctx.lineTo(sx, sy + TILE - h); ctx.lineTo(sx - TILE, sy + TILE / 2 - h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = der;
        ctx.beginPath(); ctx.moveTo(sx, sy + TILE); ctx.lineTo(sx + TILE, sy + TILE / 2); ctx.lineTo(sx + TILE, sy + TILE / 2 - h); ctx.lineTo(sx, sy + TILE - h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = top;
        ctx.beginPath(); ctx.moveTo(sx, sy - h); ctx.lineTo(sx + TILE, sy + TILE / 2 - h); ctx.lineTo(sx, sy + TILE - h); ctx.lineTo(sx - TILE, sy + TILE / 2 - h); ctx.closePath(); ctx.fill();
      };
      for (const w of muros.current) {
        const sx = isoX(w.tx * TILE, w.ty * TILE, ox), sy = isoY(w.tx * TILE, w.ty * TILE);
        const mi = muroImgRef.current;
        ents.push({ prof: (w.tx + w.ty + 1) * TILE, d: () => { if (mi) ctx.drawImage(mi, sx - TILE, sy - PARED); else cubo(sx, sy, PARED, "#efe9dd", "#c9c2b2", "#b3ac9c"); } });
      }
      const t = TINTES[tinte];
      for (const o of m.puntos) {
        const sx = isoX(o.x, o.y, ox), sy = isoY(o.x, o.y);
        const arte = MUEBLES.includes(o.nombre) ? piezaYa(`lugar_iso/${o.nombre}`, o.mueble ? { tinte: t } : {}) : null;
        if (arte) ents.push({ prof: o.x + o.y, d: () => ctx.drawImage(arte, sx - arte.width / 2, sy - arte.height) });
        else ents.push({ prof: o.x + o.y, d: () => { cubo(sx - TILE / 2, sy - TILE / 2, 20, "#9fb8d8", "#7d97bb", "#6a84a6"); ctx.fillStyle = "#1d1a24"; ctx.font = "10px system-ui"; ctx.textAlign = "center"; ctx.fillText(o.nombre, sx, sy - 24); } });
      }
      const d = pj.current.dir;
      const f = pj.current.ruta.length ? CICLO[Math.floor(ahora / 140) % 4] : 0;
      const cuerpo = piezaYa(`personaje_iso/cuerpo_${d}_f${f}`, { piel });
      const ropa = piezaYa(`personaje_iso/ropa_${d}_f${f}`, { playera });
      const pants = piezaYa(`personaje_iso/pants_${d}_f${f}`, { pants: pantalon });
      const shoes = piezaYa(`personaje_iso/shoes_${d}_f${f}`, { tenis: 0 });
      const pelo = piezaYa(`personaje_iso/cabello_${peloEstilo}_${d}`, { cabello: peloColor });
      const cara = d === "se" || d === "ne" ? piezaYa(`personaje_iso/cara_${d}`) : null;
      ents.push({ prof: pj.current.x + pj.current.y, d: () => {
        const sg = ctx.createRadialGradient(px, py - 2, 0, px, py - 2, 26);
        sg.addColorStop(0, "rgba(30,25,20,0.3)"); sg.addColorStop(1, "rgba(30,25,20,0)");
        ctx.save(); ctx.scale(1, 0.42); ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(px, (py - 2) / 0.42, 26, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        if (cuerpo) ctx.drawImage(cuerpo, px - 64, py - 160);
        if (pants) ctx.drawImage(pants, px - 64, py - 160);
        if (shoes) ctx.drawImage(shoes, px - 64, py - 160);
        if (ropa) ctx.drawImage(ropa, px - 64, py - 160);
        if (pelo) ctx.drawImage(pelo, px - 64, py - 160);
        if (cara) ctx.drawImage(cara, px - 64, py - 160);
      }});
      ents.sort((a, b) => a.prof - b.prof).forEach((e) => e.d());

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const luz = LUZ[hora];
      if (luz) { ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = luz; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "source-over"; }
      // Viñeta suave para dar profundidad de escena.
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(20,16,28,0.35)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(dibuja);

    const tocar = (e: PointerEvent) => {
      const m = mapa.current; if (!m) return;
      const r = c.getBoundingClientRect(), z = zoom + 1;
      const sx = (e.clientX - r.left) / r.width * W, sy = (e.clientY - r.top) / r.height * H;
      const ix = (sx - W / 2) / z + cam.current.x - m.alto, iy = (sy - H / 2) / z + cam.current.y;
      const { x, y } = mundoDeIso(ix, iy);
      for (const p of m.puertas) if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) { setLugar(p.destino); return; }
      for (const o of m.puntos) if (Math.hypot(o.x - x, o.y - y) < 24) { setMsg(`${o.nombre} (${o.tipo})`); return; }
      const celda = libreCerca(m, celdaDe(x, y).tx, celdaDe(x, y).ty);
      if (!celda) { setMsg("Ahí no se puede caminar"); return; }
      pj.current.ruta = rutaA(m, celdaDe(pj.current.x, pj.current.y), celda);
      setMsg("Caminando…");
    };
    c.addEventListener("pointerdown", tocar);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("pointerdown", tocar); };
  }, [hora, zoom, lugar, piel, peloColor, peloEstilo, playera, pantalon, tinte]);

  const sel = (label: string, val: number, set: (n: number) => void, n: number) => (
    <label>{label}<select value={val} onChange={(e) => set(+e.target.value)}>{Array.from({ length: n }, (_, i) => <option key={i} value={i}>{i}</option>)}</select></label>
  );

  return (
    <div className="iso">
      <h1>Mundo isométrico · {lugar}</h1>
      <p className="iso-nota">Mapa real del juego en iso, con caminado animado. Toca el suelo para caminar, objetos para interactuar, puertas para viajar. {fps} FPS. {msg}</p>
      <div className="iso-controles">
        {sel("Piel", piel, setPiel, 8)}
        {sel("Color cabello", peloColor, setPeloColor, 6)}
        <label>Cabello<select value={peloEstilo} onChange={(e) => setPeloEstilo(e.target.value as (typeof HAIRS)[number])}>{HAIRS.map((h) => <option key={h} value={h}>{h}</option>)}</select></label>
        {sel("Playera", playera, setPlayera, 5)}
        {sel("Pantalón", pantalon, setPantalon, 4)}
        {sel("Tinte muebles", tinte, setTinte, TINTES.length)}
        <label>Hora<select value={hora} onChange={(e) => setHora(e.target.value as Hora)}><option value="manana">mañana</option><option value="tarde">tarde</option><option value="noche">noche</option></select></label>
        <label>Zoom<select value={zoom} onChange={(e) => setZoom(+e.target.value)}>{[0, 1, 2, 3].map((i) => <option key={i} value={i}>{i + 1}×</option>)}</select></label>
        <label>Lugar<select value={lugar} onChange={(e) => setLugar(e.target.value)}>{["casa", "calle", "parque", "tiendita", "escuela_planta_baja", "biblioteca_planta_baja"].map((l) => <option key={l} value={l}>{l}</option>)}</select></label>
      </div>
      <canvas ref={canvas} width={W} height={H} style={{ width: "100%", maxWidth: W, imageRendering: "pixelated" }} />
    </div>
  );
}