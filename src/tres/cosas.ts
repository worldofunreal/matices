// Furniture, street things and animals made by code, by the name of their piece (lugares/<lugar>/<cosa>). Each one
// stands on the floor with its back toward -z and its front edge at z = 0, centered on x, as the maps place them.
import { Molde, aclarar, mezclar, oscurecer } from "./molde.ts";

const MADERA = "#a9713f";
const MADERA_CLARA = "#d3a266";
const NOGAL = "#8a5a35";
const METAL = "#9aa3aa";
const BLANCO = "#f3f1ec";
const NEGRO = "#33343a";
const HOJA = "#4f9d4a";

const TAU = Math.PI * 2;
type Hacer = (m: Molde, n: number) => void; // n: the variant of the picture (1 is the first)

function patas(m: Molde, w: number, d: number, h: number, z: number, color: string, g = 0.07) {
  for (const x of [-1, 1]) for (const k of [-1, 1]) m.caja(x * (w / 2 - g / 2), 0, z + k * (d / 2 - g / 2), g, h, g, color);
}
function copa(m: Molde, x: number, y: number, z: number, r: number, color: string) {
  m.bola(x, y, z, r, r * 0.86, r, color, 9, 6);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    m.bola(x + Math.sin(a) * r * 0.62, y - r * 0.16 + (i % 2) * r * 0.34, z + Math.cos(a) * r * 0.62, r * 0.58, r * 0.52, r * 0.58, i % 2 ? aclarar(color, 0.1) : oscurecer(color, 0.08), 8, 5);
  }
}
function libros(m: Molde, w: number, y: number, z: number, semilla: number) {
  const COLORES = ["#c8433d", "#2f5fa4", "#e8c040", "#4c9a4a", "#7d4fb0", "#d98a3d", "#f0ead8", "#2f8c8c"];
  let x = -w / 2;
  for (let i = 0; x < w / 2 - 0.06; i++) {
    const k = (i * 7 + semilla * 5) % 11;
    const g = 0.045 + (k % 4) * 0.011;
    if (k !== 3) m.caja(x + g / 2, y, z, g, 0.2 + (k % 3) * 0.03, 0.2, COLORES[(i + semilla * 3) % 8]);
    x += g + 0.004;
  }
}
function silla(m: Molde, x: number, z: number, giro: number, color: string) {
  m.en(x, 0, z, () => {
    patas(m, 0.36, 0.34, 0.34, 0, oscurecer(color, 0.2), 0.05);
    m.caja(0, 0.33, 0, 0.38, 0.05, 0.36, color, { bisel: 0.3 });
    m.caja(0, 0.38, -0.16, 0.38, 0.36, 0.05, color, { bisel: 0.3 });
  }, giro);
}
function planta(m: Molde, n: number) {
  const BARRO = ["#c0633c", "#8fb0cc", "#ece8e0", "#c64f2e"][n - 1];
  m.torno(0, 0, -0.3, [[0.15, 0], [0.22, 0.3], [0.25, 0.3], [0.25, 0.38], [0.2, 0.38], [0, 0.35]], BARRO, 10);
  if (n === 3) (m.torno(0, 0.35, -0.3, [[0.03, 0], [0.025, 0.4]], NOGAL, 6), copa(m, 0, 0.98, -0.3, 0.28, HOJA));
  else for (let i = 0; i < 9; i++) m.en(0, 0.38, -0.3, () => m.caja(0, 0, 0, 0.13, n === 4 ? 0.52 : 0.4, 0.03, i % 2 ? HOJA : aclarar(HOJA, 0.14), { punta: [0.2, 1] }), (i / 9) * TAU, i ? (n === 2 ? 1.5 : 0.65) : 0);
}
function refri(m: Molde, w: number, h: number, d: number, cuerpo: string, vidrio: boolean, letrero?: string) {
  m.caja(0, 0.05, -d / 2, w, h - 0.05, d, cuerpo, { bisel: 0.06 });
  if (!vidrio) {
    m.caja(0, h * 0.62, 0, w - 0.06, 0.02, 0.012, oscurecer(cuerpo, 0.25));
    for (const y of [h * 0.68, h * 0.42]) m.caja(w * 0.34, y, 0.02, 0.04, 0.2, 0.04, METAL);
    return;
  }
  m.caja(0, 0.2, 0.005, w - 0.14, h - (letrero ? 0.56 : 0.32), 0.012, "#bfe3ea");
  const BEBIDAS = ["#c8433d", "#e8843d", "#4c9a4a", "#3f78c8", "#e8c040"];
  const n = Math.floor((w - 0.2) / 0.13);
  for (let j = 0; j < 4; j++) {
    const y = 0.26 + j * ((h - 0.66) / 4);
    m.caja(0, y - 0.025, 0.014, w - 0.16, 0.02, 0.01, "#8fb7c0");
    for (let i = 0; i < n; i++) m.caja(-((n - 1) * 0.13) / 2 + i * 0.13, y, 0.018, 0.07, 0.19, 0.02, BEBIDAS[(j + Math.floor(i / 2)) % 5], { punta: [0.7, 1] });
  }
  if (letrero) m.caja(0, h - 0.3, 0.01, w - 0.1, 0.22, 0.03, letrero, { bisel: 0.2 });
}
function gato(m: Molde, color: string, { mancha = color, oreja = color, e = 1, dormido = false }: { mancha?: string; oreja?: string; e?: number; dormido?: boolean } = {}) {
  m.en(0, 0, -0.25, () => {
    if (dormido) {
      m.bola(0, 0.12, 0, 0.3, 0.14, 0.24, color, 10, 6);
      m.bola(0.2, 0.14, 0.12, 0.13, 0.11, 0.12, color, 8, 5);
      for (const s of [-1, 1]) m.caja(0.2 + s * 0.07, 0.22, 0.12, 0.06, 0.07, 0.03, oreja, { punta: [0.1, 1] });
      m.en(-0.1, 0.05, 0.2, () => m.caja(0, 0, 0, 0.32, 0.08, 0.08, mancha, { bisel: 0.4 }), 0.2);
      return;
    }
    m.caja(0, 0, -0.04, 0.28, 0.34, 0.3, color, { bisel: 0.35, punta: [0.7, 0.7] });
    m.caja(0.02, 0.18, -0.13, 0.2, 0.14, 0.12, mancha, { bisel: 0.4 });
    for (const s of [-1, 1]) m.caja(s * 0.07, 0, 0.12, 0.09, 0.1, 0.12, color, { bisel: 0.35 });
    m.caja(0, 0.3, 0.05, 0.32, 0.26, 0.26, color, { bisel: 0.3 });
    m.caja(-0.08, 0.45, 0.05, 0.15, 0.12, 0.265, mancha, { bisel: 0.3 });
    for (const s of [-1, 1]) {
      m.caja(s * 0.1, 0.54, 0.04, 0.1, 0.11, 0.05, oreja, { punta: [0.15, 1] });
      m.oval(s * 0.075, 0.43, 0.183, 0.03, 0.038, "#2a2422");
      m.oval(s * 0.075 + 0.008, 0.443, 0.186, 0.009, 0.011, "#ffffff", { lados: 6 });
    }
    m.oval(0, 0.375, 0.184, 0.02, 0.014, "#d9807a", { lados: 6 });
    m.en(0.13, 0.03, -0.14, () => m.caja(0, 0, 0, 0.07, 0.36, 0.07, mancha, { bisel: 0.4 }), 0, 0, -0.5);
  }, 0, 0, 0, e);
}

