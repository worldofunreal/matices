// npm run tiempo: how long the story takes to play, estimated by playing it many times with made-up choices (jugar.ts).
// It is a gauge for writing, not a measurement: the real minutes of each child are on the dashboard (src/admin/calculos.ts,
// minutos). The assumptions are below; change them when a timed playthrough says otherwise.
import { azar } from "../src/datos/azar.ts";
import { DIAS } from "../src/datos/progreso.ts";
import { MANERAS, jugar, leerContenido, leerMapas, type Jugada } from "./jugar.ts";

const PALABRAS_POR_MINUTO = 150; // read aloud by the voice
const POR_LINEA = 2; // seconds: turning the page, the next speaker
const POR_DECISION = 7; // seconds to read the options and choose
const AL_TOCAR = 15; // seconds to reach whoever or whatever starts the scene; the ones on arrival start by themselves
const POR_OBJETIVO = 30; // seconds walking to each objective of the day
const POR_EFECTO = 3;
const MINIJUEGO: Record<string, number> = {
  refri: 40, estufa: 20, ropero: 30, cuerda: 30, pistas: 40, evidencia: 40, hojas: 45, examen: 60, tienda: 60, trabajo: 40,
  globos: 45, balonazo: 12, tiro: 30, lavar_tenis: 20, lavar_sarten: 20, lavar_trastes: 20, dibujo: 60, letrero: 90, retrato: 60, ultima_pagina: 90,
};
const PARTIDAS = 200; // of each kind

const leer = (t: string | null | undefined) => ((t ?? "").split(/\s+/).filter(Boolean).length / PALABRAS_POR_MINUTO) * 60;
function segundos(j: Jugada) {
  let s = j.escena.al === "entrar" ? 0 : AL_TOCAR;
  let elegidas = 0;
  for (const p of j.jugados) {
    if (p.texto) s += leer(p.texto) + POR_LINEA;
    if (p.opciones) s += POR_DECISION + p.opciones.reduce((a, o) => a + leer(o[1]) / 2, 0) + leer(j.elegidas[elegidas++]?.[2]);
    if (p.minijuego) s += MINIJUEGO[p.minijuego] ?? 45;
    if (p.efecto) s += POR_EFECTO;
  }
  return s;
}

const C = leerContenido();
const mapaDe = await leerMapas(C.lugares);
const dias = Array.from({ length: DIAS }, (_, i) => i + 1);
const medio = (xs: number[], parte = 0.5) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) * parte)];
const min = (s: number) => (s / 60).toFixed(1).padStart(5);

console.log(`${"".padEnd(26)}${dias.map((d) => `día ${d}`.padStart(7)).join("")}   historia (9 de cada 10 partidas)`);
for (const [manera, m] of Object.entries(MANERAS)) {
  const partidas = Array.from({ length: PARTIDAS }, (_, i) => {
    const r = jugar(C, mapaDe, azar(`${manera}:${i}`).frac, m.como);
    return dias.map((d) => r.jugadas.filter((j) => j.dia === d).reduce((a, j) => a + segundos(j), 0) + r.objetivos.filter((o) => o.dia === d).length * POR_OBJETIVO);
  });
  const totales = partidas.map((p) => p.reduce((a, x) => a + x, 0));
  console.log(`${m.quien.padEnd(26)}${dias.map((_, i) => min(medio(partidas.map((p) => p[i]))).padStart(7)).join("")}   ${min(medio(totales)).trim()} min (${min(medio(totales, 0.05)).trim()} a ${min(medio(totales, 0.95)).trim()})`);
}
