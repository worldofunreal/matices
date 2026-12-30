import { useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { Mesh } from "three";
import { CUADRO, pieza } from "./arte";
import type { Apariencia, Direccion } from "../personaje/apariencia";
import { Figura, type Pose } from "../tres/figura.ts";
import { GESTOS, type Gesto } from "../tres/gestos.ts";
import { ALTO, type Traje } from "../tres/persona.ts";
import { trajeDe } from "../tres/traje.ts";
import { trajeDeVecino } from "../tres/gente.ts";
import { hacerCosa } from "../tres/cosas.ts";
import { Molde } from "../tres/molde.ts";
import { MATERIAL, retratar, type Encuadre } from "../tres/pintor.ts";

const GIRO: Record<Direccion, number> = { abajo: 0, der: Math.PI / 2, arriba: Math.PI, izq: -Math.PI / 2 };
const ENTERO: Encuadre = { centro: ALTO / 2 + 0.09, distancia: 4.7 };
const TARIMA: Encuadre = { centro: ALTO / 2 + 0.29, distancia: 5.64, desde: 0.3 }; // the same size and floor, with room for arms and leaps
const [ANCHO_TARIMA, ALTO_TARIMA] = [1.6, 1.2]; // how much bigger that picture is; it goes over what is around it
const BUSTO: Encuadre = { centro: 1.13, distancia: 2.62, desde: 0.1 };
const PASO_MS = 33; // the stage is drawn 30 times a second: enough for the eye, half the work
const DESCANSO_MS = 2500; // after being turned by a finger it stands still this long, to be looked at

// What the character does on the stage, one thing after another. With seconds: how long, and a leap goes slower than
// in the world.
const NUMEROS: [Gesto | "quieto" | "anda" | "corre", number?][] = [
  ["saluda"], ["quieto", 1], ["pasito"], ["quieto", 0.8], ["anda", 2.2], ["corre", 1.6], ["mortal", 0.6], ["quieto", 1.2], ["rodeo"],
  ["mira"], ["robot"], ["quieto", 1], ["salto_vuelta", 0.6], ["festeja"], ["quieto", 1.5],
];
const seg = ([que, s]: (typeof NUMEROS)[number]) => s ?? GESTOS[que as Gesto].dura;
const FUNCION = NUMEROS.reduce((n, x) => n + seg(x), 0);
function enTarima(t: number): Omit<Pose, "reloj"> & { sube?: number } {
  let u = t % FUNCION;
  const numero = NUMEROS.find((x) => u < seg(x) || ((u -= seg(x)), false)) ?? NUMEROS[0];
  const [que, s] = numero;
  if (que === "quieto") return {};
  if (que === "anda" || que === "corre") return que === "anda" ? { paso: u * 11, fuerza: 0.8 } : { paso: u * 20, fuerza: 1.3 };
  const va = u / seg(numero);
  return { gesto: { cual: que, t: va * GESTOS[que].dura }, sube: s ? 0.38 * Math.sin(va * Math.PI) : 0 };
}

// The child's character in 3D (48 × 64 at each scale). Still, or in the middle of a `gesto`. With `desfila` it shows what
// it can do, and a finger or the mouse turns it around, to see the back of the hair and the backpack.
export function Personaje({ a, escala, direccion = "abajo", desfila = false, gesto }: { a: Apariencia; escala: number; direccion?: Direccion; desfila?: boolean; gesto?: Gesto }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const giro = useRef(0);
  const dedo = useRef<{ id: number; x: number } | null>(null);
  const descansa = useRef(0);
  const va = useRef(0); // seconds of the show so far: it goes on where it was when the clothes change
  const [w0, h0] = [CUADRO.ancho * escala, CUADRO.alto * escala];
  const [w, h] = desfila ? [Math.round(w0 * ANCHO_TARIMA), Math.round(h0 * ALTO_TARIMA)] : [w0, h0];
  useLayoutEffect(() => {
    const f = new Figura(trajeDe(a));
    // A little to the side, so a character that stands still shows it has depth.
    const base = GIRO[direccion] + (desfila ? 0 : direccion === "arriba" ? 0.35 : -0.3);
    const vivo = desfila && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ultimo = performance.now();
    const pintar = (t: number) => {
      if (dedo.current) descansa.current = t + DESCANSO_MS;
      if (vivo && t >= descansa.current) va.current += Math.min(0.1, (t - ultimo) / 1000);
      ultimo = t;
      const { sube = 0, ...pose } = vivo && t >= descansa.current ? enTarima(va.current) : {};
      f.posar({ reloj: vivo ? t / 1000 : 0, gesto: gesto && { cual: gesto, t: GESTOS[gesto].dura / 2 }, ...pose });
      f.grupo.position.y = sube;
      f.grupo.rotation.y = base + giro.current;
      if (ref.current) retratar(ref.current, w, h, f.grupo, desfila ? TARIMA : ENTERO);
    };
    pintar(ultimo);
    let cuadro = 0;
    if (desfila) {
      const seguir = (t: number) => {
        if (t - ultimo >= PASO_MS - 2) pintar(t);
        cuadro = requestAnimationFrame(seguir);
      };
      cuadro = requestAnimationFrame(seguir);
    }
    return () => {
      cancelAnimationFrame(cuadro);
      f.soltar();
    };
  }, [a, direccion, desfila, gesto, w, h]);
  const girar = desfila && {
    onPointerDown: (e: PointerEvent) => ((dedo.current = { id: e.pointerId, x: e.clientX }), e.currentTarget.setPointerCapture(e.pointerId)),
    onPointerMove: (e: PointerEvent) => {
      if (dedo.current?.id !== e.pointerId) return;
      giro.current += (e.clientX - dedo.current.x) * 0.012;
      dedo.current.x = e.clientX;
    },
    onPointerUp: () => (dedo.current = null),
    onPointerCancel: () => (dedo.current = null),
  };
  // On the stage the picture is bigger than the room it takes: what sticks out goes over its surroundings.
  const tarima: CSSProperties | false = desfila && { margin: `${h0 - h}px ${(w0 - w) / 2}px 0`, touchAction: "none", cursor: "grab" };
  return <canvas ref={ref} {...girar} style={{ width: w, height: h, ...tarima }} />;
}

function Busto({ traje, llave, ancho, alto }: { traje: () => Traje | null; llave: string; ancho: number; alto: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const t = traje();
    if (!t) return;
    const f = new Figura(t);
    f.posar({ reloj: 0 });
    f.grupo.rotation.y = -0.22;
    retratar(ref.current!, ancho, alto, f.grupo, BUSTO);
    f.soltar();
  }, [llave, ancho, alto]);
  return <canvas ref={ref} style={{ width: ancho, height: alto }} />;
}