const COSAS: Record<string, Hacer> = {
  // ---- Street and park
  arbol: (m) => {
    m.torno(0, 0, -0.5, [[0.17, 0], [0.11, 0.5], [0.1, 1.5]], NOGAL, 7);
    m.torno(0, 0, -0.5, [[0.42, 0], [0.42, 0.1], [0.34, 0.1], [0, 0.08]], "#b9835a", 8);
    copa(m, 0, 1.95, -0.5, 0.82, "#5aa545");
  },
  arbol_grande: (m) => {
    m.torno(0, 0, -0.9, [[0.42, 0], [0.24, 0.5], [0.22, 2]], NOGAL, 8);
    copa(m, 0, 2.75, -0.9, 1.45, "#4b9a43");
  },
  banca: (m) => {
    for (const s of [-1, 1]) (m.caja(s * 0.75, 0, -0.32, 0.07, 0.42, 0.42, NEGRO), m.caja(s * 0.75, 0.4, -0.5, 0.07, 0.46, 0.06, NEGRO));
    for (let i = 0; i < 3; i++) m.caja(0, 0.42, -0.17 - i * 0.14, 1.8, 0.05, 0.11, "#c07a3c", { bisel: 0.2 });
    for (let i = 0; i < 3; i++) m.caja(0, 0.54 + i * 0.13, -0.47, 1.8, 0.1, 0.05, "#c07a3c", { bisel: 0.2 });
  },
  poste: (m) => {
    m.torno(0, 0, -0.4, [[0.15, 0], [0.12, 0.25], [0.05, 0.35], [0.045, 2.7], [0.1, 2.75]], NEGRO, 8);
    m.torno(0, 2.75, -0.4, [[0.1, 0], [0.17, 0.32]], "#ffe9a8", 6);
    m.torno(0, 3.07, -0.4, [[0.21, 0], [0.05, 0.17], [0, 0.24]], NEGRO, 6);
  },
  puesto: (m) => {
    m.caja(0, 0, -0.45, 1.8, 0.72, 0.8, MADERA, { tapa: MADERA_CLARA });
    for (let i = 0; i < 6; i++) m.caja(-0.75 + i * 0.3, 0.04, -0.04, 0.27, 0.62, 0.03, i % 2 ? MADERA : NOGAL);
    for (const x of [-1, 1]) for (const z of [-0.1, -0.82]) m.caja(x * 0.86, 0.7, z, 0.07, 1.05, 0.07, NOGAL);
    for (let i = 0; i < 8; i++) m.en(-0.875 + i * 0.25, 1.78, -0.42, () => (m.caja(0, 0, 0, 0.25, 0.05, 1.14, i % 2 ? BLANCO : "#d2413c"), m.caja(0, -0.13, 0.57, 0.25, 0.16, 0.03, i % 2 ? BLANCO : "#d2413c")), 0, 0.2);
    ["#e8843d", "#d2413c", "#6cbf4a", "#e8c040"].forEach((c, i) => {
      for (let k = 0; k < 5; k++) m.bola(-0.68 + i * 0.44 + (k % 3) * 0.13, 0.78 + (k > 2 ? 0.08 : 0), -0.3 - (k > 2 ? 0.1 : 0) - (k % 2) * 0.12, 0.075, 0.07, 0.075, c, 6, 4);
    });
  },
  bicicleta: (m) => bici(m, "#2f8c8c"),
  moto: (m) => {
    m.en(0, 0, -0.45, () => {
      for (const s of [-1, 1]) rueda(m, s * 0.5, 0.24, 0, 0.24, 0.12);
      m.caja(0.02, 0.2, 0, 0.62, 0.1, 0.24, METAL);
      m.caja(-0.32, 0.28, 0, 0.55, 0.3, 0.32, "#e8843d", { bisel: 0.35 });
      m.caja(-0.24, 0.58, 0, 0.62, 0.1, 0.26, NEGRO, { bisel: 0.4 });
      m.en(0.4, 0.22, 0, () => (m.caja(0, 0, 0, 0.1, 0.68, 0.34, "#5fb3a8", { bisel: 0.3 }), m.caja(0, 0.66, 0, 0.07, 0.06, 0.62, NEGRO), m.bola(0.08, 0.56, 0, 0.08, 0.08, 0.08, "#fff3c4", 7, 4)), 0, 0, 0.22);
    });
  },
  carro: (m) => {
    m.en(0, 0, -0.75, () => {
      const c = "#5aa9d6";
      m.caja(0, 0.2, 0, 2.8, 0.42, 1.26, c, { bisel: 0.2 });
      m.caja(-0.12, 0.6, 0, 1.7, 0.46, 1.14, c, { bisel: 0.12, punta: [0.72, 0.86] });
      m.caja(-0.12, 0.64, 0, 1.52, 0.34, 1.17, "#cfe8f2", { punta: [0.76, 0.87] });
      m.caja(-0.12, 0.64, 0, 0.1, 0.36, 1.18, c, { punta: [1, 0.87] });
      m.caja(-0.12, 0.64, 0, 1.73, 0.32, 0.9, "#cfe8f2", { punta: [0.79, 0.9] });
      for (const x of [-0.88, 0.88]) for (const z of [-0.56, 0.56]) rueda(m, x, 0.25, z, 0.25, 0.18);
      for (const z of [-0.42, 0.42]) (m.caja(1.4, 0.36, z, 0.03, 0.13, 0.22, "#fff3c4"), m.caja(-1.4, 0.36, z, 0.03, 0.13, 0.2, "#c8433d"));
      m.caja(0, 0.2, 0, 2.86, 0.08, 1.2, "#6f7a82", { bisel: 0.3 });
    });
  },
  fuente: (m) => {
    m.en(0, 0, -1, () => {
      m.torno(0, 0, 0, [[1.4, 0], [1.4, 0.42], [1.18, 0.42], [1.18, 0.3]], "#a9a7a5", 16);
      m.torno(0, 0.3, 0, [[1.18, 0], [0, 0.001]], "#5cb8e4", 16);
      m.torno(0, 0.1, 0, [[0.3, 0], [0.16, 0.3], [0.14, 0.75], [0.62, 0.92], [0.62, 1]], "#b9b6b2", 12);
      m.torno(0, 1.06, 0, [[0.58, 0], [0, 0.001]], "#7fcdf0", 12);
      m.torno(0, 1.04, 0, [[0.1, 0], [0.08, 0.35], [0.26, 0.44], [0, 0.44]], "#b9b6b2", 10);
      for (let i = 0; i < 8; i++) m.en(0, 0.34, 0, () => m.caja(0, 0, 0.63, 0.07, 0.74, 0.03, "#bfe8fa", { bisel: 0.2 }), (i / 8) * TAU);
      m.bola(0, 1.6, 0, 0.1, 0.17, 0.1, "#d6f1fc", 7, 5);
    }, 0, 0, 0, 0.86);
  },
  kiosko: (m) => {
    m.en(0, 0, -1.5, () => {
      m.torno(0, 0, 0, [[1.9, 0], [1.9, 0.3], [0, 0.301]], "#c9b79c", 8);
      m.torno(0, 0.3, 0, [[1.72, 0], [0, 0.02]], "#a86a45", 8);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        m.torno(Math.sin(a) * 1.62, 0.3, Math.cos(a) * 1.62, [[0.07, 0], [0.05, 0.1], [0.05, 1.75]], BLANCO, 6);
        const b = a + TAU / 16;
        if (i) m.en(Math.sin(b) * 1.5, 0.3, Math.cos(b) * 1.5, () => {
          m.caja(0, 0.42, 0, 1.14, 0.06, 0.05, BLANCO);
          for (let k = 0; k < 5; k++) m.caja(-0.44 + k * 0.22, 0, 0, 0.04, 0.42, 0.04, BLANCO);
        }, b);
      }
      m.torno(0, 2.02, 0, [[1.98, 0], [1.98, 0.12], [1.2, 0.72], [0.4, 1.12], [0.18, 1.2]], "#2f8a63", 8);
      m.torno(0, 3.22, 0, [[0.18, 0], [0.22, 0.2], [0, 0.55]], BLANCO, 8);
    }, 0, 0, 0, 0.88);
  },
  columpio: (m) => {
    const COLORES = ["#d2413c", "#3f78c8", "#e8c040"];
    COLORES.forEach((c, i) => {
      const x = -1.25 + i * 1.25;
      for (const s of [-1, 1]) m.en(x, 0, -0.5 + s * 0.42, () => m.caja(0, 0, 0, 0.09, 1.9, 0.09, c), 0, -s * 0.22);
    });
    m.caja(0, 1.8, -0.5, 2.7, 0.09, 0.09, "#4c9a4a");
    for (const x of [-0.62, 0.62]) {
      for (const s of [-1, 1]) m.caja(x + s * 0.2, 0.45, -0.5, 0.025, 1.38, 0.025, METAL);
      m.caja(x, 0.42, -0.5, 0.48, 0.05, 0.24, "#c07a3c", { bisel: 0.2 });
    }
  },
  resbaladilla: (m) => {
    for (const x of [-1, 1]) for (const z of [-1, -1.6]) m.caja(x * 0.34, 0, z, 0.08, 1.75, 0.08, "#3f78c8");
    m.caja(0, 1.12, -1.3, 0.76, 0.07, 0.68, "#e8843d");
    m.en(0, 1.16, -0.98, () => {
      m.caja(0, -0.02, 0.76, 0.58, 0.05, 1.56, "#e2453f");
      for (const s of [-1, 1]) m.caja(s * 0.31, -0.02, 0.76, 0.06, 0.17, 1.56, "#c23530");
    }, 0, 0.72);
    m.en(0, 1.75, -1.3, () => m.caja(0, 0, 0, 0.92, 0.4, 0.8, "#4c9a4a", { punta: [0.15, 0.9] }));
  },
  asta: (m) => {
    m.caja(0, 0, -0.45, 0.8, 0.16, 0.8, "#c9b79c");
    m.torno(0, 0.16, -0.45, [[0.05, 0], [0.035, 3.4]], "#c9ccd0", 7);
    m.bola(0, 3.6, -0.45, 0.07, 0.07, 0.07, "#f2c64a", 7, 4);
    ["#2f7d4c", BLANCO, "#c4322f"].forEach((c, i) => m.en(0.2 + i * 0.32, 2.8, -0.45 + (i % 2) * 0.03, () => m.caja(0, 0, 0, 0.32, 0.58, 0.025, c), i % 2 ? -0.16 : 0.16));
    m.bola(0.52, 3.09, -0.42, 0.075, 0.075, 0.03, "#9a6a3a", 7, 4);
  },
  aro_basquet: (m) => {
    m.caja(0, 0, -0.45, 0.6, 0.12, 0.6, NEGRO, { bisel: 0.2 });
    m.caja(0, 0.1, -0.5, 0.12, 2, 0.12, METAL);
    m.caja(0, 1.75, -0.4, 1.2, 0.78, 0.06, BLANCO);
    for (const [w, h, y] of [[0.46, 0.04, 1.9], [0.46, 0.04, 2.24]] as const) m.caja(0, y, -0.365, w, h, 0.02, "#d2413c");
    for (const s of [-1, 1]) m.caja(s * 0.21, 1.9, -0.365, 0.04, 0.36, 0.02, "#d2413c");
    m.torno(0, 1.86, -0.12, [[0.23, 0], [0.25, 0.02], [0.23, 0.04]], "#e8843d", 12);
    m.torno(0, 1.56, -0.12, [[0.14, 0], [0.225, 0.3]], BLANCO, 8);
  },
  jardinera: (m) => {
    m.caja(0, 0, -0.55, 1.1, 0.5, 1, MADERA, { tapa: "#5b4030" });
    for (const y of [0.06, 0.28]) m.caja(0, y, -0.55, 1.15, 0.17, 1.05, "#b97f4b");
    m.torno(0, 0.45, -0.55, [[0.07, 0], [0.06, 0.4]], NOGAL, 6);
    m.torno(0, 0.75, -0.55, [[0.5, 0], [0.24, 0.5]], "#3f8f4c", 8);
    m.torno(0, 1.08, -0.55, [[0.4, 0], [0, 0.72]], "#4aa055", 8);
  },
  // ---- House
  cama: (m) => {
    m.caja(0, 0, -1, 1.5, 0.34, 1.95, MADERA_CLARA, { bisel: 0.08 });
    m.caja(0, 0, -1.95, 1.58, 1, 0.1, MADERA_CLARA, { bisel: 0.3 });
    m.caja(0, 0.3, -1, 1.42, 0.2, 1.85, BLANCO, { bisel: 0.25 });
    m.caja(0, 0.34, -0.68, 1.48, 0.2, 1.3, "#a9cdea", { bisel: 0.3 });
    m.caja(0, 0.42, -1.32, 1.48, 0.14, 0.2, aclarar("#a9cdea", 0.45), { bisel: 0.3 });
    m.caja(0, 0.46, -1.68, 0.9, 0.18, 0.36, BLANCO, { bisel: 0.4 });
  },
  ropero: (m) => {
    m.caja(0, 0, -0.35, 1.05, 1.7, 0.6, MADERA, { bisel: 0.05 });
    m.caja(0, 1.68, -0.35, 1.13, 0.1, 0.68, NOGAL, { bisel: 0.2 });
    for (const s of [-1, 1]) (m.caja(s * 0.255, 0.12, -0.045, 0.47, 1.46, 0.03, aclarar(MADERA, 0.12), { bisel: 0.1 }), m.bola(s * 0.06, 0.85, -0.01, 0.03, 0.03, 0.03, "#f2c64a", 6, 4));
  },
  espejo: (m) => {
    m.caja(0, 0, -0.1, 0.72, 1.6, 0.09, MADERA, { bisel: 0.25 });
    m.caja(0, 0.1, -0.055, 0.56, 1.4, 0.012, "#cfe6ee");
    m.en(-0.08, 0.7, -0.046, () => m.caja(0, 0, 0, 0.07, 0.5, 0.008, "#eef8fb"), 0, 0, -0.5);
  },
  foto_escuela: (m) => {
    m.caja(0, 0.62, -0.05, 0.62, 0.46, 0.05, "#c89a4a", { bisel: 0.2 });
    m.caja(0, 0.68, -0.022, 0.5, 0.34, 0.012, "#bfe0f0");
    for (let i = 0; i < 4; i++) (m.caja(-0.16 + i * 0.107, 0.69, -0.014, 0.075, 0.1, 0.01, "#4e4e56"), m.oval(-0.16 + i * 0.107, 0.83, -0.008, 0.035, 0.04, i % 2 ? "#d19c6e" : "#efc6a2"));
  },
  calendario: (m) => {
    m.caja(0, 0.6, -0.05, 0.4, 0.5, 0.04, "#f7efdc");
    m.caja(0, 0.98, -0.03, 0.4, 0.13, 0.02, "#3f78c8");
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) m.caja(-0.14 + i * 0.07, 0.65 + j * 0.075, -0.026, 0.04, 0.04, 0.008, i === 3 && j === 2 ? "#d2413c" : "#b9aa94");
  },
  wc: (m) => {
    m.caja(0, 0.36, -0.75, 0.5, 0.44, 0.22, BLANCO, { bisel: 0.2 });
    m.caja(0, 0, -0.42, 0.26, 0.26, 0.4, BLANCO, { bisel: 0.2 });
    m.torno(0, 0.2, -0.36, [[0.16, 0], [0.24, 0.2], [0.24, 0.24], [0.15, 0.24], [0.1, 0.16]], BLANCO, 12, 1.25);
    m.torno(0, 0.36, -0.36, [[0.14, 0], [0, 0.001]], "#8fd0ec", 10, 1.25);
  },
  lavabo: (m) => {
    m.caja(0, 0, -0.4, 0.24, 0.56, 0.24, BLANCO);
    m.caja(0, 0.54, -0.36, 0.66, 0.16, 0.5, BLANCO, { bisel: 0.25, tapa: "#dfeef2" });
    m.oval(0, 0.704, -0.34, 0.22, 0.15, "#a9d8ea", { suelo: true });
    m.caja(0, 0.7, -0.56, 0.05, 0.16, 0.05, METAL);
    m.caja(0, 0.84, -0.49, 0.05, 0.04, 0.18, METAL);
  },
  regadera: (m) => {
    m.caja(0, 0, -0.5, 1.1, 0.1, 0.95, BLANCO, { tapa: "#d5e7ec" });
    m.caja(0, 0.1, -0.95, 1.1, 1.5, 0.05, "#a9d3dc");
    for (let i = 0; i < 4; i++) m.caja(-0.41 + i * 0.275, 0.1, -0.92, 0.02, 1.5, 0.01, "#cbe6ec");
    m.caja(0.3, 0.5, -0.9, 0.04, 1.15, 0.04, METAL);
    m.torno(0.3, 1.5, -0.72, [[0.14, 0], [0.05, 0.1]], METAL, 8);
    m.caja(0.3, 1.6, -0.81, 0.04, 0.04, 0.2, METAL);
    m.caja(-0.53, 0.1, -0.5, 0.03, 1.2, 0.9, "#cfe8ee");
  },
  lavadero: (m) => {
    for (const s of [-1, 1]) m.caja(s * 0.6, 0, -0.45, 0.16, 0.6, 0.7, "#a8a49c");
    m.caja(0, 0.58, -0.45, 1.5, 0.2, 0.82, "#b9b5ac", { tapa: "#c9c5bc" });
    m.caja(-0.36, 0.78, -0.45, 0.62, 0.02, 0.62, "#7cc4e2");
    for (let i = 0; i < 6; i++) m.caja(0.36, 0.78, -0.18 - i * 0.1, 0.6, 0.03, 0.05, "#a8a49c");
    m.caja(0, 0.78, -0.84, 1.5, 0.26, 0.08, "#b9b5ac");
    m.caja(-0.36, 0.95, -0.72, 0.05, 0.05, 0.2, METAL);
  },
  tinaco: (m) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.caja(x * 0.4, 0, -0.6 + z * 0.36, 0.07, 0.7, 0.07, METAL);
    m.caja(0, 0.66, -0.6, 1, 0.07, 0.92, METAL);
    m.torno(0, 0.73, -0.6, [[0.5, 0], [0.53, 0.05], [0.53, 0.3], [0.5, 0.33], [0.53, 0.36], [0.53, 0.75], [0.48, 0.85], [0.2, 1], [0.2, 1.06], [0, 1.07]], "#3b3c42", 14);
  },
  mesa: (m) => {
    m.caja(0, 0.6, -0.5, 1.8, 0.08, 0.92, "#c98d50", { bisel: 0.2 });
    patas(m, 1.66, 0.78, 0.6, -0.5, MADERA, 0.1);
    m.torno(0, 0.68, -0.5, [[0.12, 0], [0.2, 0.1], [0.17, 0.09]], "#e9e4da", 10);
    ["#d2413c", "#e8843d", "#6cbf4a"].forEach((c, i) => m.bola(-0.07 + i * 0.075, 0.79, -0.5 + (i % 2) * 0.07, 0.065, 0.065, 0.065, c, 7, 4));
  },
  sillon: (m) => {
    const c = "#e6d3bf";
    m.caja(0, 0.08, -0.45, 1.9, 0.32, 0.82, c, { bisel: 0.2 });
    m.caja(0, 0.3, -0.76, 1.8, 0.62, 0.24, c, { bisel: 0.35 });
    for (const s of [-1, 1]) (m.caja(s * 0.86, 0.1, -0.44, 0.24, 0.52, 0.82, oscurecer(c, 0.06), { bisel: 0.35 }), m.caja(s * 0.37, 0.37, -0.4, 0.72, 0.15, 0.62, aclarar(c, 0.25), { bisel: 0.35 }), m.en(s * 0.56, 0.5, -0.56, () => m.caja(0, 0, 0, 0.34, 0.32, 0.12, "#8fb0cc", { bisel: 0.4 }), 0, -0.25, s * 0.12));
  },
  television: (m) => {
    m.caja(0, 0, -0.35, 1.5, 0.42, 0.56, MADERA, { bisel: 0.08, tapa: aclarar(MADERA, 0.14) });
    for (const s of [-1, 1]) m.caja(s * 0.36, 0.08, -0.065, 0.62, 0.26, 0.02, NOGAL);
    m.caja(0, 0.42, -0.38, 0.98, 0.72, 0.44, NEGRO, { bisel: 0.14 });
    m.caja(-0.08, 0.5, -0.155, 0.7, 0.54, 0.014, "#7fa6b8", { bisel: 0.02 });
    for (const y of [0.86, 0.72]) m.oval(0.38, y, -0.152, 0.04, 0.04, METAL, { lados: 8 });
  },
  refrigerador: (m) => refri(m, 0.86, 1.75, 0.8, "#f0e6e2", false),
  estufa: (m) => {
    m.caja(0, 0, -0.4, 0.9, 0.82, 0.78, BLANCO, { bisel: 0.05, tapa: "#d9dadb" });
    m.caja(0, 0.14, -0.005, 0.66, 0.4, 0.02, "#54575e", { bisel: 0.2 });
    m.caja(0, 0.57, 0.01, 0.62, 0.035, 0.04, METAL);
    for (const x of [-0.21, 0.21]) for (const z of [-0.24, -0.58]) (m.oval(x, 0.826, z, 0.15, 0.13, "#3a3b40", { suelo: true, lados: 10 }), m.torno(x, 0.826, z, [[0.06, 0], [0.05, 0.03], [0, 0.03]], "#e8b83f", 8));
    for (let i = 0; i < 4; i++) m.oval(-0.27 + i * 0.18, 0.71, -0.002, 0.035, 0.035, "#54575e", { lados: 8 });
  },
  fregadero: (m) => {
    m.caja(0, 0, -0.4, 1, 0.78, 0.76, "#e4dccf", { tapa: "#c9ced2" });
    for (const s of [-1, 1]) (m.caja(s * 0.24, 0.1, -0.015, 0.42, 0.54, 0.02, "#d3c8b6", { bisel: 0.1 }), m.caja(s * 0.06, 0.4, 0, 0.03, 0.12, 0.03, METAL));
    m.caja(0, 0.78, -0.38, 0.6, 0.012, 0.42, "#8d979e");
    m.caja(0, 0.78, -0.68, 0.05, 0.26, 0.05, METAL);
    m.caja(0, 1.02, -0.58, 0.05, 0.045, 0.24, METAL);
  },
  maceta: planta,
  // ---- School, library and shop
  pizarron: (m) => {
    m.caja(0, 0.42, -0.06, 2.3, 0.78, 0.07, MADERA_CLARA, { bisel: 0.2 });
    m.caja(0, 0.48, -0.022, 2.14, 0.66, 0.012, "#2f7a58");
    for (let i = 0; i < 3; i++) m.caja(-0.62 + (i % 2) * 0.1, 0.96 - i * 0.14, -0.014, 0.7 - i * 0.12, 0.022, 0.006, "#cfe4d8");
    m.caja(0, 0.4, 0, 1.4, 0.03, 0.08, MADERA_CLARA);
  },
  escritorio: (m) => {
    m.caja(0, 0.62, -0.45, 1.5, 0.08, 0.76, "#c98d50", { bisel: 0.2 });
    m.caja(0, 0.1, -0.2, 1.36, 0.54, 0.05, MADERA);
    for (const s of [-1, 1]) m.caja(s * 0.64, 0, -0.45, 0.1, 0.62, 0.66, NOGAL);
    m.caja(-0.4, 0.7, -0.45, 0.3, 0.07, 0.22, "#c8433d");
    m.caja(-0.4, 0.77, -0.45, 0.27, 0.05, 0.2, "#3f78c8");
    m.bola(0.45, 0.77, -0.4, 0.07, 0.07, 0.07, "#d2413c", 7, 5);
  },
  pupitre: (m) => {
    m.caja(0, 0.5, -0.62, 0.78, 0.06, 0.5, MADERA_CLARA, { bisel: 0.25 });
    patas(m, 0.68, 0.4, 0.5, -0.62, "#7f8a92", 0.05);
    m.caja(0, 0.36, -0.62, 0.66, 0.03, 0.4, "#7f8a92");
    m.caja(0, 0.3, -0.18, 0.42, 0.05, 0.34, "#3f78c8", { bisel: 0.3 });
    m.caja(0, 0.36, -0.03, 0.42, 0.34, 0.05, "#3f78c8", { bisel: 0.3 });
    patas(m, 0.36, 0.28, 0.3, -0.18, "#7f8a92", 0.04);
  },
  computadora: (m) => {
    m.caja(0, 0.56, -0.45, 1.2, 0.06, 0.72, "#e9e2d6", { bisel: 0.2 });
    patas(m, 1.1, 0.6, 0.56, -0.45, "#b9b2a6", 0.07);
    m.caja(0, 0.62, -0.55, 0.3, 0.05, 0.2, NEGRO);
    m.caja(0, 0.66, -0.56, 0.62, 0.46, 0.08, NEGRO, { bisel: 0.2 });
    m.caja(0, 0.71, -0.515, 0.54, 0.36, 0.01, "#7fc0e4");
    m.caja(-0.1, 0.84, -0.508, 0.26, 0.16, 0.006, "#e8f4fa");
    m.caja(0, 0.62, -0.25, 0.46, 0.03, 0.17, "#d5d0c6", { bisel: 0.2 });
    m.caja(0.34, 0.62, -0.25, 0.08, 0.03, 0.12, "#d5d0c6", { bisel: 0.3 });
  },
  librero: (m, n) => {
    m.caja(0, 0, -0.42, 1.5, 1.9, 0.08, NOGAL);
    for (const s of [-1, 1]) m.caja(s * 0.74, 0, -0.24, 0.08, 1.95, 0.44, MADERA_CLARA);
    for (let j = 0; j < 5; j++) {
      m.caja(0, j * 0.46, -0.24, 1.44, 0.07, 0.42, MADERA_CLARA);
      if (j < 4) libros(m, 1.36, 0.07 + j * 0.46, -0.2, n * 3 + j);
    }
  },
  mesa_lectura: (m) => {
    m.caja(0, 0.56, -0.5, 1.3, 0.07, 0.86, MADERA_CLARA, { bisel: 0.25 });
    patas(m, 1.1, 0.66, 0.56, -0.5, MADERA, 0.09);
    silla(m, -0.95, -0.5, Math.PI / 2, "#eee8dd");
    silla(m, 0.95, -0.5, -Math.PI / 2, "#eee8dd");
    for (const s of [-1, 1]) m.en(s * 0.115, 0.64, -0.46, () => m.caja(0, 0, 0, 0.23, 0.025, 0.3, "#f7f3e8"), 0, 0, s * 0.1);
  },
  sillon_cuentera: (m) => {
    const c = "#d2a676";
    m.caja(0, 0.08, -0.5, 1.2, 0.34, 0.9, c, { bisel: 0.2 });
    m.caja(0, 0.3, -0.84, 1.1, 0.96, 0.26, c, { bisel: 0.4 });
    m.caja(0, 0.38, -0.44, 0.74, 0.16, 0.68, aclarar(c, 0.22), { bisel: 0.35 });
    for (const s of [-1, 1]) m.caja(s * 0.52, 0.1, -0.48, 0.26, 0.58, 0.88, oscurecer(c, 0.06), { bisel: 0.4 });
  },
  mostrador: (m) => {
    mostrador(m, 2.6, 0.8);
    caja(m, 0.7);
  },
  caja_registradora: (m) => caja(m, 0.71), // on the shop's long counter (lugares.ts)
  estante: (m) => {
    for (const s of [-1, 1]) m.caja(s * 0.56, 0, -0.26, 0.07, 1.6, 0.46, MADERA);
    for (let j = 0; j < 4; j++) {
      m.caja(0, 0.08 + j * 0.45, -0.26, 1.12, 0.06, 0.46, MADERA_CLARA);
      if (j < 3) productos(m, 1.04, 0.14 + j * 0.45, -0.2, j);
    }
  },
  refrigerador_refrescos: (m) => refri(m, 1.7, 2, 0.9, "#d2413c", true, "#f4f1ec"),
  // ---- Animals and the baby (the ones that walk by or live in the house)
  gato_blanco: (m) => gato(m, "#f0ede8", { oreja: "#eac6bf" }),
  gato_calico: (m) => gato(m, "#f0ede8", { mancha: "#d98a3d", oreja: "#3a322f" }),
  gato_ginger_dormido: (m) => gato(m, "#e0923f", { mancha: "#c4742c", dormido: true }),
  gato_kitten: (m) => gato(m, "#a9a5a0", { mancha: "#7d7873", e: 0.72 }),
  gato_negro: (m) => gato(m, "#4a474c", { mancha: "#3a373c" }),
  gato_persa: (m) => gato(m, "#d9d3ca", { mancha: "#b9b1a6", e: 1.12 }),
  gato_siames: (m) => gato(m, "#e6d5bd", { mancha: "#7a5a48", oreja: "#5e4336" }),
  gato: (m) => gato(m, "#e8913a", { mancha: "#c96f24" }),
  perro: (m) => {
    const c = "#b5713f";
    m.en(0, 0, -0.32, () => {
      m.caja(0, 0, -0.06, 0.36, 0.42, 0.4, c, { bisel: 0.3, punta: [0.75, 0.7] });
      m.caja(0, 0.08, 0.1, 0.2, 0.26, 0.1, aclarar(c, 0.35), { bisel: 0.35 });
      for (const s of [-1, 1]) m.caja(s * 0.1, 0, 0.16, 0.12, 0.13, 0.18, c, { bisel: 0.35 });
      m.caja(0, 0.38, 0.06, 0.4, 0.34, 0.34, c, { bisel: 0.3 });
      m.caja(0, 0.4, 0.26, 0.2, 0.15, 0.14, aclarar(c, 0.35), { bisel: 0.35 });
      m.bola(0, 0.53, 0.33, 0.045, 0.035, 0.03, "#2a2422", 7, 4);
      for (const s of [-1, 1]) {
        m.en(s * 0.21, 0.68, 0.04, () => m.caja(0, -0.32, 0, 0.09, 0.33, 0.2, oscurecer(c, 0.28), { bisel: 0.4 }), 0, 0, s * 0.18);
        m.oval(s * 0.1, 0.595, 0.235, 0.034, 0.042, "#2a2422");
        m.oval(s * 0.1 + 0.01, 0.61, 0.238, 0.011, 0.013, "#ffffff", { lados: 6 });
      }
      m.en(0.1, 0.06, -0.24, () => m.caja(0, 0, 0, 0.08, 0.3, 0.08, c, { bisel: 0.4 }), 0, 0, -0.6);
    });
  },
};

