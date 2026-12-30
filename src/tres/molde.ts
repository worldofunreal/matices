// Shapes made by code: every 3D thing in the game is built here from boxes, balls and turned profiles, in one
// geometry with its color and its light already painted on each corner. The graphics chip only places triangles:
// no textures, no lights and no shadows to compute, so it runs on a low-end Chromebook.
// 1 unit is one map tile (32 game pixels); y is up and +z looks at the camera.
import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";

type RGB = [number, number, number];
const leidos = new Map<string, RGB>();
export function rgb(hex: string): RGB {
  let c = leidos.get(hex);
  if (!c) leidos.set(hex, (c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB));
  return c;
}
const aHex = (c: number[]) => "#" + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
export const mezclar = (a: string, b: string, t: number) => aHex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
export const aclarar = (h: string, t: number) => mezclar(h, "#ffffff", t);
export const oscurecer = (h: string, t: number) => mezclar(h, "#000000", t);

// How much light a side gets. People and furniture turn, so theirs is the same from the left and the right;
// what never moves (`sol`) also gets the sun from the front left.
const luz = (x: number, y: number, z: number, sol: boolean) =>
  sol ? 0.7 + 0.32 * Math.max(0, -0.42 * x + 0.8 * y + 0.43 * z) + (y > 0 ? 0.04 * y : 0) : 0.83 + 0.17 * y + 0.07 * Math.abs(z) * (1 - Math.abs(y));

export interface Caja {
  bisel?: number; // rounded edges, as a share of the shortest side (0 is a sharp box)
  tapa?: string; // another color for the top face
  punta?: [number, number]; // how much of the width and depth is left at the top (a skirt, a roof)
}

export class Molde {
  private pos: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  private m = new Matrix4();
  private v = new Vector3();
  private n = new Vector3();
  private sol: boolean;
  private tinte: string | null;

  // `tinte`: the color the child gave this furniture. It takes the hue and each part keeps its own lightness.
  constructor(sol = false, tinte: string | null = null) {
    this.sol = sol;
    this.tinte = tinte;
  }

  get vacio() {
    return !this.idx.length;
  }

  // Everything `hacer` builds sits at this place, turned `giro` around y and leaned `lado` around x, then `rueda` around z.
  en(x: number, y: number, z: number, hacer: () => void, giro = 0, lado = 0, rueda = 0, escala = 1) {
    const antes = this.m.clone();
    this.m.multiply(new Matrix4().makeTranslation(x, y, z));
    if (giro) this.m.multiply(new Matrix4().makeRotationY(giro));
    if (lado) this.m.multiply(new Matrix4().makeRotationX(lado));
    if (rueda) this.m.multiply(new Matrix4().makeRotationZ(rueda));
    if (escala !== 1) this.m.multiply(new Matrix4().makeScale(escala, escala, escala));
    hacer();
    this.m.copy(antes);
  }

  private punto(x: number, y: number, z: number, nx: number, ny: number, nz: number, color: string, alfa = 255, plano = false) {
    this.v.set(x, y, z).applyMatrix4(this.m);
    this.n.set(nx, ny, nz).transformDirection(this.m);
    this.pos.push(this.v.x, this.v.y, this.v.z);
    let c: number[] = rgb(color);
    if (this.tinte) {
      const t = rgb(this.tinte);
      const claro = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / (t[0] * 0.3 + t[1] * 0.59 + t[2] * 0.11);
      c = t.map((v) => v * claro);
    }
    const l = plano ? 1 : luz(this.n.x, this.n.y, this.n.z, this.sol);
    this.col.push(Math.min(255, c[0] * l), Math.min(255, c[1] * l), Math.min(255, c[2] * l), alfa);
    return this.pos.length / 3 - 1;
  }

