// How the child's character looks and the pieces it wears.
export type Direccion = "abajo" | "izq" | "der" | "arriba";
export type Extra = "lentes" | "aretes" | "gorra" | "mochila";
import type { Colores } from "../lienzo/arte";

export interface Apariencia {
  cuerpo: "nina" | "nino";
  cabello: string; // "01".."10"
  ropa: "uniforme" | "casa" | "deporte"; // deporte: only from the wardrobe of the story (Juegos.tsx, Ropero)
  abajo: "pantalon" | "falda"; // only for the uniform
  extras: Extra[];
  // Chosen variant of each color ramp (skin, hair, each garment and extra); a missing ramp is variant 0.
  colores: Colores;
}

// Each body starts with its usual look; hair and clothes stay free for both.
export const LOOK: Record<Apariencia["cuerpo"], Pick<Apariencia, "cabello" | "abajo">> = {
  nina: { cabello: "01", abajo: "falda" },
  nino: { cabello: "06", abajo: "pantalon" },
};

export const APARIENCIA_INICIAL: Apariencia = {
  cuerpo: "nina",
  ...LOOK.nina,
  ropa: "uniforme",
  extras: [],
  colores: {},
};

// What the character has on, bottom to top, by its piece in manifiesto.yaml: its name and its color ramp.
export function capas(a: Apariencia): string[] {
  const ropa = a.ropa === "uniforme" ? ["ropa_uniforme_" + a.abajo, "ropa_uniforme_arriba"] : [`ropa_${a.ropa}_abajo`, `ropa_${a.ropa}_arriba`];
  const extras = (["mochila", "lentes", "aretes", "gorra"] as const).filter((e) => a.extras.includes(e)).map((e) => "extra_" + e);
  return ["cuerpo_" + a.cuerpo, "calzado_tenis", ...ropa, "cabello_" + a.cabello, ...extras].map((c) => "personaje/" + c);
}
