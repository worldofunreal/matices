// The places in 3D, built from the same maps the game walks on (public/mapas): floor, walls, buildings and what is
// part of the place. The whole place is one geometry, so it is drawn in a single call.
import type { BufferGeometry } from "three";
import { TILE, type Mapa } from "../mundo/mapa.ts";
import { Molde, aclarar, mezclar, oscurecer } from "./molde.ts";
import { EN_PARED, hacerCosa, mostrador, productos } from "./cosas.ts";

type Suelo = [string, string]; // the two colors of its tiles
interface Estilo {
  cielo: string;
  fuera: string; // the ground around the place
  muro?: { cara: string; tapa: string; alto: number; ventanas?: boolean };
  suelo: (tx: number, ty: number, zona: (nombre: string) => boolean) => Suelo;
  decorar?: (e: Escena) => void;
}
interface Escena {
  m: Molde;
  mapa: Mapa;
  altura: Float32Array; // how tall each tile is, so the camera never goes into a wall
  alzar: (x0: number, z0: number, x1: number, z1: number, alto: number) => void;
}
export interface Lugar3D {
  geometria: BufferGeometry;
  altura: Float32Array;
  cielo: string;
}

const LIBRE = 0;
const ISLA = 1; // blocked by a thing, a person or water, not by a wall
const MURO = 2;
const FUERA = 3;

const PASTO: Suelo = ["#8ec873", "#86c06b"];
const BANQUETA: Suelo = ["#dcd5c8", "#d3ccbe"];
const CALLE: Suelo = ["#747883", "#70747f"];
const LOSETA: Suelo = ["#f0d9b3", "#eacfa5"];
const BARRO: Suelo = ["#dd8a5e", "#d48054"];
const CEMENTO: Suelo = ["#c3beb6", "#bcb7ae"];
const DUELA: Suelo = ["#c98e5c", "#c08452"];

// How many tiles a thing on the floor takes, so the wall next to it is not built over it.
const HUELLA: Record<string, number> = { escritorio: 1.5, pupitre: 0.8, mesa_lectura: 2, librero: 1.5, computadora: 1.2, mostrador: 2.6 };

function clasificar(mapa: Mapa): Uint8Array {
  const { columnas: C, filas: F } = mapa;
  const lleno = Uint8Array.from(mapa.muros);
  for (const k of mapa.asentadas) lleno[k] = 0;
  const cosas = new Set<number>();
  for (const p of mapa.puntos) {
    if (EN_PARED.has(p.nombre)) continue;
    const w = (p.tipo === "objeto" ? HUELLA[p.nombre] ?? 0.8 : 0.4) / 2 - 0.2;
    // The shop's fridge has its stock behind, on tiles the map also blocks.
    if (p.nombre === "refrigerador_refrescos") for (let ty = 4; ty < 8; ty++) for (let tx = 19; tx < 23; tx++) cosas.add(ty * C + tx);
    for (let tx = Math.floor(p.x / TILE - w); tx <= Math.floor(p.x / TILE + w); tx++) cosas.add(Math.floor((p.y - 1) / TILE) * C + tx);
  }
  const clase = new Uint8Array(C * F).map((_, k) => (lleno[k] ? ISLA : LIBRE));
  // Walls are what joins the edge of the map; anything blocked on its own is an island.
  const cola: number[] = [];
  const entrar = (k: number) => clase[k] === ISLA && !cosas.has(k) && ((clase[k] = MURO), cola.push(k));
  for (let k = 0; k < C * F; k++) if (k % C === 0 || k % C === C - 1 || k < C || k >= C * (F - 1)) entrar(k);
  for (let i = 0; i < cola.length; i++) {
    const [x, y] = [cola[i] % C, Math.floor(cola[i] / C)];
    if (x) entrar(cola[i] - 1);
    if (x < C - 1) entrar(cola[i] + 1);
    if (y) entrar(cola[i] - C);
    if (y < F - 1) entrar(cola[i] + C);
  }
  // Only the walls that touch a floor are built; what lies behind them is the ground outside.
  const orig = clase.slice();
  for (const k of cola) {
    const [x, y] = [k % C, Math.floor(k / C)];
    let toca = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < C && y + dy >= 0 && y + dy < F && orig[(y + dy) * C + x + dx] < MURO) toca = true;
    if (!toca) clase[k] = FUERA;
  }
  return clase;
}

