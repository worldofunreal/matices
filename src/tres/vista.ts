// The walking world as the child sees it: the place, the people and things on it, the child's character and a camera
// that follows them from behind and above. mundo/motor.ts moves everything in map pixels and tells this what to draw.
import { Box3, BufferGeometry, Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Quaternion, Scene, Vector3, type Object3D, type WebGLRenderer } from "three";
import type { Hora } from "../datos/guardado";
import { TILE, visible, type Mapa, type Punto } from "../mundo/mapa.ts";
import { EN_PARED, hacerCosa, nombreDe } from "./cosas.ts";
import { Figura, type Pose } from "./figura.ts";
import { trajeDeVecino } from "./gente.ts";
import { GESTOS, type Gesto } from "./gestos.ts";
import { hacerLugar, sombras, type Lugar3D } from "./lugares.ts";
import { Molde } from "./molde.ts";
import { ALTO, type Traje } from "./persona.ts";
import { MATERIAL, TENUE, alPedirMundo, elPintor } from "./pintor.ts";

const LUZ: Record<Hora, string> = { manana: "#ffffff", tarde: "#ffe6c4", noche: "#7d8cc4" }; // multiplied over everything
const FOV = 35; // of the short side of the screen
export const DISTANCIAS = [21, 15, 10.5, 7]; // tiles from the camera to the child, one per zoom step
export const MIRADA = { giro: 0, alto: 0.76 }; // where the camera starts: behind the child, looking down
export const TOPES = { giro: 1.1, bajo: 0.42, sobre: 1.25 }; // the buildings and pictures on the walls face the front, so it never goes behind them
const MAX_PIXELES = 1.5; // sharper than this is not seen on a small screen and costs double
const PARTICULAS = 96;
const DESCANSO = 3.5; // seconds everyone in the town rests, at least, before doing their own thing again

export interface Particula {
  x: number;
  y: number;
  alto: number;
  r: number;
  color: string;
  plana?: boolean;
}
export interface Toma {
  x: number; // the child, in map pixels
  y: number;
  angulo: number; // where they face, 0 is toward the front
  pose: Pose;
  salto: number; // tiles off the floor
  escala: [number, number]; // width and height, for the squash of a jump
  camara: { giro: number; alto: number; distancia: number };
  halos: { x: number; y: number; r: number; fuerza: number }[];
  particulas: Particula[];
  destello: Punto | null; // who was just hit
  gesto: (p: Punto) => Pose["gesto"]; // what they do because of the story or the child, over their own thing
  sacudida: (p: Punto) => { x: number; y: number; ancho: number; alto: number } | null;
  mira: (p: Punto) => boolean; // who turns to the child
}

interface Bulto {
  punto: Punto;
  caja: Box3; // the space it takes, standing at its place
  geometria: BufferGeometry | null; // of a thing or an animal
  figura: Figura | null; // a person
  hace: Gesto | null; // what they are always doing (gente.ts)
  talla: number;
  fase: number; // everyone at their own time
  x: number;
  z: number;
  cuerpo: Object3D | null; // people and animals have their own; things share one per kind
  grupo: InstancedMesh | null;
  indice: number;
  giro: number;
  gusto: number; // how happy an animal is, 0 to 1
  movido: boolean;
}

export class Vista {
  readonly canvas: HTMLCanvasElement;
  private p: WebGLRenderer;
  private escena = new Scene();
  private camara = new PerspectiveCamera(FOV, 1, 0.4, 95);
  private mapa: Mapa;
  private hora: Hora;
  private lugar: Lugar3D;
  private suelo: Mesh;
  private sombras: Mesh;
  private figura: Figura;
  private sombraNino: Mesh;
  private halos: Mesh[] = [];
  private nieve: InstancedMesh;
  private destello: Mesh;
  private blanca: Figura | null = null; // the person in the flash of a blow
  private bultos: Bulto[] = [];
  private geometrias = new Map<string, BufferGeometry>();
  private gente = new Map<string, Figura>();
  private grupos: InstancedMesh[] = [];
  private foco = new Vector3();
  private lejos = 0; // the distance in use: shorter while a wall is in the way
  private iniciada = false;
  private ancho = 1;
  private alto = 1;
  private pw = 0;
  private escala = 1; // share of the pixels of the screen in use (calibrar)
  private medida = { cuadros: 0, ms: 0, antes: 0, fija: false };
  private luz = new Color();
  private textos = new WeakMap<HTMLElement, string>();

