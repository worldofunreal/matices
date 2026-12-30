// Plays the whole story with made-up choices, by the game's own rules (src/datos/progreso.ts, src/mundo/mapa.ts): follows
// the yellow arrow or not, picks any option, skips, pauses, wanders and leaves things undone.
// npm test uses it to prove that every scene can be reached and that no day gets stuck; npm run tiempo, to count minutes.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Escena, Hito } from "virtual:contenido";
import type { Historia, Hora } from "../src/datos/guardado.ts";
import { DIAS, cerrarEscena, claveEscena, completarHistoria, escenaPendiente, escenasDisponibles, hitoActual, horaAlCruzar, pasoDeEscena, pendienteAbierta, primerPaso, puertaCerrada } from "../src/datos/progreso.ts";
import { cargarMapa, quitarAusentes, visible, type Mapa } from "../src/mundo/mapa.ts";
import { ROOT } from "./arte.ts";
import { MINIJUEGOS, validar } from "./contenido.ts";

export type Contenido = Omit<ReturnType<typeof validar>, "escenas" | "hitos"> & { escenas: Escena[]; hitos: Hito[] };
export const leerContenido = () => validar() as unknown as Contenido;

globalThis.fetch = (async (u: string) => ({ json: async () => JSON.parse(readFileSync(join(ROOT, "public", u), "utf8")) })) as unknown as typeof fetch;

// Every place on every day and part of the day, with whoever is there then. One seed is enough: what changes with it are
// the animals and the people passing by, and nothing they do closes a way (mapa.test.ts).
export async function leerMapas(lugares: string[]) {
  const mapas = new Map<string, Mapa>();
  for (const lugar of lugares)
    for (let dia = 1; dia <= DIAS + 1; dia++)
      for (const hora of ["manana", "tarde", "noche"] as const) {
        const m = await cargarMapa(lugar, "jugar", dia, hora);
        m.puntos = m.puntos.filter((p) => visible(p, hora));
        quitarAusentes(m, hora);
        mapas.set(`${lugar}:${dia}:${hora}`, m);
      }
  return (lugar: string, dia: number, hora: Hora) => mapas.get(`${lugar}:${Math.min(dia, DIAS + 1)}:${hora}`)!;
}

export interface Manera {
  curiosidad: number; // how often they go to something else than what the arrow points at
  paseo: number; // how often they walk through any door, or go to bed early
  prisa: number; // how often they go straight to the goal of the day, past what the arrow points at on the way
  cuidado: number; // how often they do a pending thing instead of leaving it
  salta: number; // how often they skip a scene that can be skipped, or hand in an empty sheet
  pausa: number; // how often they leave a scene in its minigame
}
// The kinds of players tried. Nobody real is one of them; between all, they walk every corner of the story.
export const MANERAS: Record<string, { quien: string; como: Manera }> = {
  flecha: { quien: "Sigue la flecha", como: { curiosidad: 0, paseo: 0, prisa: 0, cuidado: 1, salta: 0, pausa: 0 } },
  normal: { quien: "A ratos la sigue", como: { curiosidad: 0.3, paseo: 0.05, prisa: 0.3, cuidado: 0.5, salta: 0.1, pausa: 0.05 } },
  completo: { quien: "Habla con todos", como: { curiosidad: 1, paseo: 0, prisa: 0, cuidado: 1, salta: 0, pausa: 0 } },
  prisa: { quien: "Va directo al objetivo", como: { curiosidad: 0, paseo: 0, prisa: 1, cuidado: 0, salta: 0.3, pausa: 0.05 } },
  inquieto: { quien: "Entra, sale y deja a medias", como: { curiosidad: 0.6, paseo: 0.2, prisa: 0.5, cuidado: 0.2, salta: 0.5, pausa: 0.3 } },
};
export interface Jugada {
  dia: number;
  escena: Escena;
  fin: "hecha" | "negada" | "saltada" | "pausada";
  elegidas: NonNullable<Escena["pasos"][number]["opciones"]>; // the options picked
  jugados: Escena["pasos"]; // the steps seen
}

