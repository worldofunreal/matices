// The child's Apariencia turned into the clothes and hair of the block person. The colors are the same ramps the
// child picks from (manifiesto.yaml), so a saved character keeps its look.
import { colorClaro, colorMedio } from "../lienzo/arte.ts";
import type { Apariencia } from "../personaje/apariencia.ts";
import type { Traje } from "./persona.ts";
import type { Rampa } from "../../herramientas/arte.ts";

export function trajeDe(a: Apariencia): Traje {
  const claro = (r: Rampa) => colorClaro(r, a.colores[r] ?? 0);
  const medio = (r: Rampa) => colorMedio(r, a.colores[r] ?? 0);
  const lleva = (e: Apariencia["extras"][number]) => (a.extras.includes(e) ? claro(e) : undefined);
  const uniforme = a.ropa === "uniforme";
  return {
    piel: medio("piel"),
    pelo: claro("cabello"),
    corte: a.cabello,
    arriba: { tipo: uniforme ? "sueter" : a.ropa === "deporte" ? "deporte" : "playera", color: claro(uniforme ? "sueter" : "playera") },
    abajo: uniforme ? { tipo: a.abajo, color: claro("uniforme_abajo") } : { tipo: a.ropa === "deporte" ? "short" : "pantalon", color: claro("pants") },
    tenis: claro("tenis"),
    pestanas: a.cuerpo === "nina",
    lentes: lleva("lentes"),
    aretes: lleva("aretes"),
    gorra: lleva("gorra"),
    mochila: lleva("mochila"),
  };
}