// Neighbouring tiles that pass `es` joined in as few rectangles as it takes.
function rectangulos(C: number, F: number, es: (k: number) => boolean, hacer: (x0: number, z0: number, x1: number, z1: number) => void) {
  const usada = new Uint8Array(C * F);
  const sirve = (x: number, y: number) => x < C && y < F && !usada[y * C + x] && es(y * C + x);
  for (let y = 0; y < F; y++)
    for (let x = 0; x < C; x++) {
      if (!sirve(x, y)) continue;
      let x1 = x;
      while (sirve(x1, y)) x1++;
      let y1 = y + 1;
      while (y1 < F && [...Array(x1 - x).keys()].every((i) => sirve(x + i, y1))) y1++;
      for (let j = y; j < y1; j++) usada.fill(1, j * C + x, j * C + x1);
      hacer(x, y, x1, y1);
    }
}

// The same number for the same tile, so the place looks the same on every visit.
const ruido = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

function ventana(m: Molde, x: number, y: number, z: number, w: number, h: number, marco = "#f3efe6") {
  m.caja(x, y, z, w, h, 0.06, marco);
  m.caja(x, y + 0.06, z + 0.028, w - 0.12, h - 0.12, 0.012, "#a9d8ec");
  m.caja(x, y + 0.06, z + 0.036, 0.04, h - 0.12, 0.012, marco);
  m.caja(x, y - 0.05, z + 0.04, w + 0.12, 0.06, 0.14, marco);
}

function arbol(m: Molde, x: number, z: number, e: number) {
  m.en(x, 0, z, () => {
    const c = mezclar("#5aa545", "#3f8f4c", ruido(x, z));
    m.torno(0, 0, 0, [[0.16, 0], [0.1, 1.1]], "#8a5a35", 6);
    m.bola(0, 1.75, 0, 0.85, 0.8, 0.85, c, 8, 5);
    m.bola(0.35, 1.45, 0.3, 0.5, 0.45, 0.5, aclarar(c, 0.08), 7, 4);
  }, 0, 0, 0, e);
}

function escalera(m: Molde, x0: number, z0: number, x1: number, z1: number, sube: boolean) {
  const n = Math.max(4, Math.round((z1 - z0) * 2.4));
  const d = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const h = ((sube ? i + 1 : n - i) / n) * Math.min(1.1, (z1 - z0) * 0.6);
    const z = z1 - d * (i + 0.5);
    if (sube) m.caja((x0 + x1) / 2, 0, z, x1 - x0 - 0.1, h, d, "#c9875c", { tapa: i % 2 ? "#e0a374" : "#d89a6b" });
    else m.losa(x0 + 0.05, z - d / 2, x1 - 0.05, z + d / 2, mezclar("#c9875c", "#3b2a26", i / n), 0.012);
  }
  for (const x of [x0 + 0.03, x1 - 0.03]) m.caja(x, 0, (z0 + z1) / 2, 0.06, sube ? 0.35 : 0.5, z1 - z0, "#6f4a3a");
}

// ---- The street: each building stands where its door is.