// The head of the character, facing the viewer: shows hair and head extras (36 × 32 at each scale).
export const Cabeza = ({ a, escala }: { a: Apariencia; escala: number }) => <Busto traje={() => trajeDe(a)} llave={JSON.stringify(a)} ancho={36 * escala} alto={32 * escala} />;

// The head of anyone else in the story by the name of their figure (tres/gente.ts), so a person looks the same in
// the world and on the cards.
export const Cara = ({ id, piel, tam }: { id: string; piel?: number; tam: number }) => <Busto traje={() => trajeDeVecino(id, piel)} llave={`${id}~${piel}`} ancho={tam} alto={tam} />;

// A piece of furniture with the color the child chose.
export function Mueble({ id, tinte, tam }: { id: string; tinte?: string; tam: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const m = new Molde(false, tinte ?? null);
    hacerCosa(m, id);
    const malla = new Mesh(m.geometria(), MATERIAL);
    const { min, max } = malla.geometry.boundingBox!;
    malla.rotation.y = -0.45;
    malla.position.z = 0.5;
    const lado = Math.max(max.y, max.x - min.x, max.z - min.z);
    retratar(ref.current!, tam, tam, malla, { centro: max.y / 2, distancia: lado * 3.1, desde: lado * 1.25 });
    malla.geometry.dispose();
  }, [id, tinte, tam]);
  return <canvas ref={ref} style={{ width: tam, height: tam }} />;
}

// A single image piece (an icon of a minigame).
export function Imagen({ id, piel = 0, tam }: { id: string; piel?: number; tam: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    void pieza(id, { piel }).then((l) => {
      const c = ref.current;
      if (!c) return; // the picture left the screen before it loaded
      c.width = l.width;
      c.height = l.height;
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(l, 0, 0);
    });
  }, [id, piel]);
  return <canvas ref={ref} className="pixel" style={{ width: tam, height: tam }} />;
}
