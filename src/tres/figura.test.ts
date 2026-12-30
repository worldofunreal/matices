// Every move is a formula, so one wrong sign would send a foot through the floor or snap an arm from one frame to the
// next. This goes through all of them as the game plays them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3, type Mesh, type Object3D } from "three";
import { Figura, type Pose } from "./figura.ts";
import { GESTOS, HUESOS, nuevos, type Gesto } from "./gestos.ts";
import type { Traje } from "./persona.ts";

const TRAJE: Traje = { piel: "#d9a47a", pelo: "#2a2320", corte: "06", arriba: { tipo: "sueter", color: "#b8322c" }, abajo: { tipo: "pantalon", color: "#4a5568" }, tenis: "#ffffff" };
const TODOS = Object.keys(GESTOS) as Gesto[];
const CUADRO = 1 / 60;
const BRUSCO = 0.75; // radians a joint may turn in one frame: a fast kick does not reach it, a broken formula does

function piernas(o: Object3D): Mesh[] {
  const [, izq, der] = o.children[0].children as Mesh[]; // torso and the two legs hang from the body
  return [izq, der];
}

test("ningún movimiento da un brinco de un cuadro al otro", () => {
  for (const cual of TODOS) {
    const [antes, ahora] = [nuevos(), nuevos()];
    for (let t = 0; t <= GESTOS[cual].dura; t += CUADRO) {
      for (const p of HUESOS) Object.assign(antes[p], ahora[p]), Object.assign(ahora[p], { x: 0, y: 0, z: 0 });
      ahora.alto = ahora.lado = ahora.aplasta = 0;
      GESTOS[cual].mueve(ahora, t);
      for (const p of HUESOS)
        for (const eje of ["x", "y", "z"] as const) {
          assert.ok(Number.isFinite(ahora[p][eje]), `${cual}: ${p}.${eje} en ${t.toFixed(2)} s`);
          if (t) assert.ok(Math.abs(ahora[p][eje] - antes[p][eje]) < BRUSCO, `${cual}: ${p}.${eje} brinca en ${t.toFixed(2)} s`);
        }
    }
  }
});

test("los pies no atraviesan el piso", () => {
  const f = new Figura(TRAJE);
  const v = new Vector3();
  const masBajo = (pose: Pose) => {
    f.posar(pose);
    f.grupo.updateMatrixWorld();
    return Math.min(
      ...piernas(f.grupo).flatMap((m) => {
        const { min, max } = m.geometry.boundingBox!;
        return [min.x, max.x].flatMap((x) => [min.z, max.z].map((z) => v.set(x, min.y, z).applyMatrix4(m.matrixWorld).y));
      }),
    );
  };
  let reloj = 0;
  for (const cual of TODOS) {
    if (cual === "mortal") continue; // the leap that turns it over comes from the world (mundo/motor.ts)
    for (let t = 0; t <= GESTOS[cual].dura; t += CUADRO) assert.ok(masBajo({ reloj: (reloj += CUADRO), gesto: { cual, t } }) > -0.07, `${cual} en ${t.toFixed(2)} s`);
  }
  for (const fuerza of [0.8, 1.3]) for (let paso = 0; paso < 7; paso += 0.1) assert.ok(masBajo({ reloj: (reloj += CUADRO), paso, fuerza }) > -0.07, `al andar (${fuerza})`);
});

test("de un movimiento se pasa a otro sin saltos", () => {
  const f = new Figura(TRAJE);
  const partes = [f.grupo.children[0], ...f.grupo.children[0].children, ...f.grupo.children[0].children[0].children];
  const giros = () => partes.map((p) => p.quaternion.clone());
  let reloj = 0;
  for (const a of TODOS)
    for (const b of TODOS) {
      if (a === b) continue;
      for (let i = 0; i < 20; i++) f.posar({ reloj: (reloj += CUADRO), gesto: { cual: a, t: GESTOS[a].dura / 2 } });
      const antes = giros();
      f.posar({ reloj: (reloj += CUADRO), gesto: { cual: b, t: 0 } });
      giros().forEach((q, i) => assert.ok(q.angleTo(antes[i]) < BRUSCO, `de ${a} a ${b}`));
    }
});