  // A box standing on (x, y, z): x and z are its center, y is its bottom.
  caja(x: number, y: number, z: number, w: number, h: number, d: number, color: string, { bisel = 0, tapa, punta = [1, 1] }: Caja = {}) {
    const b = Math.min(w, h, d) * bisel;
    const [mw, mh, md] = [w / 2, h / 2, d / 2];
    const cy = y + mh;
    // One corner per face it touches, so each face keeps its flat light and the edges between them blend.
    const esquina = (sx: number, sy: number, sz: number, eje: number) => {
      const p = [sx * (mw - (eje === 0 ? 0 : b)), sy * (mh - (eje === 1 ? 0 : b)), sz * (md - (eje === 2 ? 0 : b))];
      const k = (p[1] + mh) / h;
      const px = p[0] * (1 + (punta[0] - 1) * k);
      const pz = p[2] * (1 + (punta[1] - 1) * k);
      return this.punto(x + px, cy + p[1], z + pz, eje === 0 ? sx : 0, eje === 1 ? sy : 0, eje === 2 ? sz : 0, eje === 1 && sy > 0 && tapa ? tapa : color);
    };
    const v: Record<string, number> = {};
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (const e of [0, 1, 2]) v[`${sx}${sy}${sz}${e}`] = esquina(sx, sy, sz, e);
    const q = (a: string, c: string, e: string, f: string) => this.idx.push(v[a], v[c], v[e], v[a], v[e], v[f]);
    q("1-110", "1-1-10", "11-10", "1110");
    q("-1-1-10", "-1-110", "-1110", "-11-10");
    q("-1111", "1111", "11-11", "-11-11");
    q("-1-1-11", "1-1-11", "1-111", "-1-111");
    q("-1-112", "1-112", "1112", "-1112");
    q("1-1-12", "-1-1-12", "-11-12", "11-12");
    if (!b) return;
    // The strips over the 12 edges, and the 8 corners. Each is turned to face out.
    const cara = (...ks: string[]) => {
      const g = ks.map((k) => k.match(/-?1/g)!.map(Number));
      const [a, c, e] = ks.map((k) => v[k]);
      const P = (i: number) => new Vector3().fromArray(this.pos, i * 3);
      const fuera = new Vector3(g[0][0] + g[2][0], g[0][1] + g[2][1], g[0][2] + g[2][2]).transformDirection(this.m);
      const normal = P(c).sub(P(a)).cross(P(e).sub(P(a)));
      const r = normal.dot(fuera) < 0;
      for (let i = 1; i < ks.length - 1; i++) {
        const [i1, i2] = r ? [i + 1, i] : [i, i + 1];
        this.idx.push(v[ks[0]], v[ks[i1]], v[ks[i2]]);
      }
    };
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        cara(`${s}${t}-10`, `${s}${t}10`, `${s}${t}11`, `${s}${t}-11`);
        cara(`-1${s}${t}1`, `1${s}${t}1`, `1${s}${t}2`, `-1${s}${t}2`);
        cara(`${s}-1${t}0`, `${s}1${t}0`, `${s}1${t}2`, `${s}-1${t}2`);
        for (const u of [-1, 1]) cara(`${s}${t}${u}0`, `${s}${t}${u}1`, `${s}${t}${u}2`);
      }
  }

  // A turned shape (trunk, lamp post, pot, dome): `perfil` goes from the bottom up as [radius, height].
  torno(x: number, y: number, z: number, perfil: [number, number][], color: string, lados = 8, aplasta = 1) {
    for (let s = 0; s < perfil.length - 1; s++) {
      const [r0, y0] = perfil[s];
      const [r1, y1] = perfil[s + 1];
      const largo = Math.hypot(y1 - y0, r1 - r0) || 1;
      const ny = (r0 - r1) / largo;
      const nr = (y1 - y0) / largo;
      const base = this.pos.length / 3;
      for (let i = 0; i <= lados; i++) {
        const a = (i / lados) * Math.PI * 2;
        const [c, d] = [Math.sin(a), Math.cos(a)];
        this.punto(x + c * r0, y + y0, z + d * r0 * aplasta, c * nr, ny, d * nr, color);
        this.punto(x + c * r1, y + y1, z + d * r1 * aplasta, c * nr, ny, d * nr, color);
      }
      for (let i = 0; i < lados; i++) {
        const k = base + i * 2;
        if (r0) this.idx.push(k, k + 2, k + 1);
        if (r1) this.idx.push(k + 2, k + 3, k + 1);
      }
    }
  }

  // A low ball centered on (x, y, z).
  bola(x: number, y: number, z: number, rx: number, ry: number, rz: number, color: string, lados = 8, anillos = 5) {
    const base = this.pos.length / 3;
    for (let j = 0; j <= anillos; j++) {
      const f = (j / anillos) * Math.PI;
      for (let i = 0; i <= lados; i++) {
        const a = (i / lados) * Math.PI * 2;
        const [nx, ny, nz] = [Math.sin(a) * Math.sin(f), -Math.cos(f), Math.cos(a) * Math.sin(f)];
        this.punto(x + nx * rx, y + ny * ry, z + nz * rz, nx, ny, nz, color);
      }
    }
    const f = lados + 1;
    for (let j = 0; j < anillos; j++)
      for (let i = 0; i < lados; i++) {
        const k = base + j * f + i;
        if (j) this.idx.push(k, k + 1, k + f);
        if (j < anillos - 1) this.idx.push(k + 1, k + f + 1, k + f);
      }
  }

  // A flat oval that faces the front (an eye, a clock) or lies on the floor (a shadow, a puddle), always at its full color.
  oval(x: number, y: number, z: number, rx: number, ry: number, color: string, { suelo = false, lados = 12, alfa = 255, borde = alfa }: { suelo?: boolean; lados?: number; alfa?: number; borde?: number } = {}) {
    const c = this.punto(x, y, z, 0, 0, 1, color, alfa, true);
    for (let i = 0; i <= lados; i++) {
      const a = (i / lados) * Math.PI * 2;
      const [s, t] = [Math.cos(a) * rx, Math.sin(a) * ry];
      this.punto(x + s, suelo ? y : y + t, suelo ? z - t : z, 0, 0, 1, color, borde, true);
      if (i) this.idx.push(c, c + i, c + i + 1);
    }
  }

  // A flat rectangle on the floor.
  losa(x0: number, z0: number, x1: number, z1: number, color: string, y = 0, alfa = 255) {
    const a = [this.punto(x0, y, z1, 0, 1, 0, color, alfa, true), this.punto(x1, y, z1, 0, 1, 0, color, alfa, true), this.punto(x1, y, z0, 0, 1, 0, color, alfa, true), this.punto(x0, y, z0, 0, 1, 0, color, alfa, true)];
    this.idx.push(a[0], a[1], a[2], a[0], a[2], a[3]);
  }

  geometria(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute("color", new BufferAttribute(new Uint8Array(this.col), 4, true));
    g.setIndex(new BufferAttribute(this.pos.length / 3 > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
