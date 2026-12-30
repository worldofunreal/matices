// A person made of blocks. `Traje` says how they look; the child's comes from their Apariencia (traje.ts) and
// everyone else's from gente.ts. Six parts that turn on their joints, so walking needs no animation files.
import type { BufferGeometry } from "three";
import { CADERA, PARTES, type Parte } from "./gestos.ts";
import { Molde, aclarar, mezclar, oscurecer } from "./molde.ts";

export interface Traje {
  piel: string;
  pelo: string;
  corte: string; // "01".."10" are the child's (manifiesto.yaml); others: "chongo", "canas" (bald on top), "gorro"
  arriba: { tipo: "sueter" | "playera" | "camisa" | "saco" | "delantal" | "sudadera" | "deporte"; color: string; dentro?: string };
  abajo: { tipo: "pantalon" | "falda" | "larga" | "short"; color: string };
  tenis: string;
  alto?: number; // 1 is the child
  pestanas?: boolean;
  lentes?: string;
  aretes?: string;
  gorra?: string;
  mochila?: string;
  bigote?: string;
  barba?: string;
  mano?: "libro" | "bolsa" | "lupa" | "libreta" | "escoba";
}

// Where each part hangs from: it is built around its joint.
const HOMBRO = CADERA + 0.42;
const CUELLO = CADERA + 0.46;
export const EJES: Record<Parte, [number, number, number]> = {
  cabeza: [0, CUELLO, 0],
  torso: [0, CADERA, 0],
  brazoIzq: [-0.3, HOMBRO, 0],
  brazoDer: [0.3, HOMBRO, 0],
  piernaIzq: [-0.115, CADERA, 0],
  piernaDer: [0.115, CADERA, 0],
};

// Head: 0.52 wide, 0.46 tall, 0.46 deep, standing on the neck.
const [AW, AH, AD] = [0.52, 0.46, 0.46];

function cara(m: Molde, t: Traje) {
  const z = AD / 2 + 0.004;
  const ceja = t.corte === "canas" || t.corte === "chongo" ? oscurecer(t.pelo, 0.15) : oscurecer(t.pelo, 0.25);
  for (const s of [-1, 1]) {
    m.oval(s * 0.115, 0.2, z, 0.047, 0.062, "#ffffff");
    m.oval(s * 0.111, 0.196, z + 0.003, 0.034, 0.05, "#3a241c");
    m.oval(s * 0.111 + 0.012, 0.216, z + 0.006, 0.012, 0.015, "#ffffff", { lados: 8 });
    m.en(s * 0.115, 0.292, z - 0.004, () => m.caja(0, 0, 0, 0.1, 0.02, 0.014, ceja), 0, 0, -s * 0.1);
    if (t.pestanas) m.en(s * 0.165, 0.228, z - 0.004, () => m.caja(0, 0, 0, 0.04, 0.014, 0.012, "#2a1a14"), 0, 0, s * 0.5);
    m.oval(s * 0.178, 0.115, z - 0.001, 0.042, 0.026, mezclar(t.piel, "#e8685a", 0.3));
    m.caja(s * (AW / 2), 0.13, -0.01, 0.05, 0.11, 0.09, t.piel, { bisel: 0.3 });
  }
  m.caja(0, 0.125, z - 0.012, 0.052, 0.036, 0.035, mezclar(t.piel, "#c96a4a", 0.14), { bisel: 0.3 });
  // A small smile: three short strokes.
  const boca = mezclar(oscurecer(t.piel, 0.45), "#8a2f2a", 0.5);
  if (!t.barba) for (const s of [-1, 0, 1]) m.en(s * 0.036, 0.068 + Math.abs(s) * 0.009, z - 0.005, () => m.caja(0, 0, 0, 0.042, 0.017, 0.012, boca), 0, 0, s * 0.42);
  if (t.bigote) for (const s of [-1, 1]) m.en(s * 0.045, 0.092, z - 0.002, () => m.caja(0, 0, 0, 0.1, 0.032, 0.03, t.bigote!, { bisel: 0.3 }), 0, 0, -s * 0.22);
  if (t.barba) {
    m.caja(0, -0.012, 0.03, AW + 0.02, 0.1, AD - 0.02, t.barba, { bisel: 0.3 });
    m.caja(0, 0.085, z - 0.01, 0.16, 0.022, 0.02, t.barba);
    m.caja(0, 0.052, z + 0.016, 0.08, 0.016, 0.012, boca);
  }
  if (t.lentes) {
    for (const s of [-1, 1]) {
      const x = s * 0.115;
      for (const k of [-1, 1]) {
        m.caja(x, 0.2 + k * 0.074 - 0.009, z + 0.014, 0.158, 0.018, 0.018, t.lentes);
        m.caja(x + k * 0.07, 0.126, z + 0.014, 0.018, 0.148, 0.018, t.lentes);
      }
      m.caja(s * (AW / 2 + 0.008), 0.2, 0.12, 0.014, 0.02, 0.26, t.lentes);
    }
    m.caja(0, 0.2, z + 0.014, 0.07, 0.018, 0.018, t.lentes);
  }
  if (t.aretes) for (const s of [-1, 1]) m.bola(s * (AW / 2 + 0.03), 0.108, 0.02, 0.026, 0.026, 0.026, t.aretes, 6, 4);
}

