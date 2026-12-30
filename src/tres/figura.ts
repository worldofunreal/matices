// A person on their joints: six meshes that share the material, posed by numbers. The child and everyone else in the
// world are one of these; what each move does is in gestos.ts.
import { Box3, Group, Mesh, Vector3, type Material } from "three";
import { GESTOS, HUESOS, PARTES, anda, nuevos, quieto, suave, type Gesto, type Parte } from "./gestos.ts";
import { ALTO, EJES, partesDe, type Traje } from "./persona.ts";
import { MATERIAL } from "./pintor.ts";

export interface Pose {
  reloj: number; // seconds, for what goes on by itself: the breath, a look around
  paso?: number; // where in the walk, in radians
  fuerza?: number; // 0 standing, 0.8 walking, 1.3 running
  gesto?: { cual: Gesto; t: number } | null; // what they are doing and for how many seconds
  calma?: boolean; // the device asks for less motion: standing is standing still
}

const RAPIDOS: ReadonlySet<string> = new Set<Gesto>(["salto", "salto_vuelta", "mortal", "golpe_der", "golpe_izq", "patada"]); // over before a slow change would let them be seen
const META = nuevos(); // the posture being worked out: one for everybody, each figure is posed and done
const CENTRO = new Vector3();
const VUELTA = Math.PI * 2;

export class Figura {
  readonly grupo = new Group();
  readonly caja = new Box3(); // the space they take standing
  private cuerpo = new Group();
  private partes = {} as Record<Parte, Mesh>;
  private esta = nuevos(); // the posture they have
  private antes = nuevos(); // the one they had when what they do changed
  private falda: boolean;
  private hace = "";
  private desde = 0;

  constructor(t: Traje) {
    this.falda = t.abajo.tipo === "falda" || t.abajo.tipo === "larga";
    const g = partesDe(t);
    for (const p of PARTES) {
      const malla = (this.partes[p] = new Mesh(g[p], MATERIAL));
      malla.position.set(...EJES[p]);
      this.caja.union(g[p].boundingBox!.clone().translate(malla.position));
    }
    const { torso, cabeza, brazoIzq, brazoDer, piernaIzq, piernaDer } = this.partes;
    for (const m of [cabeza, brazoIzq, brazoDer]) m.position.sub(torso.position), torso.add(m); // they go where the trunk goes
    this.cuerpo.add(torso, piernaIzq, piernaDer);
    this.grupo.add(this.cuerpo);
  }

  posar({ reloj, paso = 0, fuerza = 0, gesto = null, calma = false }: Pose) {
    const m = META;
    for (const p of HUESOS) m[p].x = m[p].y = m[p].z = 0;
    m.alto = m.lado = m.aplasta = 0;
    const cual = gesto?.cual === "mortal" && this.falda ? "salto_vuelta" : gesto?.cual; // nobody goes head down in a skirt
    const hace = cual ?? (fuerza ? "anda" : "quieto");
    if (cual) GESTOS[cual].mueve(m, gesto!.t);
    else if (fuerza) anda(m, paso, fuerza);
    else quieto(m, calma ? 0 : reloj);

    // From one thing to the next there is no jump: the new move takes over from the posture they had. The first one has
    // nothing to come from and is taken at once, as in a still picture.
    const e = this.esta;
    const a = this.antes;
    if (hace !== this.hace) {
      for (const p of HUESOS) for (const eje of ["x", "y", "z"] as const) a[p][eje] = e[p][eje] - VUELTA * Math.round(e[p][eje] / VUELTA); // a whole turn is no turn
      (a.alto = e.alto), (a.lado = e.lado), (a.aplasta = e.aplasta);
      this.desde = this.hace ? reloj : -Infinity;
      this.hace = hace;
    }
    const k = suave((reloj - this.desde) / (RAPIDOS.has(hace) ? 0.06 : 0.24));
    for (const p of HUESOS) for (const eje of ["x", "y", "z"] as const) e[p][eje] = a[p][eje] + (m[p][eje] - a[p][eje]) * k;
    for (const c of ["alto", "lado", "aplasta"] as const) e[c] = a[c] + (m[c] - a[c]) * k;

    for (const p of PARTES) this.partes[p].rotation.set(e[p].x, e[p].y, e[p].z);
    const c = this.cuerpo;
    c.rotation.set(e.cuerpo.x, e.cuerpo.y, e.cuerpo.z);
    c.scale.set(1 + e.aplasta * 0.5, 1 - e.aplasta, 1 + e.aplasta * 0.5);
    // The whole body turns around its middle, not around its feet.
    CENTRO.set(0, (ALTO / 2) * c.scale.y, 0);
    c.position.set(e.lado, e.alto + CENTRO.y, 0).sub(CENTRO.applyEuler(c.rotation));
  }

  // Everything they wear in another material, for the flash of a blow.
  vestir(m: Material) {
    for (const p of PARTES) this.partes[p].material = m;
  }

  // The geometry lives in the graphics chip until it is told to go.
  soltar() {
    for (const p of PARTES) this.partes[p].geometry.dispose();
  }
}
