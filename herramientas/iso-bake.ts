// Hornea el prototipo isométrico: corre Blender headless (iso-bake.py) y cuantiza cada capa a los
// colores clave exactos de su rampa, para que el recoloreado de src/lienzo/arte.ts funcione sin cambios.
// Run: npm run iso  (node herramientas/iso-bake.ts). Con --check solo verifica que los PNG ya horneados
// siguen en su rampa (poka-yoke: si Blender se sale de la rampa, el recoloreado se rompe en silencio).
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { ASSETS, ROOT, leerManifiesto, marcarProvisional, type Rampa } from "./arte.ts";

const RAW = join(tmpdir(), "matices-iso-raw");
const CONTORNO = [40, 26, 20];
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const luz = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

// Piezas a hornear: capas del personaje con rampa (recoloreado exacto), cara y muebles con paleta propia.
const DIRS = ["se", "sw", "ne", "nw"];
const HAIRS = ["largo", "corto", "coleta"];
const FRAMES = [0, 1, 2];
const ANIM: [string, Rampa][] = [["cuerpo", "piel"], ["ropa", "playera"], ["pants", "pants"], ["shoes", "tenis"]];
const PIEZAS: { pieza: string; raw: string; rampa: Rampa | null }[] = [];
for (const d of DIRS) {
  for (const f of FRAMES) for (const [capa, rampa] of ANIM) PIEZAS.push({ pieza: `personaje_iso/${capa}_${d}_f${f}`, raw: `${capa}_${d}_f${f}`, rampa });
  for (const h of HAIRS) PIEZAS.push({ pieza: `personaje_iso/cabello_${h}_${d}`, raw: `cabello_${h}_${d}`, rampa: "cabello" });
}
for (const d of ["se", "ne"]) PIEZAS.push({ pieza: `personaje_iso/cara_${d}`, raw: `cara_${d}`, rampa: null });
const MUEBLES = ["fondo", "cama", "ropero", "mesa", "sillon", "television", "refrigerador", "estufa", "espejo", "maceta", "wc", "lavabo", "fregadero", "piso_tile", "muro_tile"];
for (const o of MUEBLES) PIEZAS.push({ pieza: `lugar_iso/${o}`, raw: o, rampa: null });

// Cada píxel opaco toma el tono de la rampa más cercano en luz; el modo de la pose cae en el tono medio.
// near-black es contorno. Igual que pielAClave/aClave de acomodar.ts, generalizado a cualquier rampa.
function aRampa(px: Uint8ClampedArray, clave: string[]) {
  const tonos = clave.map(hex) as [number, number, number][];
  const suyos: number[] = [];
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) suyos.push(i);
  if (!suyos.length) return;
  const cuenta = new Map<number, number>();
  for (const i of suyos) {
    const l = Math.round(luz(px[i], px[i + 1], px[i + 2]) / 4);
    cuenta.set(l, (cuenta.get(l) ?? 0) + 1);
  }
  const comun = [...cuenta].reduce((a, b) => (b[1] > a[1] ? b : a))[0] * 4;
  const ajuste = luz(...tonos[1]) - comun;
  for (const i of suyos) {
    const l = luz(px[i], px[i + 1], px[i + 2]) + ajuste;
    px.set(l < 42 ? CONTORNO : tonos.reduce((m, c) => (Math.abs(luz(...c) - l) < Math.abs(luz(...m) - l) ? c : m)), i);
    px[i + 3] = 255;
  }
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] <= 128) px[i + 3] = 0;
}

// Paleta corta: los n colores más usados y distintos; cada píxel toma el más cercano. Para muebles/fondo.
function aPaleta(px: Uint8ClampedArray, n = 6) {
  const cuenta = new Map<number, number>();
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) {
    const q = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
    cuenta.set(q, (cuenta.get(q) ?? 0) + 1);
  }
  const rgb = (q: number) => [q >> 16, (q >> 8) & 255, q & 255];
  const dist = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const elegidos: number[][] = [];
  for (const [q] of [...cuenta].sort((a, b) => b[1] - a[1])) {
    if (elegidos.length >= n) break;
    if (elegidos.every((e) => dist(e, rgb(q)) > 30)) elegidos.push(rgb(q));
  }
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] <= 128) { px[i + 3] = 0; continue; }
    const c = [px[i], px[i + 1], px[i + 2]];
    px.set(elegidos.reduce((m, e) => (dist(e, c) < dist(m, c) ? e : m)), i);
    px[i + 3] = 255;
  }
}

async function procesar(raw: string, destino: string, rampa: Rampa | null, clave: string[], [w, h]: [number, number]) {
  const im = await loadImage(join(RAW, raw + ".png"));
  const c = createCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = true; // reduce el supersampling 2× con promedio de área -> bordes limpios
  ctx.drawImage(im, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  if (rampa) aRampa(d.data, clave);
  else aPaleta(d.data, 12);
  ctx.putImageData(d, 0, 0);
  const archivo = join(ASSETS, destino + ".png");
  mkdirSync(dirname(archivo), { recursive: true });
  writeFileSync(archivo, marcarProvisional(c.toBuffer("image/png")));
  return d.data;
}

// Poka-yoke: todo píxel opaco de una capa está en su rampa o en el contorno. Si no, el recoloreado no lo toca.
function enRampa(px: Uint8ClampedArray, clave: string[], id: string) {
  const permitidos = new Set([...clave.map((h) => { const [r, g, b] = hex(h); return (r << 16) | (g << 8) | b; }), (CONTORNO[0] << 16) | (CONTORNO[1] << 8) | CONTORNO[2]]);
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const q = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
    if (!permitidos.has(q)) throw new Error(`${id}: píxel fuera de la rampa (${px[i]},${px[i + 1]},${px[i + 2]}); el recoloreado no lo cambiaría`);
  }
}

async function main() {
  const check = process.argv.includes("--check");
  const m = leerManifiesto();
  if (!check) {
    const r = spawnSync("blender", ["--background", "--python", join(ROOT, "herramientas/iso-bake.py"), "--", RAW], { stdio: "inherit" });
    if (r.status !== 0) throw new Error("Blender falló al hornear");
  }
  const med = (id: string) => m.piezas.find((p) => p.id === id)!.medida;
  for (const { pieza, raw, rampa } of PIEZAS) {
    const clave = rampa ? m.colores[rampa].clave : [];
    const px = check ? await leerPng(pieza) : await procesar(raw, pieza, rampa, clave, med(pieza));
    if (rampa) enRampa(px, clave, pieza);
    if (!check) console.log(`${pieza}${rampa ? ": en rampa " + rampa : ""}`);
  }
  console.log(check ? "ISO_CHECK_OK" : "ISO_BAKE_LISTO");
}

async function leerPng(id: string): Promise<Uint8ClampedArray> {
  const im = await loadImage(join(ASSETS, id + ".png"));
  const c = createCanvas(im.width, im.height);
  const ctx = c.getContext("2d");
  ctx.drawImage(im, 0, 0);
  return ctx.getImageData(0, 0, im.width, im.height).data;
}

main().catch((e) => { console.error(e); process.exit(1); });