function pelo(m: Molde, t: Traje) {
  const c = t.pelo;
  const b = oscurecer(c, 0.14);
  const gorra = !!t.gorra || t.corte === "gorro";
  const corte = t.corte;
  const casco = (baja: number, alto = 0.13) => {
    // Top, back and the two sides; `baja` is how far down the back and sides reach.
    if (!gorra) m.caja(0, AH - 0.06, -0.012, AW + 0.07, alto, AD + 0.07, c, { bisel: 0.32 });
    m.caja(0, baja, -AD / 2 - 0.004, AW + 0.05, AH - baja - 0.01, 0.1, b, { bisel: 0.25 });
    for (const s of [-1, 1]) m.caja(s * (AW / 2 + 0.008), Math.max(baja, 0.2), -0.1, 0.07, AH - Math.max(baja, 0.2) - 0.01, 0.28, b, { bisel: 0.25 });
  };
  // Hair over the forehead: locks side by side, longer the lower `hasta` is.
  const fleco = (hasta: number, n = 4, disparejo = 0.03) => {
    if (gorra) return;
    const w = (AW + 0.05) / n;
    for (let i = 0; i < n; i++) {
      const y = hasta + (i % 2 ? disparejo : 0);
      m.caja(-(AW + 0.05) / 2 + w * (i + 0.5), y, AD / 2 + 0.012, w + 0.006, AH - y + 0.02, 0.055, i % 2 ? c : aclarar(c, 0.05), { bisel: 0.25 });
    }
  };
  const lado = (x: number, y: number, largo: number, z = 0.1) => m.caja(x, y - largo, z, 0.09, largo, 0.13, c, { bisel: 0.3 });
  const partido = () => {
    if (gorra) return;
    for (const s of [-1, 1]) m.en(s * 0.15, 0.335, AD / 2 + 0.012, () => m.caja(0, 0, 0, 0.27, 0.13, 0.05, s > 0 ? c : aclarar(c, 0.05), { bisel: 0.25 }), 0, 0, -s * 0.2);
  };
  const S = AW / 2 + 0.02;
  if (corte === "01") {
    casco(-0.3);
    partido();
    for (const s of [-1, 1]) lado(s * S, 0.44, 0.62, 0.06);
  } else if (corte === "02") {
    casco(0.1);
    partido();
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) m.bola(s * (S + 0.03 + (i % 2) * 0.03), 0.36 - i * 0.14, 0.03 - (i % 2) * 0.05, 0.1, 0.1, 0.11, i % 2 ? c : b, 7, 4);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) m.bola(-0.2 + i * 0.135, 0.28 - j * 0.15, -0.27 - (i % 2) * 0.02, 0.1, 0.1, 0.09, (i + j) % 2 ? c : b, 7, 4);
  } else if (corte === "03") {
    casco(0.02);
    partido();
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) m.bola(s * (S + 0.012 - i * 0.012), 0.04 - i * 0.095, 0.1 + i * 0.022, 0.062 - i * 0.004, 0.062, 0.062 - i * 0.004, i % 2 ? b : c, 7, 4);
      m.caja(s * (S - 0.03), -0.32, 0.18, 0.075, 0.035, 0.075, "#e0605a", { bisel: 0.3 });
      m.bola(s * (S - 0.03), -0.355, 0.18, 0.045, 0.06, 0.045, c, 6, 4);
    }
  } else if (corte === "04") {
    casco(0.06);
    fleco(0.31);
    for (const s of [-1, 1]) {
      m.bola(s * (S + 0.05), 0.33, -0.05, 0.05, 0.05, 0.05, "#f2c14e", 6, 4);
      m.bola(s * (S + 0.14), 0.24, -0.05, 0.11, 0.17, 0.12, c, 8, 5);
    }
  } else if (corte === "05") {
    casco(0.12);
    fleco(0.32, 3);
    const y = gorra ? 0.2 : 0.4;
    m.bola(0, y, -AD / 2 - 0.09, 0.06, 0.06, 0.05, "#e0605a", 6, 4);
    m.en(0, y + 0.02, -AD / 2 - 0.15, () => m.caja(0, -0.52, 0, 0.19, 0.54, 0.14, c, { bisel: 0.35, punta: [1, 1] }), 0, 0.16);
  } else if (corte === "06") {
    casco(0.14);
    fleco(0.345, 5, 0.025);
  } else if (corte === "07") {
    casco(0.16);
    if (!gorra) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) m.bola(-0.21 + i * 0.14, 0.47 + ((i + j) % 2) * 0.025, 0.22 - j * 0.15, 0.1, 0.09, 0.1, (i + j) % 2 ? c : aclarar(c, 0.06), 7, 4);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) m.bola(s * S, 0.33 - i * 0.1, -0.03 - i * 0.05, 0.065, 0.08, 0.1, b, 7, 4);
  } else if (corte === "08") {
    const r = mezclar(c, t.piel, 0.3);
    if (!gorra) m.caja(0, 0.36, -0.012, AW + 0.018, AH - 0.348, AD + 0.012, r, { bisel: 0.3 });
    m.caja(0, 0.17, -0.08, AW + 0.016, 0.24, AD - 0.14, r, { bisel: 0.15 });
  } else if (corte === "09") {
    if (gorra) for (const s of [-1, 1]) m.bola(s * (S + 0.04), 0.2, -0.06, 0.14, 0.2, 0.22, c, 9, 6);
    else m.bola(0, 0.5, -0.1, 0.42, 0.34, 0.37, c, 12, 8);
    m.bola(0, 0.2, -0.2, 0.36, 0.26, 0.2, b, 10, 6);
  } else if (corte === "10") {
    casco(-0.06);
    fleco(0.268, 6, 0.012);
    for (const s of [-1, 1]) lado(s * S, 0.44, 0.46, 0.08);
  } else if (corte === "chongo") {
    casco(0.06);
    partido();
    m.bola(0, 0.5, -0.16, 0.15, 0.12, 0.14, b, 8, 5);
  } else if (corte === "canas") {
    m.caja(0, 0.16, -0.09, AW + 0.05, 0.16, AD - 0.08, c, { bisel: 0.3 });
  } else if (corte === "gorro") {
    casco(0.14);
    m.caja(0, 0.33, 0, AW + 0.07, 0.17, AD + 0.09, "#7d8288", { bisel: 0.35 });
    m.caja(0, 0.33, 0.3, 0.42, 0.035, 0.14, "#6b7076", { bisel: 0.3 });
  }
  if (t.gorra) {
    m.caja(0, 0.34, -0.01, AW + 0.09, 0.2, AD + 0.09, t.gorra, { bisel: 0.38 });
    m.en(0, 0.335, 0.24, () => m.caja(0, 0, 0.12, 0.46, 0.05, 0.27, oscurecer(t.gorra!, 0.16), { bisel: 0.4 }), 0, 0.2);
    m.bola(0, 0.545, -0.01, 0.03, 0.02, 0.03, oscurecer(t.gorra, 0.12), 6, 3);
  }
}