function rueda(m: Molde, x: number, y: number, z: number, r: number, w: number) {
  m.en(x, y, z, () => (m.torno(0, -w / 2, 0, [[0, 0], [r, 0], [r, w], [0, w]], NEGRO, 12), m.torno(0, -w / 2 - 0.006, 0, [[0, 0], [r * 0.55, 0], [r * 0.55, w + 0.012], [0, w + 0.012]], METAL, 8)), 0, Math.PI / 2);
}
function bici(m: Molde, c: string) {
  m.en(0, 0, -0.45, () => {
    for (const s of [-1, 1]) {
      m.en(s * 0.44, 0.3, 0, () => m.torno(0, -0.02, 0, [[0.26, 0], [0.3, 0], [0.3, 0.04], [0.26, 0.04], [0.26, 0]], NEGRO, 14), 0, Math.PI / 2);
      for (let i = 0; i < 4; i++) m.en(s * 0.44, 0.3, 0, () => m.caja(0, -0.26, 0, 0.012, 0.52, 0.012, METAL), 0, 0, (i / 4) * Math.PI);
    }
    const barra = (x0: number, y0: number, x1: number, y1: number) => m.en(x0, y0, 0, () => m.caja(0, 0, 0, 0.05, Math.hypot(x1 - x0, y1 - y0), 0.05, c), 0, 0, -Math.atan2(x1 - x0, y1 - y0));
    barra(-0.44, 0.3, -0.16, 0.72), barra(-0.02, 0.26, -0.18, 0.78), barra(-0.44, 0.3, -0.02, 0.26), barra(-0.02, 0.26, 0.32, 0.7), barra(-0.16, 0.7, 0.32, 0.7), barra(0.44, 0.3, 0.3, 0.86);
    m.caja(-0.19, 0.78, 0, 0.26, 0.06, 0.14, NEGRO, { bisel: 0.4 });
    m.caja(0.3, 0.86, 0, 0.05, 0.05, 0.5, NEGRO);
    m.caja(0.42, 0.62, 0, 0.24, 0.18, 0.3, MADERA_CLARA, { punta: [1.15, 1.15] });
  });
}
function caja(m: Molde, y: number) {
  m.caja(0.4, y, -0.4, 0.44, 0.16, 0.4, "#565c66", { bisel: 0.15 });
  m.en(0.4, y + 0.14, -0.46, () => (m.caja(0, 0, 0, 0.36, 0.26, 0.08, "#6d7480", { bisel: 0.2 }), m.caja(0, 0.07, 0.045, 0.28, 0.13, 0.01, "#a8dcae")), 0, -0.3);
  m.torno(-0.35, y, -0.4, [[0.1, 0], [0.1, 0.24]], "#dff0f2", 8);
  ["#d2413c", "#e8c040", "#4c9a4a", "#e47fa6"].forEach((c, i) => m.bola(-0.35 + (i % 2 ? 0.04 : -0.04), y + 0.22 + i * 0.03, -0.4 + (i > 1 ? 0.04 : -0.04), 0.055, 0.055, 0.055, c, 6, 4));
}