interface Fachada {
  muro: string;
  zocalo: string;
  alto: number;
  ventanas: string;
  extra?: (m: Molde, x0: number, x1: number, alto: number, puerta: number) => void;
}
const FACHADAS: Record<string, Fachada> = {
  casa: {
    muro: "#f2a37c", zocalo: "#c9694a", alto: 2.7, ventanas: "#fbf3e4",
    extra: (m, x0, x1, alto) => {
      m.en(x1 - 1.3, alto, 3.4, () => hacerCosa(m, "tinaco"));
      for (let i = 0; i < 3; i++) m.en(x0 + 0.75, 0, 7.36, () => m.en((i - 1) * 0.42, 0, 0, () => hacerCosa(m, i % 2 ? "maceta_4" : "maceta"), 0, 0, 0, 0.8));
    },
  },
  tiendita: {
    muro: "#2f9a72", zocalo: "#1f7355", alto: 2.6, ventanas: "#f7e7b8",
    extra: (m, x0, x1) => {
      const n = (x1 - x0) * 2;
      for (let i = 0; i < n; i++) m.en(x0 + 0.25 + i * 0.5, 2.02, 7, () => (m.caja(0, 0, 0.5, 0.5, 0.05, 1.05, i % 2 ? "#f7f3ea" : "#d2413c"), m.caja(0, -0.17, 1.01, 0.5, 0.2, 0.04, i % 2 ? "#f7f3ea" : "#d2413c")), 0, 0.3);
      for (const s of [0, 1]) m.en(s ? x1 - 0.55 : x0 + 0.75, 0, 7.42, () => (m.caja(0, 0, -0.18, 0.8, 0.42, 0.36, "#a9713f"), productos(m, 0.74, 0.42, -0.18, s)));
    },
  },
  escuela_planta_baja: {
    muro: "#f4e3bf", zocalo: "#b8512f", alto: 4, ventanas: "#fbf6ea",
    extra: (m, x0, x1, alto, puerta) => {
      m.caja((x0 + x1) / 2, 1.98, 6.99, x1 - x0 + 0.04, 0.22, 0.12, "#b8512f");
      for (let x = x0 + 1; x < x1; x += 1.75) ventana(m, x, 2.55, 7.02, 1.05, 0.85);
      m.caja(puerta, alto, 5.6, 2.6, 0.7, 0.5, "#b8512f", { punta: [0.55, 1] });
      m.torno(puerta, alto + 0.3, 5.88, [[0.22, 0], [0.22, 0.02]], "#f7f3ea", 12);
    },
  },
  biblioteca_planta_baja: {
    muro: "#c9d6e8", zocalo: "#6f83a6", alto: 3.2, ventanas: "#fbf6ea",
    extra: (m, _x0, _x1, _alto, puerta) => {
      for (const d of [-2.9, -1.35, 1.35, 2.9]) m.torno(puerta + d, 0, 7.2, [[0.24, 0], [0.24, 0.14], [0.16, 0.2], [0.14, 2.5], [0.24, 2.62], [0.24, 2.7]], "#f7f3ea", 8);
      m.caja(puerta, 2.7, 6.9, 6.6, 0.28, 0.9, "#f7f3ea");
      m.en(puerta, 2.98, 6.9, () => m.caja(0, 0, 0, 6.6, 0.95, 0.86, "#e3eaf4", { punta: [0.02, 1] }));
      ["#c8433d", "#e8c040", "#3f78c8"].forEach((c, i) => m.caja(puerta - 0.24 + i * 0.24, 3.05, 7.36, 0.18, 0.4 + (i % 2) * 0.08, 0.06, c));
    },
  },
};

function calle({ m, mapa, alzar }: Escena) {
  const { columnas: C } = mapa;
  const lleno = (x: number, y: number) => !!mapa.muros[y * C + x];
  for (let x0 = 1; x0 < C - 1; x0++) {
    if (!lleno(x0, 3)) continue;
    let x1 = x0;
    while (x1 < C - 1 && lleno(x1, 3)) x1++;
    const d = mapa.puertas.find((p) => p.x / TILE >= x0 && p.x / TILE < x1);
    const px = d ? (d.x + d.w / 2) / TILE : (x0 + x1) / 2;
    const f = d && FACHADAS[d.destino];
    if (f) edificio(m, x0, x1, px, f), alzar(x0, 1, x1, 6, f.alto), alzar(x0, 6, x1, 7, f.alto);
    else entradaParque(m, x0, x1, px), alzar(x0, 1, x1, 7, 1);
    x0 = x1;
  }
  // The wall behind the gardens between buildings, and both ends of the street.
  m.caja(C / 2, 0, 0.5, C, 1.25, 0.4, "#d98d68", { tapa: "#b8694a" });
  alzar(0, 0, C, 1, 1.25);
  for (const x of [0.5, C - 0.5]) (m.caja(x, 0, 5.75, 0.4, 1.25, 10.5, "#d98d68", { tapa: "#b8694a" }), alzar(x - 0.5, 0, x + 0.5, 11, 1.25));
  m.caja(C / 2, 0, 11, C, 0.05, 0.14, "#f2ede2");
  m.caja(C / 2, 0, 16.05, C, 0.05, 0.14, "#f2ede2");
  for (let x = 1; x < C; x += 2.4) m.losa(x, 13.42, x + 1.2, 13.58, "#f4cf5b", 0.01);
  for (let i = 0; i < 9; i++) m.losa(24.6, 11.25 + i * 0.52, 28.2, 11.52 + i * 0.52, "#f4f1ea", 0.012);
  // The rest of the town, far away.
  for (let i = 0; i < 26; i++) {
    const h = 2.2 + ruido(i, 3) * 3.6;
    m.caja(-10 + i * 3.2, 0, -5 - ruido(i, 8) * 5, 2.8, h, 2.6, ["#f0c9a8", "#c7d8e4", "#f3dfa9", "#d9c5e0", "#bfdcc6"][i % 5], { tapa: "#d8cfc4" });
  }
  for (let i = 0; i < 14; i++) arbol(m, -6 + i * 5.4, -1.8 - ruido(i, 1) * 1.6, 1.15 + ruido(i, 2) * 0.4);
}