function torso(m: Molde, t: Traje) {
  const { tipo, color, dentro = "#f4f1ec" } = t.arriba;
  const [w, h, d] = [0.46, 0.46, 0.28];
  const z = d / 2;
  m.caja(0, 0, 0, w, h, d, color, { bisel: 0.16 });
  m.caja(0, h - 0.03, 0, 0.17, 0.05, 0.17, t.piel);
  const cuello = (c: string) => {
    for (const s of [-1, 1]) m.en(s * 0.062, h - 0.058, z - 0.012, () => m.caja(0, 0, 0, 0.12, 0.05, 0.05, c, { bisel: 0.2 }), 0, 0, -s * 0.5);
  };
  if (tipo === "sueter") {
    m.en(0, h - 0.13, z + 0.001, () => m.oval(0, 0.04, 0.002, 0.052, 0.075, dentro));
    cuello(dentro);
    m.caja(0, 0, 0, w + 0.014, 0.055, d + 0.014, oscurecer(color, 0.2), { bisel: 0.2 });
  } else if (tipo === "playera") {
    m.caja(0, h - 0.045, 0, 0.25, 0.05, 0.25, oscurecer(color, 0.2), { bisel: 0.25 });
  } else if (tipo === "deporte") {
    m.caja(0, h - 0.045, 0, 0.25, 0.05, 0.25, dentro, { bisel: 0.25 });
    for (const s of [-1, 1]) m.caja(s * (w / 2), 0.02, 0, 0.012, h - 0.08, 0.09, dentro);
  } else if (tipo === "camisa") {
    cuello(aclarar(color, 0.2));
    m.caja(0, 0.02, z, 0.035, h - 0.1, 0.012, oscurecer(color, 0.12));
    for (let i = 0; i < 3; i++) m.oval(0, 0.1 + i * 0.1, z + 0.009, 0.011, 0.011, aclarar(color, 0.6), { lados: 6 });
  } else if (tipo === "saco") {
    m.caja(0, 0.01, z - 0.005, 0.17, h - 0.03, 0.02, dentro);
    for (const s of [-1, 1]) m.en(s * 0.085, 0.13, z + 0.004, () => m.caja(0, 0, 0, 0.05, 0.3, 0.014, oscurecer(color, 0.16)), 0, 0, s * 0.12);
  } else if (tipo === "delantal") {
    m.caja(0, -0.16, z + 0.006, 0.36, 0.48, 0.026, dentro, { bisel: 0.2 });
    m.caja(0, 0.02, z + 0.022, 0.18, 0.1, 0.014, oscurecer(dentro, 0.2));
    for (const s of [-1, 1]) m.caja(s * 0.13, 0.3, z - 0.002, 0.04, 0.165, 0.02, dentro);
    cuello(color);
  } else if (tipo === "sudadera") {
    m.caja(0, h - 0.07, -0.05, 0.36, 0.1, 0.26, oscurecer(color, 0.14), { bisel: 0.35 });
    m.caja(0, 0.06, z, 0.26, 0.12, 0.02, oscurecer(color, 0.14), { bisel: 0.2 });
    for (const s of [-1, 1]) m.caja(s * 0.045, 0.27, z, 0.014, 0.12, 0.014, "#f4f1ec");
  }
  const { tipo: abajo, color: ca } = t.abajo;
  if (abajo === "falda") m.caja(0, -0.2, 0, 0.56, 0.25, 0.42, ca, { punta: [0.82, 0.7], bisel: 0.06 });
  else if (abajo === "larga") m.caja(0, -0.38, 0, 0.58, 0.43, 0.44, ca, { punta: [0.78, 0.66], bisel: 0.06 });
  else m.caja(0, -0.03, 0, w - 0.005, 0.07, d - 0.008, ca, { bisel: 0.1 });
  if (t.mochila) {
    m.caja(0, 0.02, -z - 0.1, 0.38, 0.43, 0.2, t.mochila, { bisel: 0.28 });
    m.caja(0, 0.05, -z - 0.21, 0.27, 0.18, 0.06, oscurecer(t.mochila, 0.14), { bisel: 0.3 });
    m.caja(0, 0.44, -z - 0.07, 0.1, 0.05, 0.03, oscurecer(t.mochila, 0.25));
    for (const s of [-1, 1]) {
      m.caja(s * 0.155, 0.06, z - 0.004, 0.06, 0.4, 0.024, oscurecer(t.mochila, 0.2));
      m.caja(s * 0.155, 0.445, 0, 0.06, 0.026, d + 0.02, oscurecer(t.mochila, 0.2));
    }
  }
}