// Pieces the places also build at their own size (lugares.ts).
export function mostrador(m: Molde, w: number, d: number) {
  m.caja(0, 0, -d / 2, w, 0.64, d, "#c08a55");
  m.caja(0, 0.64, -d / 2, w + 0.08, 0.07, d + 0.08, "#8f5b32", { bisel: 0.25 });
  const n = Math.max(2, Math.round(w / 0.8));
  for (let i = 0; i < n; i++) m.caja(-w / 2 + (w / n) * (i + 0.5), 0.09, 0.002, w / n - 0.12, 0.45, 0.02, "#d6a56c", { bisel: 0.1 });
}
export function productos(m: Molde, w: number, y: number, z: number, semilla: number) {
  const COLORES = ["#e8c040", "#d2413c", "#3f78c8", "#6cbf4a", "#e8843d", "#f0ead8", "#a274f0"];
  const n = Math.floor(w / 0.16);
  for (let i = 0; i < n; i++) {
    const c = COLORES[(Math.floor(i / 2) + semilla * 2) % 7];
    const x = -w / 2 + 0.08 + (i * (w - 0.16)) / Math.max(1, n - 1);
    if ((Math.floor(i / 2) + semilla) % 3 === 0) m.torno(x, y, z, [[0.062, 0], [0.062, 0.19], [0, 0.19]], c, 7);
    else m.caja(x, y, z, 0.13, 0.24, 0.12, c, { bisel: 0.16 }), m.caja(x, y + 0.07, z + 0.062, 0.09, 0.08, 0.006, mezclar(c, "#ffffff", 0.6));
  }
}

// Things that hang on a wall: they go up against the one behind them, wherever the map put their base.
export const EN_PARED = new Set(["foto_escuela", "calendario", "pizarron", "espejo"]);
export const nombreDe = (arte: string) => arte.split("/").pop()!;

// The geometry of a map point by its piece: an animal or a thing (people are in gente.ts). Unknown ones are a plain box,
// so a new object on a map is seen at once.
export function hacerCosa(m: Molde, arte: string) {
  const nombre = nombreDe(arte);
  const [, base, n] = nombre.match(/^(librero|maceta)_(\d)$/) ?? [null, nombre, "1"];
  const hacer = COSAS[base];
  if (hacer) hacer(m, Number(n));
  else m.caja(0, 0, -0.4, 0.7, 0.7, 0.7, "#b98cd0", { bisel: 0.15 });
}