function edificio(m: Molde, x0: number, x1: number, px: number, f: Fachada) {
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  m.caja(cx, 0, 3.5, w, f.alto, 5, f.muro, { tapa: "#d9c7b4" });
  // The front row leaves the doorway open; a slab goes over it.
  for (const [a, b] of [[x0, px - 1], [px + 1, x1]]) {
    if (b - a < 0.1) continue;
    m.caja((a + b) / 2, 0, 6.5, b - a, f.alto, 1, f.muro, { tapa: "#d9c7b4" });
    m.caja((a + b) / 2, 0, 6.52, b - a + 0.02, 0.45, 1.02, f.zocalo);
    const n = Math.max(1, Math.round((b - a) / 1.7));
    for (let i = 0; i < n; i++) ventana(m, a + ((b - a) / n) * (i + 0.5), 0.8, 7.02, Math.min(1, (b - a) / n - 0.35), 0.9, f.ventanas);
  }
  m.caja(px, 2, 6.5, 2, f.alto - 2, 1, f.muro, { tapa: "#d9c7b4" });
  m.caja(cx, f.alto - 0.02, 6.98, w + 0.1, 0.2, 0.2, f.zocalo);
  m.caja(px, 0, 6.03, 1.5, 1.85, 0.08, f.zocalo);
  for (const s of [-1, 1]) (m.caja(px + s * 0.34, 0.04, 6.08, 0.62, 1.7, 0.06, "#9a5f38", { bisel: 0.2 }), m.caja(px + s * 0.34, 0.95, 6.12, 0.38, 0.55, 0.02, "#a9d8ec"), m.bola(px + s * 0.09, 0.85, 6.14, 0.045, 0.045, 0.045, "#f2c64a", 6, 4));
  m.losa(px - 1, 6, px + 1, 7, BANQUETA[0], 0.008);
  m.losa(px - 0.8, 6.15, px + 0.8, 6.95, oscurecer(f.zocalo, 0.15), 0.012);
  f.extra?.(m, x0, x1, f.alto, px);
}

function entradaParque(m: Molde, x0: number, x1: number, px: number) {
  m.losa(x0, 1, x1, 7, "#86c06b", 0.006);
  m.losa(px - 1, 1, px + 1, 7, "#e6d3ae", 0.012);
  for (const [a, b] of [[x0, px - 1], [px + 1, x1]]) seto(m, a, 6, b, 7, 0.9);
  for (const s of [-1, 1]) (m.caja(px + s * 1.05, 0, 6.5, 0.34, 2.5, 0.34, "#f3e6cf"), m.bola(px + s * 1.05, 2.62, 6.5, 0.2, 0.2, 0.2, "#c9694a", 8, 5));
  for (let i = 0; i < 9; i++) {
    const t = i / 8 - 0.5;
    m.en(px + t * 2.1, 2.42 + Math.cos(t * Math.PI) * 0.5, 6.5, () => m.caja(0, 0, 0, 0.32, 0.14, 0.14, "#2f8a63"), 0, 0, -t * 1.7);
  }
  for (let i = 0; i < 7; i++) arbol(m, x0 + 0.8 + (i * (x1 - x0 - 1.6)) / 6, 2 + (i % 2) * 2, Math.abs(x0 + 0.8 + (i * (x1 - x0 - 1.6)) / 6 - px) < 1.2 ? 0.01 : 1.2);
}

function seto(m: Molde, x0: number, z0: number, x1: number, z1: number, h: number) {
  const n = Math.max(1, Math.round(Math.max(x1 - x0, z1 - z0) / 1.6));
  const largo = x1 - x0 >= z1 - z0;
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n];
    const [xa, xb, za, zb] = largo ? [x0 + (x1 - x0) * a, x0 + (x1 - x0) * b, z0, z1] : [x0, x1, z0 + (z1 - z0) * a, z0 + (z1 - z0) * b];
    const r = ruido(xa + 3, za + 7);
    m.caja((xa + xb) / 2, 0, (za + zb) / 2, xb - xa + 0.03, h * (0.88 + r * 0.24), zb - za - 0.06, mezclar("#4b9a43", "#5fae52", r), { bisel: 0.2 });
  }
}

// ---- The park

