// npm test: the real story (contenido/escenas.yaml) played from Monday to Saturday by made-up players (herramientas/jugar.ts).
// No choice, pause or thing left undone may leave a child stuck, and every scene written must be one somebody can live.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MANERAS, jugar, leerContenido, leerMapas } from "../../herramientas/jugar.ts";
import { TILE, celdaDe, libreCerca, rutaA } from "../mundo/mapa.ts";
import { azar } from "./azar.ts";

const C = leerContenido();
const mapaDe = await leerMapas(C.lugares);
const partidas = Object.entries(MANERAS).flatMap(([nombre, m]) => Array.from({ length: 120 }, (_, i) => jugar(C, mapaDe, azar(`${nombre}:${i}`).frac, m.como)));

test("la historia siempre llega al final", () => {
  assert.deepEqual([...new Set(partidas.flatMap((p) => p.atorada ?? []))], []);
});

test("cada escena de la historia se puede vivir completa", () => {
  const vividas = new Set(partidas.flatMap((p) => p.jugadas.filter((j) => j.fin === "hecha").map((j) => j.escena.id)));
  assert.deepEqual(C.escenas.filter((e) => !e.libre && !vividas.has(e.id)).map((e) => e.id), []);
});

test("se llega caminando a cada persona y cosa de la historia, el día y la hora en que hace falta", () => {
  const lejos: string[] = [];
  for (const e of C.escenas)
    for (const dia of e.dia ? [e.dia] : [1, 2, 3, 4, 5, 6, 7])
      for (const hora of e.hora ? [e.hora] : (["manana", "tarde", "noche"] as const)) {
        const m = mapaDe(e.donde, dia, hora);
        const inicio = Object.values(m.llegadas)[0] ?? m.inicio;
        const desde = libreCerca(m, Math.floor(inicio.x / TILE), Math.floor((inicio.y - 1) / TILE))!;
        for (const p of m.puntos.filter((p) => p.nombre === e.al)) {
          const c = celdaDe(p.x, p.y + TILE / 2);
          const hasta = libreCerca(m, c.tx, c.ty);
          if (!hasta || ((hasta.tx !== desde.tx || hasta.ty !== desde.ty) && !rutaA(m, desde, hasta).length)) lejos.push(`${e.id}, día ${dia}, ${hora}`);
        }
      }
  assert.deepEqual(lejos, []);
});