  // Only where the browser can draw in 3D (pintor.ts).
  constructor(mapa: Mapa, hora: Hora, traje: Traje) {
    this.p = elPintor()!;
    this.canvas = this.p.domElement;
    this.mapa = mapa;
    this.hora = hora;
    this.luz.set(LUZ[hora]);
    this.lugar = hacerLugar(mapa);
    this.suelo = new Mesh(this.lugar.geometria, MATERIAL);
    this.suelo.renderOrder = 1; // what stands in front is drawn first, so the pixels it covers are not painted twice
    this.suelo.matrixAutoUpdate = false;
    this.sombras = new Mesh(new BufferGeometry(), TENUE);
    this.sombras.matrixAutoUpdate = false;
    this.figura = new Figura(traje);
    const redonda = new Molde();
    redonda.oval(0, 0, 0, 0.42, 0.34, "#2a1c26", { suelo: true, alfa: 105, borde: 0, lados: 14 });
    this.sombraNino = new Mesh(redonda.geometria(), TENUE);
    this.sombraNino.renderOrder = 2;
    const aro = new Molde();
    aro.oval(0, 0, 0, 0.86, 0.86, "#f2c14e", { suelo: true, alfa: 40, borde: 90, lados: 24 });
    aro.oval(0, 0.002, 0, 1, 1, "#f2c14e", { suelo: true, alfa: 0, borde: 225, lados: 24 });
    const geoAro = aro.geometria();
    for (let i = 0; i < 5; i++) this.halos.push(new Mesh(geoAro, TENUE));
    const cubo = new Molde();
    cubo.caja(0, -0.5, 0, 1, 1, 1, "#ffffff");
    this.nieve = new InstancedMesh(cubo.geometria(), MATERIAL, PARTICULAS);
    this.nieve.setColorAt(0, new Color());
    this.nieve.frustumCulled = false;
    this.destello = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: "#ffffff" }));
    this.escena.add(this.suelo, this.sombras, this.figura.grupo, this.sombraNino, this.nieve, this.destello, ...this.halos);
    this.acomodar();
    this.medir();
    alPedirMundo(() => this.dibujar());
  }

  // Puts the people and things of now on the place. Called again when the map changes who is there.
  acomodar() {
    for (const b of this.bultos) if (b.cuerpo) this.escena.remove(b.cuerpo);
    for (const g of this.grupos) this.escena.remove(g), g.dispose();
    this.grupos = [];
    this.bultos = [];
    const iguales = new Map<string, Bulto[]>();
    const antes = this.gente; // whoever is still in their place goes on with what they were doing
    this.gente = new Map();
    for (const punto of this.mapa.puntos) {
      if (!visible(punto, this.hora)) continue;
      const b: Bulto = { punto, caja: new Box3(), geometria: null, figura: null, hace: null, talla: 1, fase: (punto.x * 0.37 + punto.y * 0.73) % 11, x: punto.x / TILE, z: this.fondoDe(punto), cuerpo: null, grupo: null, indice: 0, giro: 0, gusto: 0, movido: false };
      this.bultos.push(b);
      const traje = punto.tipo === "npc" ? trajeDeVecino(nombreDe(punto.arte), punto.piel) : null;
      if (traje) {
        const quien = `${punto.arte}~${punto.piel ?? ""}~${punto.x},${punto.y}`;
        const f = antes.get(quien) ?? new Figura(traje);
        antes.delete(quien);
        this.gente.set(quien, f);
        b.figura = f;
        b.hace = traje.hace;
        b.talla = traje.alto ?? 1;
        b.caja.copy(f.caja);
        b.caja.min.multiplyScalar(b.talla);
        b.caja.max.multiplyScalar(b.talla);
        this.escena.add((b.cuerpo = f.grupo));
        continue;
      }
      const arte = this.mapa.lugar === "tiendita" && punto.nombre === "mostrador" ? "caja_registradora" : punto.arte;
      const llave = `${arte}~${punto.tinte ?? ""}`;
      let geometria = this.geometrias.get(llave);
      if (!geometria) {
        const m = new Molde(punto.tipo === "objeto", punto.tinte ?? null);
        hacerCosa(m, arte);
        this.geometrias.set(llave, (geometria = m.geometria()));
      }
      b.geometria = geometria;
      b.caja.copy(geometria.boundingBox!);
      if (punto.tipo === "objeto") iguales.set(llave, [...(iguales.get(llave) ?? []), b]);
      else this.escena.add((b.cuerpo = new Mesh(geometria, MATERIAL)));
    }
    for (const f of antes.values()) f.soltar();
    for (const lista of iguales.values()) {
      const g = new InstancedMesh(lista[0].geometria!, MATERIAL, lista.length);
      lista.forEach((b, i) => {
        b.grupo = g;
        b.indice = i;
        g.setMatrixAt(i, new Matrix4().makeTranslation(b.x, 0, b.z));
      });
      this.grupos.push(g);
      this.escena.add(g);
    }
    this.sombras.geometry.dispose();
    this.sombras.geometry = sombras(
      this.mapa,
      this.bultos
        .filter((b) => !EN_PARED.has(b.punto.nombre))
        .map(({ x, z, caja: { min, max } }) => ({ x: x + (min.x + max.x) / 2, z: z + (min.z + max.z) / 2, rx: Math.min(2.2, (max.x - min.x) * 0.6), rz: Math.min(1.8, (max.z - min.z) * 0.62) })),
      this.lugar.altura,
    );
  }

  // A thing on the wall goes up against it; people stand in the middle of their tile.
  private fondoDe(p: Punto) {
    if (p.tipo === "npc") return p.y / TILE - 0.35;
    if (!EN_PARED.has(p.nombre)) return p.y / TILE;
    const tx = Math.floor(p.x / TILE);
    let ty = Math.floor((p.y - 1) / TILE);
    while (ty > 0 && !this.lugar.altura[ty * this.mapa.columnas + tx]) ty--;
    return ty + 1.1;
  }

  medir() {
    this.ancho = innerWidth;
    this.alto = innerHeight;
    this.p.setPixelRatio(Math.min(devicePixelRatio || 1, MAX_PIXELES) * this.escala);
    this.p.setSize(this.ancho, this.alto, false);
    this.pw = this.canvas.width;
    this.camara.aspect = this.ancho / this.alto;
    // The short side always sees the same, so a phone held up does not get a slit.
    const t = Math.tan((FOV / 2) * (Math.PI / 180));
    this.camara.fov = this.camara.aspect >= 1 ? FOV : (Math.atan(Math.min(1.1, t / this.camara.aspect)) * 360) / Math.PI;
    this.camara.updateProjectionMatrix();
  }

  // When the computer cannot keep up, the world is drawn with fewer pixels, never slower. If fewer pixels do not help,
  // the graphics were not the reason and the picture goes back to sharp.
  calibrar(ms: number) {
    const m = this.medida;
    if (m.fija || ms > 200) return;
    m.cuadros++;
    m.ms += ms;
    if (m.cuadros < 50) return;
    const media = m.ms / m.cuadros;
    m.cuadros = m.ms = 0;
    if (m.antes && media > m.antes * 0.93) {
      this.escala = Math.min(1, this.escala / 0.8);
      m.fija = true;
      this.medir();
    } else if (media > 21 && this.escala > 0.55) {
      m.antes = media;
      this.escala *= 0.8;
      this.medir();
    } else m.antes = 0;
  }

  pintar(t: Toma, dt: number) {
    const x = t.x / TILE;
    const z = (t.y - 6) / TILE;
    const g = this.figura.grupo;
    g.position.set(x, t.salto, z);
    g.rotation.y = t.angulo;
    g.scale.set(t.escala[0], t.escala[1], t.escala[0]);
    this.figura.posar(t.pose);
    this.sombraNino.position.set(x, 0.03, z);
    this.sombraNino.scale.setScalar(Math.max(0.45, 1 - t.salto * 0.5));

    for (const b of this.bultos) {
      const s = t.sacudida(b.punto);
      if (b.cuerpo) {
        const quiere = t.mira(b.punto) ? Math.atan2(x - b.x, z - b.z) : 0;
        b.giro += (quiere - b.giro) * (1 - Math.exp(-dt * 8));
        let [sube, menea, aire] = [0, 0, 0];
        const gesto = t.gesto(b.punto);
        if (b.figura) b.figura.posar({ reloj: t.pose.reloj + b.fase, gesto: gesto ?? this.loSuyo(b, t), calma: t.pose.calma });
        else if (!t.pose.calma) {
          // Animals breathe, and hop when they are petted; the dog, also when the child is near.
          const contento = gesto || (b.punto.nombre === "perro" && Math.hypot(x - b.x, z - b.z) < 2.4) ? 1 : 0;
          b.gusto += (contento - b.gusto) * (1 - Math.exp(-dt * 6));
          const r = t.pose.reloj + b.fase;
          sube = 0.12 * b.gusto * Math.abs(Math.sin(r * 8));
          menea = 0.16 * b.gusto * Math.sin(r * 16);
          aire = 0.02 * Math.sin(r * 2.4);
        }
        b.cuerpo.rotation.y = b.giro + menea;
        b.cuerpo.position.set(b.x + (s?.x ?? 0), sube, b.z);
        b.cuerpo.scale.set(s?.ancho ?? 1, (s?.alto ?? 1) + aire, s?.ancho ?? 1).multiplyScalar(b.talla);
      } else if (s || b.movido) {
        b.movido = !!s;
        b.grupo!.setMatrixAt(b.indice, MATRIZ.compose(LUGAR.set(b.x + (s?.x ?? 0), 0, b.z), RECTO, TAMANO.set(s?.ancho ?? 1, s?.alto ?? 1, 1)));
        b.grupo!.instanceMatrix.needsUpdate = true;
      }
    }

    const golpeado = t.destello && this.bultos.find((b) => b.punto === t.destello);
    if (this.blanca !== (golpeado?.figura ?? null)) {
      this.blanca?.vestir(MATERIAL);
      this.blanca = golpeado?.figura ?? null;
      this.blanca?.vestir(this.destello.material as MeshBasicMaterial);
    }
    this.destello.visible = !!golpeado?.geometria;
    if (golpeado?.geometria) {
      this.destello.geometry = golpeado.geometria;
      this.destello.position.set(golpeado.x, -0.01, golpeado.z);
      this.destello.rotation.y = golpeado.giro;
      this.destello.scale.setScalar(1.03);
    }

    this.halos.forEach((h, i) => {
      const a = t.halos[i];
      h.visible = !!a && a.fuerza > 0.02;
      if (!h.visible) return;
      h.position.set(a.x / TILE, 0.034 + i * 0.002, a.y / TILE);
      h.scale.setScalar(a.r * (0.6 + 0.4 * a.fuerza));
    });

    const n = Math.min(PARTICULAS, t.particulas.length);
    for (let i = 0; i < n; i++) {
      const q = t.particulas[i];
      this.nieve.setMatrixAt(i, MATRIZ.compose(LUGAR.set(q.x / TILE, q.alto, q.y / TILE), q.plana ? RECTO : INCLINADO, TAMANO.set(q.r, q.plana ? 0.03 : q.r, q.r)));
      this.nieve.setColorAt(i, COLOR.set(q.color));
    }
    this.nieve.count = n;
    this.nieve.visible = n > 0;
    this.nieve.instanceMatrix.needsUpdate = true;
    this.nieve.instanceColor!.needsUpdate = true;

    this.mover(x, z, t.camara, dt);
    this.dibujar();
  }

  // What someone of the town does on their own: their thing for a while, a rest, and again.
  private loSuyo(b: Bulto, t: Toma): Pose["gesto"] {
    if (!b.hace || t.pose.calma) return null;
    const { dura } = GESTOS[b.hace];
    const va = (t.pose.reloj + b.fase) % (dura + DESCANSO + (b.fase % 3));
    return va < dura ? { cual: b.hace, t: va } : null;
  }

  private mover(x: number, z: number, c: Toma["camara"], dt: number) {
    const meta = LUGAR.set(x, 0.95, z);
    if (!this.iniciada) this.foco.copy(meta);
    else this.foco.lerp(meta, 1 - Math.exp(-dt * 10));
    const [dx, dy, dz] = [Math.sin(c.giro) * Math.cos(c.alto), Math.sin(c.alto), Math.cos(c.giro) * Math.cos(c.alto)];
    // Walks from the child to the camera; a wall in between brings the camera to this side of it.
    let hasta = c.distancia;
    for (let d = 1; d < c.distancia; d += 0.25) {
      const [px, py, pz] = [this.foco.x + dx * d, this.foco.y + dy * d, this.foco.z + dz * d];
      if (py > 5) break;
      const [tx, tz] = [Math.floor(px), Math.floor(pz)];
      if (tx < 0 || tz < 0 || tx >= this.mapa.columnas || tz >= this.mapa.filas) continue;
      if (this.lugar.altura[tz * this.mapa.columnas + tx] > py) {
        hasta = Math.max(1.6, d - 0.5);
        break;
      }
    }
    this.lejos = !this.iniciada || hasta < this.lejos ? hasta : this.lejos + (hasta - this.lejos) * (1 - Math.exp(-dt * 6));
    this.iniciada = true;
    this.camara.position.set(this.foco.x + dx * this.lejos, this.foco.y + dy * this.lejos, this.foco.z + dz * this.lejos);
    this.camara.lookAt(this.foco);
    this.camara.updateMatrixWorld();
  }

  private dibujar() {
    if (!this.iniciada) return;
    if (this.canvas.width !== this.pw) this.medir(); // a picture needed a bigger canvas
    MATERIAL.color.copy(this.luz);
    this.p.setViewport(0, 0, this.ancho, this.alto);
    this.p.setClearColor(COLOR.set(this.lugar.cielo).multiply(this.luz), 1);
    this.p.render(this.escena, this.camara);
  }

  // Map point (and how high over the floor, in tiles) → CSS pixels on the screen. Null behind the camera.
  proyectar(x: number, y: number, alto = 0): { x: number; y: number } | null {
    const v = LUGAR.set(x / TILE, alto, y / TILE).applyMatrix4(this.camara.matrixWorldInverse);
    if (v.z > -0.1) return null;
    v.applyMatrix4(this.camara.projectionMatrix);
    return { x: (v.x * 0.5 + 0.5) * this.ancho, y: (0.5 - v.y * 0.5) * this.alto };
  }

  private rayo(cx: number, cy: number) {
    const r = this.canvas.getBoundingClientRect();
    const d = new Vector3(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2, 0.5).unproject(this.camara).sub(this.camara.position).normalize();
    return { o: this.camara.position, d };
  }

  // Screen point (CSS pixels) → the floor there, in map pixels. Toward the sky it is the far end of the floor.
  aMundo(cx: number, cy: number): { x: number; y: number } {
    const { o, d } = this.rayo(cx, cy);
    const t = d.y < -0.02 ? -o.y / d.y : 60;
    return { x: (o.x + d.x * t) * TILE, y: (o.z + d.z * t) * TILE };
  }

  // Who or what is under a screen point: the nearest one, with room around it for a finger.
  puntoEn(cx: number, cy: number): Punto | null {
    const { o, d } = this.rayo(cx, cy);
    let mejor: Punto | null = null;
    let cerca = Infinity;
    for (const b of this.bultos) {
      const { min, max } = b.caja;
      let [entra, sale] = [0, Infinity];
      for (const [e, a, c] of [["x", b.x + min.x - 0.18, b.x + max.x + 0.18], ["y", 0, max.y + 0.15], ["z", b.z + min.z - 0.1, b.z + max.z + 0.18]] as const) {
        const [t0, t1] = [(a - o[e]) / d[e], (c - o[e]) / d[e]];
        entra = Math.max(entra, Math.min(t0, t1));
        sale = Math.min(sale, Math.max(t0, t1));
      }
      if (entra <= sale && entra < cerca) (cerca = entra), (mejor = b.punto);
    }
    return mejor;
  }

  // How tall whoever stands at this map point is, for what is said over their head.
  altoEn(x: number, y: number) {
    return this.bultos.find((b) => b.punto.x === x && b.punto.y === y)?.caja.max.y ?? ALTO;
  }

  // Moves an element of the page to a screen point, only when it changed.
  poner(el: HTMLElement, p: { x: number; y: number } | null) {
    const t = p ? `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)` : "translate(-999px, -999px)";
    if (this.textos.get(el) === t) return;
    this.textos.set(el, t);
    el.style.transform = t;
  }

  soltar() {
    alPedirMundo(null);
    this.figura.soltar();
    for (const f of this.gente.values()) f.soltar();
    for (const g of this.grupos) g.dispose();
    for (const g of this.geometrias.values()) g.dispose();
    for (const m of [this.suelo, this.sombras, this.sombraNino, this.halos[0], this.nieve]) m.geometry.dispose();
    this.nieve.dispose();
    (this.destello.material as MeshBasicMaterial).dispose();
  }
}

const MATRIZ = new Matrix4();
const LUGAR = new Vector3();
const TAMANO = new Vector3();
const COLOR = new Color();
const RECTO = new Quaternion();
const INCLINADO = new Quaternion().setFromAxisAngle(new Vector3(1, 1, 0).normalize(), 0.7);