function brazo(m: Molde, t: Traje, s: number) {
  const { tipo, color } = t.arriba;
  const corta = tipo === "playera" || tipo === "deporte" || tipo === "delantal" || (tipo === "camisa" && !t.mano);
  const [w, d] = [0.145, 0.18];
  const y = 0.03; // the shoulder goes a little over the joint
  if (corta) {
    m.caja(0, y - 0.21, 0, w + 0.02, 0.21, d + 0.02, color, { bisel: 0.2 });
    m.caja(0, y - 0.45, 0, w - 0.01, 0.27, d - 0.02, t.piel, { bisel: 0.24 });
  } else {
    m.caja(0, y - 0.38, 0, w + 0.01, 0.38, d + 0.01, color, { bisel: 0.2 });
    m.caja(0, y - 0.385, 0, w + 0.018, 0.045, d + 0.018, oscurecer(color, 0.2), { bisel: 0.2 });
    m.caja(0, y - 0.47, 0, w - 0.01, 0.11, d - 0.02, t.piel, { bisel: 0.3 });
  }
  if (s < 0 && t.mano === "libro") m.en(0, -0.4, 0.14, () => (m.caja(0, 0, 0, 0.26, 0.32, 0.07, "#2d3f86", { bisel: 0.08 }), m.caja(0.02, 0.015, 0, 0.25, 0.29, 0.05, "#f4ecd8")));
  if (s < 0 && t.mano === "libreta") m.caja(0, -0.42, 0.115, 0.27, 0.36, 0.03, "#fbf8ef", { bisel: 0.2 });
  if (s < 0 && t.mano === "escoba") (m.caja(0, -0.7, 0.12, 0.035, 0.88, 0.035, "#b98a52"), m.caja(0, -0.88, 0.12, 0.3, 0.2, 0.1, "#e2b54c", { punta: [0.55, 0.6] }));
  if (s < 0 && t.mano === "bolsa") (m.caja(0, -0.68, 0.02, 0.1, 0.2, 0.26, "#3f6fb3", { bisel: 0.2 }), m.caja(0, -0.49, 0.02, 0.03, 0.09, 0.14, "#2b4f85"));
  if (s < 0 && t.mano === "lupa") m.en(0, -0.42, 0.1, () => (m.caja(0, 0, 0, 0.035, 0.18, 0.035, "#4b3a34"), m.torno(0, 0.26, 0, [[0.1, -0.02], [0.1, 0.02]], "#8f979c"), m.oval(0, 0.26, 0.02, 0.085, 0.085, "#cfe8f2")), 0, Math.PI / 2.6);
}