function parque({ m, mapa, alzar }: Escena) {
  const { columnas: C, filas: F } = mapa;
  seto(m, 0, 0, C, 1, 1), seto(m, 0, 1, 1, F, 1), seto(m, C - 1, 1, C, F, 1), seto(m, 0, F - 1, 24, F, 0.7), seto(m, 26, F - 1, C, F, 0.7);
  alzar(0, 0, C, 1, 1);
  for (let i = 0; i < 17; i++) arbol(m, -1 + i * 3.3, -1.6 - ruido(i, 4) * 2.2, 1.3 + ruido(i, 5) * 0.5);
  for (let i = 0; i < 11; i++) for (const s of [0, 1]) arbol(m, s ? C + 1.8 + ruido(i, 6) * 2 : -1.8 - ruido(i, 7) * 2, 2 + i * 3.6, 1.3 + ruido(i, 9 + s) * 0.5);
  // The lake is what the map blocks in its middle; the strip that goes in is a wooden pier.
  const agua = { x0: 14, z0: 12, x1: 34, z1: 24 };
  m.losa(agua.x0, agua.z0, agua.x1, agua.z1, "#58b4e2", 0.012);
  for (let i = 0; i < 34; i++) {
    const x = agua.x0 + 1 + ruido(i, 11) * 17.4;
    const z = agua.z0 + 0.8 + ruido(i, 12) * 10.2;
    if (x < 21.6 || x > 25.2 || z < 17) m.oval(x, 0.016, z, 0.4 + ruido(i, 13) * 0.5, 0.05, "#a5dcf5", { suelo: true, lados: 8 });
  }
  for (let i = 0; i < 6; i++) {
    const [x, z] = [agua.x0 + 1.4 + ruido(i, 21) * 5, agua.z0 + 1.2 + ruido(i, 22) * 9];
    m.oval(x, 0.02, z, 0.34, 0.28, "#6cbf5a", { suelo: true, lados: 9 });
    if (i % 2) m.bola(x, 0.08, z, 0.1, 0.08, 0.1, "#f2a7c0", 6, 4);
  }
  for (let t = 0; t < 64; t += 0.72) {
    const [x, z] = t < 20 ? [agua.x0 + t, agua.z0] : t < 32 ? [agua.x1, agua.z0 + t - 20] : t < 52 ? [agua.x1 - (t - 32), agua.z1] : [agua.x0, agua.z1 - (t - 52)];
    if (z === agua.z1 && x > 22.8 && x < 25.2) continue;
    const r = ruido(t, 2);
    m.bola(x, 0.05, z, 0.32 + r * 0.14, 0.17 + r * 0.1, 0.3, mezclar("#b9b2a6", "#99948b", r), 6, 4);
  }
  for (let z = 18; z < 24.3; z += 0.3) m.caja(24, 0, z + 0.14, 2, 0.05, 0.26, ruido(z, 1) > 0.5 ? "#b97f4b" : "#c58c57");
  for (const x of [23, 25]) for (const z of [18.1, 20, 22, 24]) m.torno(x, 0, z, [[0.09, 0], [0.09, 0.42], [0, 0.44]], "#8a5a35", 6);
  // Flowers and tufts of grass here and there.
  for (let i = 0; i < 90; i++) {
    const [x, z] = [1.5 + ruido(i, 31) * (C - 3), 1.5 + ruido(i, 32) * (F - 3)];
    if (mapa.muros[Math.floor(z) * C + Math.floor(x)] || (x > 32 && z > 24 && x < 46 && z < 36) || (x > 22 && x < 27 && z > 23)) continue;
    if (i % 3) m.en(x, 0, z, () => [-0.5, 0, 0.5].forEach((r) => m.caja(r * 0.1, 0, 0, 0.05, 0.17, 0.03, "#6fb055", { punta: [0.2, 1] })), r90(i));
    else (m.caja(x, 0, z, 0.025, 0.14, 0.025, "#5fa04a"), m.bola(x, 0.17, z, 0.065, 0.045, 0.065, ["#f4cf5b", "#f2a7c0", "#ffffff"][i % 9 / 3], 6, 4));
  }
}
const r90 = (i: number) => i * 1.3;

// ---- Inside

function tapetes({ m, mapa }: Escena, color: string) {
  for (const p of mapa.puertas) {
    const [x0, z0, x1, z1] = [p.x / TILE, p.y / TILE, (p.x + p.w) / TILE, (p.y + p.h) / TILE];
    if (p.nombre === "escalera") escalera(m, x0, z0, x1, z1, !mapa.lugar.endsWith("alta"));
    else (m.losa(x0 + 0.12, z0 - 0.75, x1 - 0.12, z0 - 0.05, color, 0.012), m.losa(x0 + 0.2, z0 - 0.67, x1 - 0.2, z0 - 0.13, aclarar(color, 0.25), 0.016));
  }
}

