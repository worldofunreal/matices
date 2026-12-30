// npm test: solid things (cars, wardrobes) take floor from the maps without ever closing the way to a door.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DIAS } from "../datos/progreso.ts";
import { TILE, asentar, cargarMapa, celdaDe, libreCerca, refrescarVidaProcedural, rutaA, type Mapa } from "./mapa.ts";

const HORAS = ["manana", "tarde", "noche"] as const;
const MAPAS = new URL("../../public/mapas/", import.meta.url);
globalThis.fetch = (async (u: string) => ({ json: async () => JSON.parse(readFileSync(new URL(u.replace("mapas/", ""), MAPAS), "utf8")) })) as unknown as typeof fetch;

const puntoDe = (m: Mapa, x: number, y: number) => libreCerca(m, Math.floor(x / TILE), Math.floor((y - 1) / TILE))!;
function llegaA(m: Mapa) {
  const desde = puntoDe(m, ...(Object.values(m.llegadas).map((l) => [l.x, l.y] as [number, number])[0] ?? [m.inicio.x, m.inicio.y]));
  const metas = [...m.puertas.map((p) => ({ que: p.nombre, x: p.x + p.w / 2, y: p.y + p.h / 2 })), ...Object.entries(m.llegadas).map(([que, l]) => ({ que, ...l })), ...m.puntos.filter((p) => p.tipo !== "fauna").map((p) => ({ que: p.nombre, x: p.x, y: p.y + TILE / 2 }))];
  return metas.filter((g) => {
    const hasta = libreCerca(m, celdaDe(g.x, g.y).tx, celdaDe(g.x, g.y).ty);
    return !!hasta && ((hasta.tx === desde.tx && hasta.ty === desde.ty) || rutaA(m, desde, hasta).length > 0);
  }).map((g) => g.que);
}

test("las cosas sólidas no cierran el paso a ninguna puerta, persona ni objeto", async () => {
  for (const archivo of readdirSync(MAPAS))
    for (let i = 0; i < 3 * (DIAS + 1); i++) {
      const lugar = archivo.replace(".json", "");
      const m = await cargarMapa(lugar, `partida-${i}`, 1 + (i % (DIAS + 1)), HORAS[i % 3], i);
      const con = llegaA(m);
      const sin = { ...m, muros: m.muros.slice(), puntos: m.puntos };
      for (const k of m.asentadas) sin.muros[k] = 0;
      assert.deepEqual(con, llegaA(sin), `${lugar}, partida ${i}`);
    }
});

test("al cambiar las cosas de la calle, el suelo que dejaron vuelve a quedar libre", async () => {
  const m = await cargarMapa("calle", "partida", 1, "tarde");
  const base = m.muros.slice();
  for (const k of m.asentadas) base[k] = 0;
  assert.ok(m.asentadas.length > 0);
  refrescarVidaProcedural(m, "partida", "calle", 1, "tarde", 2, 1);
  m.puntos = [];
  asentar(m);
  assert.deepEqual(m.muros, base);
});