function pierna(m: Molde, t: Traje) {
  const { tipo, color } = t.abajo;
  const [w, d] = [0.215, 0.235];
  const y = -CADERA;
  if (tipo === "pantalon") m.caja(0, y + 0.07, 0, w, CADERA - 0.05, d, color, { bisel: 0.12 });
  else {
    m.caja(0, y + 0.06, 0, w - 0.035, CADERA - 0.06, d - 0.045, t.piel, { bisel: 0.16 });
    if (tipo === "short") m.caja(0, y + 0.24, 0, w + 0.005, CADERA - 0.22, d + 0.01, color, { bisel: 0.12 });
    m.caja(0, y + 0.06, 0, w - 0.02, 0.12, d - 0.03, "#f4f1ec", { bisel: 0.16 });
  }
  m.caja(0, y + 0.025, 0.025, w + 0.012, 0.095, d + 0.075, t.tenis, { bisel: 0.28 });
  m.caja(0, y, 0.025, w + 0.02, 0.035, d + 0.085, aclarar(t.tenis, 0.65), { bisel: 0.2 });
}

const HACER: Record<Parte, (m: Molde, t: Traje) => void> = {
  cabeza: (m, t) => {
    m.caja(0, 0, 0, AW, AH, AD, t.piel, { bisel: 0.2 });
    cara(m, t);
    pelo(m, t);
  },
  torso,
  brazoIzq: (m, t) => brazo(m, t, -1),
  brazoDer: (m, t) => brazo(m, t, 1),
  piernaIzq: pierna,
  piernaDer: pierna,
};

// Each part on its own; figura.ts puts them on their joints.
export function partesDe(t: Traje): Record<Parte, BufferGeometry> {
  return Object.fromEntries(
    PARTES.map((p) => {
      const m = new Molde();
      HACER[p](m, t);
      return [p, m.geometria()];
    }),
  ) as Record<Parte, BufferGeometry>;
}

export const ALTO = CUELLO + AH + 0.07;