function tiendita(e: Escena) {
  const { m, alzar } = e;
  tapetes(e, "#b8512f");
  // The long counter, with a clear stretch where the till goes (it is the map's own object).
  m.en(16.5, 0, 14.8, () => mostrador(m, 10.9, 1.4));
  for (let i = 0; i < 5; i++) m.en(16.2 + i * 1.15, 0.71, 14.3, () => productos(m, 0.62, 0, 0, i));
  // Bread, on its table.
  m.en(16.5, 0, 9.85, () => {
    m.caja(0, 0, -0.8, 4.8, 0.58, 1.5, "#a9713f", { tapa: "#d3a266" });
    const PAN = ["#e8b56a", "#f0c98a", "#f2a7c0", "#c98a4a", "#f7e7c8"];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 11; i++) m.bola(-2.1 + i * 0.42, 0.63, -0.3 - j * 0.48, 0.17, 0.1, 0.16, PAN[(i + j * 2) % 5], 7, 4);
  });
  // The cold corner: the fridge is the map's object, with the stock behind it.
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) for (let k = 0; k < (ruido(i, j) > 0.4 ? 2 : 1); k++) m.caja(19.55 + i * 0.97, k * 0.62, 4.6 + j * 0.85, 0.86, 0.6, 0.76, (i + j + k) % 3 ? "#c99a63" : "#b98650", { tapa: "#dbb27e" });
  alzar(19, 4, 23, 8, 1.2);
  for (const [x, z, giro, n] of [[7.02, 12.9, Math.PI / 2, 2], [24.98, 12, -Math.PI / 2, 3], [24.98, 14.4, -Math.PI / 2, 1]] as const)
    m.en(x, 0, z, () => {
      m.caja(0, 0, 0.12, 2, 1.18, 0.05, "#8a5a35");
      for (let j = 0; j < 3; j++) (m.caja(0, 0.05 + j * 0.38, 0.2, 2, 0.05, 0.24, "#c98d50"), productos(m, 1.9, 0.1 + j * 0.38, 0.22, n + j));
    }, giro);
  ventana(m, 15.5, 0.55, 4.02, 2, 0.75, "#d9a066");
}

function escuela(e: Escena) {
  const { m, mapa } = e;
  tapetes(e, "#8a3f2a");
  const alta = mapa.lugar.endsWith("alta");
  if (alta) {
    // From upstairs the yard is seen over a railing.
    m.losa(19, 12, 45, 24, "#a5a199", 0.004);
    m.losa(19.4, 12.4, 44.6, 23.6, "#b3aea5", 0.008);
    for (const z of [12.1, 23.9]) (m.caja(32, 0.6, z, 26, 0.07, 0.09, "#8a3f2a"), m.caja(32, 0.08, z, 26, 0.05, 0.06, "#8a3f2a"));
    for (const x of [19.1, 44.9]) (m.caja(x, 0.6, 18, 0.09, 0.07, 11.8, "#8a3f2a"), m.caja(x, 0.08, 18, 0.06, 0.05, 11.8, "#8a3f2a"));
    for (let x = 19.1; x < 45; x += 0.86) for (const z of [12.1, 23.9]) m.caja(x, 0, z, 0.06, 0.62, 0.06, "#a8533a");
    for (let z = 12.9; z < 23.8; z += 0.86) for (const x of [19.1, 44.9]) m.caja(x, 0, z, 0.06, 0.62, 0.06, "#a8533a");
    return;
  }
  // The court, painted on the yard.
  const L = "#f7f3ea";
  const [x0, z0, x1, z1] = [20, 11.6, 44, 23.4];
  const raya = (a: number, b: number, c: number, d: number) => m.losa(Math.min(a, c) - 0.05, Math.min(b, d) - 0.05, Math.max(a, c) + 0.05, Math.max(b, d) + 0.05, L, 0.014);
  raya(x0, z0, x1, z0), raya(x0, z1, x1, z1), raya(x0, z0, x0, z1), raya(x1, z0, x1, z1), raya(32, z0, 32, z1);
  const arco = (cx: number, r: number, a0: number, a1: number) => {
    const n = Math.ceil((r * Math.abs(a1 - a0)) / 0.4);
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / n;
      m.en(cx + Math.cos(a) * r, 0, 17.5 - Math.sin(a) * r, () => m.losa(-0.05, -0.23, 0.05, 0.23, L, 0.014), a);
    }
  };
  arco(32, 1.7, 0, Math.PI * 2);
  for (const s of [0, 1]) {
    const b = s ? x1 : x0;
    const d = s ? -1 : 1;
    arco(b, 5, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2);
    raya(b, 15.6, b + d * 3.4, 15.6), raya(b, 19.4, b + d * 3.4, 19.4), raya(b + d * 3.4, 15.6, b + d * 3.4, 19.4);
  }
  for (const x of [20.4, 22.7, 25.4]) m.en(x, 0, 26.95, () => hacerCosa(m, "wc"));
}

