// How everyone else looks, by the name of their figure on the maps (personajes/…, figuras/…). `piel` is a tone of the
// skin ramp; the family wears the child's and passers-by get theirs from the seed, so it may come from outside. `hace` is
// what they are always doing, a while on and a while off (gestos.ts).
import { colorMedio } from "../lienzo/arte.ts";
import type { Gesto } from "./gestos.ts";
import type { Traje } from "./persona.ts";

type Vecino = Omit<Traje, "piel" | "tenis"> & { piel?: number; tenis?: string; hace: Gesto };
const NEGRO = "#2a2422";
const CAFE = "#4a3426";
const CANAS = "#b9b7b4";
const MARINO = "#2f3f6e";
const MEZCLILLA = "#3d5a86";
const sueter = { tipo: "sueter", color: "#8a8a92" } as const;
const GRIS = "#96969c";

const GENTE: Record<string, Vecino> = {
  clara: { piel: 1, pelo: CANAS, corte: "06", arriba: { tipo: "saco", color: "#8a9650" }, abajo: { tipo: "pantalon", color: MARINO }, alto: 1.14, lentes: "#4a3426", hace: "shh" },
  companero_1: { piel: 2, pelo: CAFE, corte: "05", arriba: sueter, abajo: { tipo: "falda", color: GRIS }, pestanas: true, hace: "cuerda" },
  companero_2: { piel: 1, pelo: NEGRO, corte: "06", arriba: sueter, abajo: { tipo: "pantalon", color: GRIS }, mano: "libreta", hace: "dibuja" },
  companero_3: { piel: 2, pelo: NEGRO, corte: "07", arriba: sueter, abajo: { tipo: "pantalon", color: GRIS }, mano: "lupa", hace: "investiga" },
  companero_4: { piel: 1, pelo: NEGRO, corte: "10", arriba: sueter, abajo: { tipo: "falda", color: GRIS }, pestanas: true, hace: "tararea" },
  conserje: { piel: 3, pelo: NEGRO, corte: "06", arriba: { tipo: "camisa", color: "#3b5fa8" }, abajo: { tipo: "pantalon", color: "#2f4c8a" }, alto: 1.2, mano: "escoba", hace: "barre" },
  cuentera: { piel: 2, pelo: CANAS, corte: "03", arriba: { tipo: "saco", color: "#34508a", dentro: "#e8dcc4" }, abajo: { tipo: "larga", color: "#283f6f" }, alto: 1.1, lentes: "#d1a12e", mano: "libro", hace: "cuenta" },
  don_chuy: { piel: 1, pelo: CANAS, corte: "canas", arriba: { tipo: "delantal", color: "#f2f0ea", dentro: "#2b4484" }, abajo: { tipo: "pantalon", color: "#33405e" }, alto: 1.18, bigote: "#a5a29e", hace: "limpia" },
  lucia: { piel: 2, pelo: NEGRO, corte: "chongo", arriba: { tipo: "saco", color: "#2c3f70" }, abajo: { tipo: "falda", color: "#8d8a86" }, alto: 1.18, pestanas: true, tenis: "#2a2a2e", hace: "explica" },
  nico: { piel: 1, pelo: NEGRO, corte: "07", arriba: sueter, abajo: { tipo: "pantalon", color: GRIS }, hace: "calienta" },
  orientadora: { piel: 2, pelo: CAFE, corte: "01", arriba: { tipo: "saco", color: "#5fb3a8" }, abajo: { tipo: "pantalon", color: MARINO }, alto: 1.16, lentes: "#2a2a2e", pestanas: true, hace: "asiente" },
  vecino_1: { piel: 3, pelo: NEGRO, corte: "06", arriba: { tipo: "playera", color: "#3f7a4c" }, abajo: { tipo: "pantalon", color: MEZCLILLA }, alto: 1.2, hace: "abanica" },
  vecino_2: { piel: 2, pelo: NEGRO, corte: "05", arriba: { tipo: "camisa", color: "#3f6fc0" }, abajo: { tipo: "pantalon", color: "#33363f" }, alto: 1.14, pestanas: true, mano: "bolsa", hace: "reloj" },
  vecino_3: { piel: 3, pelo: CANAS, corte: "gorro", arriba: { tipo: "camisa", color: "#a9c6e8" }, abajo: { tipo: "pantalon", color: "#8b8680" }, alto: 1.14, bigote: "#b9b7b4", hace: "espalda" },
  vecino_4: { piel: 4, pelo: CAFE, corte: "02", arriba: { tipo: "sudadera", color: "#eabf3f" }, abajo: { tipo: "pantalon", color: MEZCLILLA }, alto: 1.12, pestanas: true, hace: "pasito" },
  abuela: { pelo: "#d4d2cf", corte: "chongo", arriba: { tipo: "saco", color: "#4a7fc0" }, abajo: { tipo: "larga", color: "#2f7f8c" }, alto: 1.06, pestanas: true, hace: "asiente" },
  abuelo: { pelo: "#d4d2cf", corte: "canas", arriba: { tipo: "camisa", color: "#9cc4ea" }, abajo: { tipo: "pantalon", color: "#2f4470" }, alto: 1.16, bigote: "#d4d2cf", hace: "espalda" },
  hermana_mayor: { pelo: CAFE, corte: "05", arriba: { tipo: "sudadera", color: "#4f78c4" }, abajo: { tipo: "pantalon", color: MEZCLILLA }, alto: 1.08, pestanas: true, hace: "tararea" },
  hermano_mayor: { pelo: NEGRO, corte: "07", arriba: { tipo: "sudadera", color: "#2f4680" }, abajo: { tipo: "pantalon", color: "#34456c" }, alto: 1.12, hace: "robot" },
  hermana_menor: { pelo: CAFE, corte: "04", arriba: { tipo: "playera", color: "#7fb8ec" }, abajo: { tipo: "falda", color: "#4a82cc" }, alto: 0.8, pestanas: true, hace: "brinca" },
  hermano_menor: { pelo: NEGRO, corte: "06", arriba: { tipo: "playera", color: "#a8d4f2" }, abajo: { tipo: "short", color: "#3f66a8" }, alto: 0.8, hace: "brinca" },
  madrastra: { pelo: "#5b3526", corte: "02", arriba: { tipo: "playera", color: "#2a92a0" }, abajo: { tipo: "pantalon", color: "#2f4470" }, alto: 1.18, pestanas: true, hace: "mira" },
  padrastro: { pelo: NEGRO, corte: "06", arriba: { tipo: "camisa", color: "#a9d0f0" }, abajo: { tipo: "pantalon", color: "#2f4470" }, alto: 1.22, hace: "reloj" },
  mama: { pelo: "#5b3526", corte: "05", arriba: { tipo: "camisa", color: "#3f7fcf" }, abajo: { tipo: "pantalon", color: "#33507f" }, alto: 1.16, pestanas: true, aretes: "#f2c64a", hace: "atareada" },
  papa: { pelo: NEGRO, corte: "06", arriba: { tipo: "camisa", color: "#2c3f70" }, abajo: { tipo: "pantalon", color: "#33507f" }, alto: 1.22, hace: "cruzado" },
  tia: { pelo: "#5b3526", corte: "01", arriba: { tipo: "playera", color: "#3f6fc0" }, abajo: { tipo: "pantalon", color: "#2f4470" }, alto: 1.16, pestanas: true, hace: "tararea" },
  tio: { pelo: NEGRO, corte: "08", arriba: { tipo: "camisa", color: "#2c3f70" }, abajo: { tipo: "pantalon", color: "#33507f" }, alto: 1.22, barba: "#3a2c26", hace: "estira" },
  otra_persona: { pelo: CAFE, corte: "06", arriba: { tipo: "saco", color: "#2c3f70", dentro: "#c8ccd2" }, abajo: { tipo: "pantalon", color: "#33405e" }, alto: 1.18, hace: "reloj" },
  prima: { pelo: NEGRO, corte: "10", arriba: { tipo: "playera", color: "#9fd6f4" }, abajo: { tipo: "short", color: "#34508a" }, alto: 0.94, pestanas: true, hace: "pasito" },
  primo: { pelo: "#5e2c1c", corte: "07", arriba: { tipo: "deporte", color: "#8fb6dc" }, abajo: { tipo: "short", color: "#4a6aa0" }, alto: 0.94, hace: "rodeo" },
};

export function trajeDeVecino(figura: string, piel?: number): (Traje & { hace: Gesto }) | null {
  const v = GENTE[figura];
  return v ? { tenis: "#3a3a3e", ...v, piel: colorMedio("piel", piel ?? v.piel ?? 1) } : null;
}