export function jugar(C: Contenido, mapaDe: Awaited<ReturnType<typeof leerMapas>>, frac: () => number, manera: Manera) {
  const jugadas: Jugada[] = [];
  const objetivos: { dia: number; hito: Hito }[] = []; // the objectives as they came up
  let historia: Historia = completarHistoria({});
  let [lugar, dia, hora] = ["casa", 1, "manana" as Hora];
  const alAzar = <T>(xs: readonly T[]) => xs[Math.floor(frac() * xs.length)];
  const disponible = (al: string) => escenasDisponibles(C.escenas, historia, dia, hora, lugar, al)[0];
  const marcar = (m: string | undefined) => m && !historia.marcas.includes(m) && (historia = { ...historia, marcas: [...historia.marcas, m] });

  // One scene, step by step as Escena.tsx runs it. False when it was left in the middle.
  const escena = (e: Escena): boolean => {
    const j: Jugada = { dia, escena: e, fin: "hecha", elegidas: [], jugados: [] };
    jugadas.push(j);
    const clave = claveEscena(e, dia);
    const acaba = (fin: Jugada["fin"], paso = 0) => ((j.fin = fin), (historia = cerrarEscena(historia, clave, fin !== "pausada", paso)), fin !== "pausada");
    for (let i = pasoDeEscena(historia, clave); i < e.pasos.length; i++) {
      const p = e.pasos[i];
      if (e.saltable && frac() < manera.salta / e.pasos.length) return acaba("saltada");
      if (p.minijuego && frac() < manera.pausa) return acaba("pausada", i);
      j.jugados.push(p);
      marcar(p.marca);
      if (p.opciones) {
        const o = alAzar(p.opciones);
        j.elegidas.push(o);
        if (o.includes("cierra", 3)) return acaba("negada");
      }
      if (p.minijuego) {
        if (["dibujo", "letrero", "retrato", "ultima_pagina"].includes(p.minijuego) && frac() < manera.salta) return acaba("saltada");
        marcar(alAzar(MINIJUEGOS[p.minijuego]));
      }
    }
    return acaba("hecha");
  };
  // What starts by itself in this place, one after another.
  const alLlegar = () => {
    for (let e = disponible("entrar"); e; e = disponible("entrar")) if (!escena(e)) return;
  };
  const cruzar = (destino: string) => {
    const puerta = mapaDe(lugar, dia, hora).puertas.find((d) => d.destino === destino);
    if (!puerta || puertaCerrada(hora, lugar, puerta.horas)) return;
    for (let e = disponible(`salir:${destino}`); e; e = disponible(`salir:${destino}`)) {
      if (e.frena) historia = cerrarEscena(historia, e.id, true, 0);
      escena(e);
      if (e.frena) return; // held at the door once
    }
    hora = horaAlCruzar(hora, lugar, destino);
    lugar = destino;
    alLlegar();
  };
  const tocar = (que: string): void => {
    const e = disponible(que);
    if (e) {
      if (!escena(e)) return;
      alLlegar();
      if (que === "cama" && hora === "noche") tocar(que);
    } else if (que === "cama" && hora === "noche") {
      [dia, hora] = [dia + 1, "manana"];
      if (dia <= DIAS) alLlegar();
    }
  };

  alLlegar();
  for (let turno = 0; dia <= DIAS; turno++) {
    const hito = hitoActual(C.hitos, historia.hechas, dia, hora);
    if (hito && objetivos.at(-1)?.hito !== hito) objetivos.push({ dia, hito });
    if (!hito || turno > 600) return { jugadas, objetivos, historia, atorada: `día ${dia}, ${hora}, en ${lugar}: ${hito?.mision ?? "sin objetivo"}` };
    const familia = C.figuras.filter((f) => lugar === "casa" && escenaPendiente(C.escenas, historia, dia, hora, lugar, f.id)).map((f) => f.id);
    const aqui = [...new Set([...mapaDe(lugar, dia, hora).puntos.map((p) => p.nombre), ...familia])].filter((p) => disponible(p));
    const pendiente = pendienteAbierta(C.pendientes, historia, lugar);
    const otras = aqui.filter((p) => p !== hito.objeto && p !== pendiente?.objeto && (p !== "cama" || hora !== "noche" || frac() < manera.paseo));
    const flecha = C.escenas.find((e) => e.donde === lugar && !e.delicada && e.al !== "calendario" && otras.includes(e.al) && disponible(e.al) === e)?.al; // as Mundo.tsx, guiaDe
    if (frac() < manera.paseo) {
      cruzar(alAzar(C.conexiones[lugar]));
      continue;
    }
    if (otras.length && frac() < manera.curiosidad) tocar(alAzar(otras));
    else if (pendiente && frac() < manera.cuidado) tocar(pendiente.objeto);
    else if (hito.lugar === lugar && hito.objeto) tocar(hito.objeto);
    else if (flecha && !(hito.lugar !== lugar && frac() < manera.prisa)) tocar(flecha);
    else if (hito.lugar !== lugar) cruzar(primerPaso(C.conexiones, lugar, hito.lugar)!);
    // The goal is here and nothing calls: a scene that starts on arrival was left halfway, so out and back in.
    else if (otras.length) tocar(otras[0]);
    else cruzar(alAzar(C.conexiones[lugar]));
  }
  return { jugadas, objetivos, historia, atorada: null };
}