function biblioteca(e: Escena) {
  const { m, mapa } = e;
  tapetes(e, "#7a2a35");
  const rincon = mapa.zonas.find((z) => z.nombre === "rincon_cuentera");
  if (rincon) {
    const [x, z] = [(rincon.x + rincon.w / 2) / TILE, (rincon.y + rincon.h / 2) / TILE + 0.6];
    ["#7d4fb0", "#a274f0", "#d9c5f7", "#a274f0"].forEach((c, i) => m.oval(x, 0.01 + i * 0.004, z, 4.2 - i * 0.7, 3.2 - i * 0.6, c, { suelo: true, lados: 28 }));
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (1.1 + i * 0.16);
      m.torno(x + Math.cos(a) * 3, 0, z - Math.sin(a) * 2.2, [[0.32, 0], [0.4, 0.09], [0.34, 0.18], [0, 0.2]], ["#e8c040", "#6cbf4a", "#e8843d"][i % 3], 10);
    }
  } else {
    m.losa(12.6, 13.2, 17.4, 18.4, "#a23a48", 0.01), m.losa(12.9, 13.5, 17.1, 18.1, "#c2525f", 0.014);
  }
  // Shelves along the back wall, between the windows.
  for (const x of [4.5, 8.5, 20.5, 24.5]) m.en(x, 0, 1.3, () => hacerCosa(m, "librero_" + (2 + (Math.floor(x) % 3))), 0, 0, 0, 0.62);
}

const CUARTOS: Record<string, Suelo> = { recamara: BARRO, recamara_adulto: LOSETA, bano: ["#a9cfd8", "#9fc6d0"], sala: LOSETA, cocina: BARRO, patio: ["#e0c08c", "#d9b880"] };

const ESTILOS: Record<string, Estilo> = {
  calle: { cielo: "#bfe3f2", fuera: "#9ccb84", suelo: (_, ty) => (ty < 7 ? PASTO : ty < 11 || ty > 15 ? BANQUETA : CALLE), decorar: calle },
  parque: {
    cielo: "#bfe3f2",
    fuera: "#7fb866",
    suelo: (tx, ty, zona) => (zona("plaza") || (tx >= 23 && tx <= 26 && ty >= 24) || (ty >= 26 && ty <= 27 && tx >= 9 && tx < 33) ? ["#e6d3ae", "#dfcaa2"] : zona("area_infantil") ? ["#efb574", "#e9ad6a"] : PASTO),
    decorar: parque,
  },
  casa: {
    cielo: "#cfe6ee",
    fuera: "#9ccb84",
    muro: { cara: "#f6d3b0", tapa: "#cf8a69", alto: 1.25, ventanas: true },
    suelo: (_x, _y, zona) => Object.entries(CUARTOS).find(([n]) => zona(n))?.[1] ?? LOSETA,
    decorar: (e) => tapetes(e, "#4a7fc0"),
  },
  tiendita: { cielo: "#c9d6de", fuera: "#b9b6b0", muro: { cara: "#a8d5bd", tapa: "#1f8a63", alto: 1.35 }, suelo: () => ["#ead9bb", "#e2cfae"], decorar: tiendita },
  biblioteca_planta_baja: { cielo: "#d9e2ee", fuera: "#a9c79a", muro: { cara: "#f2e6cd", tapa: "#8f6a4a", alto: 1.35, ventanas: true }, suelo: () => DUELA, decorar: biblioteca },
  escuela_planta_baja: {
    cielo: "#cfe6ee",
    fuera: "#93c67a",
    muro: { cara: "#f7e2bd", tapa: "#c46a48", alto: 1.2, ventanas: true },
    suelo: (tx, ty) => {
      if (tx < 15 || ty < 9) return tx >= 47 ? CEMENTO : LOSETA;
      if (tx >= 47) return CEMENTO;
      if (ty >= 26 && tx <= 25) return tx < 21 && tx > 17 && ty > 25 ? ["#9fc6dc", "#94bcd4"] : ["#9fc6dc", "#94bcd4"];
      if (ty >= 26 && tx >= 33) return LOSETA;
      if (ty >= 11 && ty <= 23 && tx >= 19 && tx <= 44) return CEMENTO;
      return BARRO;
    },
    decorar: escuela,
  },
};
ESTILOS.biblioteca_planta_alta = ESTILOS.biblioteca_planta_baja;
ESTILOS.escuela_planta_alta = {
  ...ESTILOS.escuela_planta_baja,
  suelo: (tx, ty) => (tx < 15 || ty < 9 || tx > 45 || (ty > 25 && (tx < 18 || tx > 20)) ? LOSETA : BARRO),
};

export function hacerLugar(mapa: Mapa): Lugar3D {
  const { columnas: C, filas: F } = mapa;
  const e = ESTILOS[mapa.lugar] ?? ESTILOS.casa;
  const m = new Molde(true);
  const altura = new Float32Array(C * F);
  const alzar: Escena["alzar"] = (x0, z0, x1, z1, h) => {
    for (let y = Math.max(0, Math.floor(z0)); y < Math.min(F, z1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(C, x1); x++) altura[y * C + x] = h;
  };
  const clase = clasificar(mapa);
  m.losa(-45, -45, C + 45, F + 45, e.fuera, -0.03);
  for (let y = 0; y < F; y++)
    for (let x = 0; x < C; x++) {
      const k = y * C + x;
      if (clase[k] >= MURO && (e.muro || clase[k] === FUERA)) continue;
      const s = e.suelo(x, y, (n) => mapa.zonas.some((z) => z.nombre === n && x * TILE >= z.x && x * TILE < z.x + z.w && y * TILE >= z.y && y * TILE < z.y + z.h));
      m.losa(x, y, x + 1, y + 1, mezclar(s[(x + y) % 2], "#000000", ruido(x, y) * 0.035), 0);
    }
  if (e.muro) {
    const { cara, tapa, alto, ventanas } = e.muro;
    rectangulos(C, F, (k) => clase[k] === MURO, (x0, z0, x1, z1) => {
      m.caja((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, alto, z1 - z0, cara, { tapa });
      m.caja((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0 + 0.05, 0.12, z1 - z0 + 0.05, mezclar(cara, tapa, 0.45));
      alzar(x0, z0, x1, z1, alto);
    });
    if (ventanas)
      for (let y = 0; y < F - 1; y++)
        for (let x = 1; x < C - 1; x += 1) {
          const pared = (dx: number) => clase[y * C + x + dx] === MURO && clase[(y + 1) * C + x + dx] < MURO;
          // Only on the outer walls, away from what hangs on them.
          const afuera = y === 0 || clase[(y - 1) * C + x] === FUERA;
          if (x % 4 !== 2 || !pared(0) || !pared(-1) || !pared(1) || !afuera) continue;
          if (mapa.puntos.some((p) => Math.abs(p.x / TILE - x - 0.5) < 1.9 && p.y / TILE - y < 3.2 && p.y / TILE > y) || mapa.puertas.some((p) => Math.abs((p.x + p.w / 2) / TILE - x - 0.5) < 1.6 && Math.abs(p.y / TILE - y) < 2)) continue;
          ventana(m, x + 0.5, 0.52, y + 1.02, 1.15, 0.55);
        }
  }
  e.decorar?.({ m, mapa, altura, alzar });
  return { geometria: m.geometria(), altura, cielo: e.cielo };
}

// The soft shadows on the floor: at the foot of the walls that face the front, and under each thing and person.
export function sombras(mapa: Mapa, bultos: { x: number; z: number; rx: number; rz: number }[], altura: Float32Array): BufferGeometry {
  const m = new Molde();
  const { columnas: C, filas: F } = mapa;
  for (let y = 0; y < F - 1; y++) for (let x = 0; x < C; x++) if (altura[y * C + x] && !altura[(y + 1) * C + x]) m.losa(x, y + 1, x + 1, y + 1.28, "#2a1c26", 0.02, 34);
  for (const b of bultos) m.oval(b.x, 0.024, b.z, b.rx, b.rz, "#2a1c26", { suelo: true, alfa: 92, borde: 0, lados: 14 });
  return m.geometria();
}
