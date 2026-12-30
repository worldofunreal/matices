// The moves of the block people, made by code: each one turns the joints of a person at second `t` since it began.
// There are no animation files: a new move is one more entry in GESTOS. figura.ts goes smoothly from one to the next,
// so a move only says what is done, not how to get into it or out of it.
// Angles in radians. x: the head and the trunk bow, a limb goes back (negative: to the front). y: turns to a side.
// z: tilts; brazos() and piernas() open both limbs alike. Izq is on the left of whoever looks at them from the front.
const { sin, cos, abs, min, max, floor, PI } = Math;
const VUELTA = PI * 2;

export const PARTES = ["cabeza", "torso", "brazoIzq", "brazoDer", "piernaIzq", "piernaDer"] as const;
export type Parte = (typeof PARTES)[number];
export const CADERA = 0.46; // how high the hips are, in tiles
export const HUESOS = [...PARTES, "cuerpo"] as const;
type Giro = { x: number; y: number; z: number };
// A posture: the turn of each joint and of the whole body, how high and how far to a side it goes (tiles) and its squash.
export type Huesos = Record<Parte | "cuerpo", Giro> & { alto: number; lado: number; aplasta: number };
export const nuevos = () => ({ ...Object.fromEntries(HUESOS.map((p) => [p, { x: 0, y: 0, z: 0 }])), alto: 0, lado: 0, aplasta: 0 }) as Huesos;

export const suave = (x: number) => {
  const k = min(1, max(0, x));
  return k * k * (3 - 2 * k);
};
// 1 from second `a` to second `b`, easing in and out over `s` seconds.
const entre = (t: number, a: number, b: number, s = 0.2) => suave((t - a) / s) * suave((b - t) / s);
// 1 on each beat, 0 halfway.
const pulso = (b: number) => 0.5 + 0.5 * cos(b * VUELTA);

function brazos(h: Huesos, x: number, abre: number) {
  h.brazoIzq.x = h.brazoDer.x = x;
  h.brazoIzq.z = -abre;
  h.brazoDer.z = abre;
}
function piernas(h: Huesos, abre: number) {
  h.piernaIzq.z = -abre;
  h.piernaDer.z = abre;
}
// The hips go to a side and the feet stay where they are.
function cadera(h: Huesos, lado: number) {
  const a = Math.asin(lado / CADERA);
  h.lado += lado;
  h.piernaIzq.z -= a;
  h.piernaDer.z -= a;
  h.alto -= CADERA * (1 - cos(a));
}

// Standing: the breath, the weight from one foot to the other and a look around now and then.
export function quieto(h: Huesos, t: number) {
  const aire = sin(t * 2.2);
  const peso = sin(t * 0.7);
  const mira = sin(t * 0.43) ** 5;
  h.aplasta = -0.012 * aire;
  cadera(h, 0.03 * peso);
  h.torso.z = 0.045 * peso;
  h.torso.y = 0.1 * mira;
  h.cabeza.x = -0.025 * aire;
  h.cabeza.y = 0.5 * mira;
  h.cabeza.z = -0.06 * peso;
  brazos(h, 0.05 * sin(t * 1.1), 0.1 + 0.025 * aire);
}

// Walking bounces and swings the shoulders; the faster, the more it turns into a run with the arms thrown back.
// `paso` is where in the walk, in radians; `fuerza` is 0.8 walking and 1.3 running.
export function anda(h: Huesos, paso: number, fuerza: number) {
  const k = min(1, fuerza / 0.8);
  const corre = suave((fuerza - 0.85) / 0.4);
  const camina = k * (1 - corre);
  const s = sin(paso);
  const c = cos(paso);
  const zancada = 0.72 * k + 0.26 * corre;
  h.piernaIzq.x = s * zancada;
  h.piernaDer.x = -s * zancada;
  h.alto = abs(c) * (0.06 * k + 0.03 * corre);
  h.aplasta = 0.03 * k * (s * s - c * c);
  h.lado = -c * 0.025 * k;
  h.torso.x = 0.05 * camina + 0.42 * corre;
  h.torso.y = s * (0.2 * camina + 0.12 * corre);
  h.torso.z = c * 0.07 * k;
  h.cabeza.x = 0.05 * camina * cos(paso * 2) - 0.36 * corre;
  h.cabeza.y = -h.torso.y;
  h.cabeza.z = -c * 0.09 * k;
  brazos(h, 1.12 * corre, 0.1 + 0.06 * camina + 0.24 * corre);
  h.brazoIzq.x += s * (0.07 * corre - 0.85 * camina);
  h.brazoDer.x += s * (0.85 * camina - 0.07 * corre);
}

// How stiff the robot is: the pose of each beat, [right arm x, z, left arm x, z, head y, trunk y].
const ROBOT = [
  [-1.57, 0, 0, 0.12, 0.6, 0.3],
  [0, 2.55, -1.57, 0, -0.6, -0.3],
  [-1.57, 0, -1.57, 0, 0, 0],
  [0, 1.57, 0, 1.57, 0, 0],
  [0, 0.12, -1.57, 0, -0.6, -0.3],
  [-1.57, 0, 0, 2.55, 0.6, 0.3],
  [0, 1.57, -1.57, 0, 0.6, 0],
  [0, 2.55, 0, 2.55, 0, 0],
];

function golpe(h: Huesos, t: number, s: -1 | 1) {
  const k = entre(t, 0, 0.23, 0.1);
  const [da, cuida] = s > 0 ? [h.brazoDer, h.brazoIzq] : [h.brazoIzq, h.brazoDer];
  da.x = -1.65 * k;
  cuida.x = -0.95 * k;
  cuida.z = s * 0.4 * k;
  h.torso.y = -s * 0.42 * k;
  h.torso.x = 0.12 * k;
  h.cabeza.y = s * 0.36 * k;
  h.piernaDer.x = s * 0.32 * k;
  h.piernaIzq.x = -s * 0.32 * k;
}

export const GESTOS = {
  // ---- What the child does with the buttons. The world lifts the body in a jump (mundo/motor.ts).
  salto: {
    dura: 0.36,
    mueve(h, t) {
      const k = sin((min(t, 0.36) / 0.36) * PI);
      brazos(h, 0, 0.15 + 2.2 * k);
      piernas(h, 0.5 * k);
      h.cabeza.x = -0.22 * k;
    },
  },
  salto_vuelta: {
    dura: 0.36,
    mueve(h, t) {
      const k = sin((min(t, 0.36) / 0.36) * PI);
      h.cuerpo.y = VUELTA * suave(t / 0.34);
      brazos(h, -0.5 * k, 0.15 + 1.3 * k);
      piernas(h, 0.12 * k);
      h.piernaDer.x = -0.7 * k;
    },
  },
  mortal: {
    dura: 0.36,
    mueve(h, t) {
      const k = sin((min(t, 0.36) / 0.36) * PI);
      h.cuerpo.x = VUELTA * suave((t - 0.02) / 0.32);
      h.torso.x = 0.6 * k;
      h.cabeza.x = 0.35 * k;
      brazos(h, -1.5 * k, 0.1);
      h.piernaIzq.x = h.piernaDer.x = -1.35 * k;
    },
  },
  golpe_der: { dura: 0.22, mueve: (h, t) => golpe(h, t, 1) },
  golpe_izq: { dura: 0.24, mueve: (h, t) => golpe(h, t, -1) },
  patada: {
    dura: 0.3,
    mueve(h, t) {
      const k = entre(t, 0, 0.3, 0.13);
      h.piernaDer.x = -1.7 * k;
      h.torso.x = -0.36 * k;
      h.cabeza.x = 0.3 * k;
      brazos(h, 0.35 * k, 0.1 + 0.95 * k);
    },
  },

  // ---- Between people
  saluda: {
    dura: 1.7,
    mueve(h, t) {
      const k = entre(t, 0, 1.7, 0.25);
      brazos(h, 0, 0.12);
      h.brazoDer.z = 0.12 + (2.12 + 0.42 * sin(t * 15)) * k;
      h.torso.z = 0.1 * k;
      h.cabeza.z = -0.16 * k;
      h.aplasta = 0.04 * k * pulso(t * 2.4);
    },
  },
  habla: {
    dura: 2.4,
    mueve(h, t) {
      const a = sin(t * 3.4);
      const b = sin(t * 5.1 + 1);
      cadera(h, 0.02 * a);
      h.brazoDer.x = -0.75 - 0.4 * a;
      h.brazoDer.z = 0.12 + 0.2 * b;
      h.brazoIzq.x = -0.4 + 0.35 * b;
      h.brazoIzq.z = -0.14;
      h.torso.y = 0.1 * sin(t * 1.9);
      h.cabeza.x = 0.02 + 0.07 * sin(t * 6.4);
      h.cabeza.z = 0.05 * a;
    },
  },
  piensa: {
    dura: 2.6,
    mueve(h, t) {
      const k = entre(t, 0, 2.6, 0.35);
      brazos(h, -0.7 * k, 0.1);
      h.brazoDer.x = -1.95 * k;
      h.brazoDer.z = -0.42 * k;
      h.brazoIzq.z = 0.5 * k;
      h.cabeza.x = -0.14 * k;
      h.cabeza.y = 0.22 * k * sin(t * 1.6);
      h.cabeza.z = 0.14 * k;
      h.torso.z = -0.04 * k;
    },
  },
  shh: {
    dura: 1.6,
    mueve(h, t) {
      const k = entre(t, 0, 1.6, 0.22);
      brazos(h, 0, 0.12);
      h.brazoDer.x = -1.85 * k;
      h.brazoDer.z = 0.12 - 0.62 * k;
      h.torso.x = 0.12 * k;
      h.cabeza.x = 0.06 * k;
      h.cabeza.y = 0.12 * k * sin(t * 5);
    },
  },
  senala: {
    dura: 2,
    mueve(h, t) {
      const k = entre(t, 0, 2, 0.14);
      h.brazoDer.x = (-1.5 + 0.12 * sin(t * 17)) * k;
      h.brazoDer.z = 0.1 - 0.25 * k;
      h.brazoIzq.x = 0.35 * k;
      h.brazoIzq.z = -0.1 - 0.12 * k;
      h.torso.x = 0.18 * k;
      h.torso.y = -0.22 * k;
      h.cabeza.y = 0.2 * k;
      h.piernaIzq.x = -0.28 * k;
      h.piernaDer.x = 0.28 * k;
    },
  },
  aplaude: {
    dura: 2.2,
    mueve(h, t) {
      const k = entre(t, 0, 2.2, 0.2);
      brazos(h, -1.3 * k, 0.1 + k * (-0.2 + 0.33 * sin(t * 22))); // closed, the hands meet
      h.aplasta = 0.03 * k * pulso(t * 3.5);
      h.cabeza.x = -0.08 * k;
    },
  },
  asiente: {
    dura: 3.2,
    mueve(h, t) {
      const k = entre(t, 0, 3.2, 0.4);
      brazos(h, -0.8 * k, 0.1 - 0.5 * k);
      h.cabeza.x = k * (0.08 + 0.16 * max(0, sin(t * 3.9)));
      h.cabeza.z = 0.1 * k;
      h.torso.x = 0.05 * k;
    },
  },
  explica: {
    dura: 3.8,
    mueve(h, t) {
      const arriba = entre(t, 0, 1.5, 0.25);
      const abre = entre(t, 1.6, 3.8, 0.3);
      h.brazoDer.x = -0.35 * arriba - (0.75 + 0.2 * sin(t * 5)) * abre;
      h.brazoDer.z = 0.12 + (2.35 + 0.12 * sin(t * 11)) * arriba + 0.45 * abre;
      h.brazoIzq.x = -(0.75 - 0.2 * sin(t * 5)) * abre;
      h.brazoIzq.z = -0.12 - 0.45 * abre;
      h.cabeza.x = 0.07 * sin(t * 5);
      h.torso.y = -0.12 * arriba + 0.1 * abre * sin(t * 2.5);
    },
  },
  cuenta: {
    dura: 5,
    mueve(h, t) {
      const lee = 0.5 + 0.5 * sin(t * 1.3);
      h.brazoIzq.x = -1.15;
      h.brazoIzq.z = 0.22;
      h.brazoDer.x = -1.25 - 0.4 * sin(t * 2.1);
      h.brazoDer.z = 0.45 + 0.55 * sin(t * 1.6);
      h.cabeza.x = 0.3 * lee - 0.05;
      h.cabeza.y = -0.2 * lee + 0.3 * (1 - lee);
      h.torso.y = 0.18 * sin(t * 1.6);
    },
  },

  // ---- What they feel
  festeja: {
    dura: 1.9,
    mueve(h, t) {
      const n = floor(t / 0.6);
      const u = min(1, (t - n * 0.6) / 0.6);
      const k = n < 3 ? sin(u * PI) : 0;
      const arriba = entre(t, 0, 1.9, 0.18);
      h.alto = 0.24 * k;
      h.aplasta = 0.11 * arriba * (1 - k) ** 3;
      h.cuerpo.y = VUELTA * suave((t - 1.22) / 0.52);
      brazos(h, 0, 0.12 + arriba * (2.1 + 0.55 * k));
      piernas(h, 0.38 * k);
      h.cabeza.x = -0.2 * arriba;
      h.cabeza.z = 0.12 * arriba * (n % 2 ? -1 : 1);
    },
  },
  susto: {
    dura: 2,
    mueve(h, t) {
      const k = entre(t, 0, 2, 0.12);
      h.alto = 0.16 * sin(suave(t / 0.34) * PI);
      brazos(h, -0.35 * k, 0.1 + 2.5 * k); // both hands to the head
      h.torso.x = -0.1 * k;
      h.cabeza.y = 0.32 * sin(t * 13) * entre(t, 0.4, 1.8, 0.2);
      cadera(h, 0.03 * k * sin(t * 13));
    },
  },
  inquieto: {
    dura: 3,
    mueve(h, t) {
      const k = entre(t, 0, 3, 0.5);
      brazos(h, -0.62 * k, 0.1 - 0.52 * k);
      cadera(h, 0.03 * k * sin(t * 3));
      h.torso.x = 0.1 * k;
      h.cabeza.x = 0.16 * k;
      h.cabeza.y = 0.4 * k * sin(t * 2.3) ** 3;
      h.aplasta = 0.03 * k;
    },
  },
  respira: {
    dura: 3.6,
    mueve(h, t) {
      const aire = 0.5 - 0.5 * cos((min(t, 3.6) / 3.6) * VUELTA);
      brazos(h, -0.2 * aire, 0.1 + 0.55 * aire);
      h.aplasta = -0.045 * aire;
      h.torso.x = -0.08 * aire;
      h.cabeza.x = -0.16 * aire;
    },
  },

  // ---- Small habits of the child's character after a while standing still
  mira: {
    dura: 2.8,
    mueve(h, t) {
      const lado = entre(t, 0.05, 1.3, 0.25) - entre(t, 1.4, 2.75, 0.25);
      brazos(h, 0, 0.12 + 0.12 * abs(lado));
      h.cabeza.y = 0.8 * lado;
      h.torso.y = 0.3 * lado;
      h.torso.x = 0.07 * abs(lado);
      cadera(h, 0.04 * lado);
    },
  },
  estira: {
    dura: 2.6,
    mueve(h, t) {
      const k = entre(t, 0, 1.75, 0.5);
      const sacude = entre(t, 1.75, 2.6, 0.2);
      brazos(h, 0, 0.1 + 2.8 * k + 0.25 * sacude);
      h.torso.x = -0.16 * k;
      h.torso.y = 0.22 * sacude * sin(t * 16);
      h.cabeza.x = -0.3 * k;
      h.aplasta = -0.06 * k;
    },
  },
  piedrita: {
    dura: 1.9,
    mueve(h, t) {
      const k = entre(t, 0, 1.9, 0.3);
      brazos(h, 0, 0.1 + 0.3 * k);
      h.cabeza.x = 0.32 * k;
      h.torso.x = -0.06 * k;
      h.piernaDer.x = 0.45 * entre(t, 0.35, 0.8, 0.2) - 0.8 * entre(t, 0.8, 1.35, 0.14);
    },
  },
  mochila: {
    dura: 1.5,
    mueve(h, t) {
      const k = entre(t, 0, 1.5, 0.22);
      const brinco = abs(sin(((t - 0.3) / 0.36) * PI)) * entre(t, 0.3, 1.02, 0.02);
      brazos(h, -1.2 * k, 0.1 - 0.4 * k);
      h.alto = 0.08 * brinco;
      h.aplasta = 0.05 * k * (1 - brinco);
      h.torso.x = 0.1 * k;
    },
  },
  tararea: {
    dura: 4.8,
    mueve(h, t) {
      const b = t / 0.6;
      const s = sin(b * PI);
      cadera(h, 0.07 * s);
      h.torso.z = 0.11 * s;
      h.cabeza.z = -0.2 * s;
      h.cabeza.x = 0.09 * pulso(b);
      h.aplasta = 0.035 * pulso(b);
      brazos(h, -0.55 - 0.18 * pulso(b), 0.12);
      h.brazoDer.x -= 0.25 * max(0, s);
      h.brazoIzq.x -= 0.25 * max(0, -s);
    },
  },

  // ---- Dances: the steps are ours, two beats a second
  pasito: {
    dura: 4,
    mueve(h, t) {
      const b = t * 2;
      const s = sin(b * PI);
      cadera(h, 0.12 * s);
      h.torso.z = 0.16 * s;
      h.torso.y = -0.3 * s;
      h.cabeza.y = 0.3 * s;
      h.cabeza.z = -0.12 * s;
      h.aplasta = 0.075 * pulso(b);
      const sube = suave((b - 3.75) / 0.5) * suave((8 - b) / 0.5); // the second half points up, one arm at a time
      brazos(h, -0.95 * (1 - sube), 0);
      h.brazoIzq.z = -0.95 * s * (1 - sube) - 2.5 * sube * max(0.12, -s);
      h.brazoDer.z = -0.95 * s * (1 - sube) + 2.5 * sube * max(0.12, s);
    },
  },
  rodeo: {
    dura: 4,
    mueve(h, t) {
      const b = t * 2;
      const va = suave(b / 3) - suave((b - 4) / 3);
      const lazo = entre(b, 0, 7, 0.4);
      const vuelta = (b - 7) / 0.9;
      const brinco = vuelta > 0 && vuelta < 1 ? sin(vuelta * PI) : 0;
      const paso = entre(b, 0, 3, 0.3) - entre(b, 4, 7, 0.3); // to one side, then back
      h.lado = 0.28 * va;
      h.alto = 0.05 * abs(paso) * abs(sin(b * PI)) + 0.2 * brinco;
      h.cuerpo.y = VUELTA * suave(vuelta);
      piernas(h, 0.3 * abs(paso) * abs(sin(b * PI)));
      h.piernaDer.x = -0.95 * entre(b, 3, 4, 0.35);
      h.piernaIzq.x = -0.95 * entre(b, 6.95, 7.6, 0.25);
      h.torso.x = -0.1;
      h.torso.z = -0.12 * paso;
      h.cabeza.z = 0.12 * paso;
      h.aplasta = 0.05 * pulso(b);
      h.brazoIzq.x = -0.4;
      h.brazoIzq.z = 0.12;
      h.brazoDer.x = 0.5 * cos(t * 13) * lazo - 0.4 * (1 - lazo);
      h.brazoDer.z = (2.4 + 0.42 * sin(t * 13)) * lazo + 1.2 * brinco;
    },
  },
  robot: {
    dura: 4,
    mueve(h, t) {
      const b = min(7.99, t * 2);
      const i = floor(b);
      const k = suave((b - i) / 0.24);
      const [dx, dz, ix, iz, cy, ty] = ROBOT[i].map((v, j) => ROBOT[(i + 7) % 8][j] * (1 - k) + v * k);
      h.brazoDer.x = dx;
      h.brazoDer.z = dz;
      h.brazoIzq.x = ix;
      h.brazoIzq.z = -iz;
      h.cabeza.y = cy;
      h.torso.y = ty;
      h.piernaIzq.x = i % 2 ? 0.16 : -0.16;
      h.piernaDer.x = -h.piernaIzq.x;
      h.aplasta = 0.045 * (1 - suave((b - i) / 0.4));
    },
  },

  // ---- What each person of the town is always doing (gente.ts)
  cuerda: {
    dura: 3.4,
    mueve(h, t) {
      const k = entre(t, 0, 3.4, 0.25);
      const brinco = abs(sin(t * 7.4)) * k;
      h.alto = 0.11 * brinco;
      h.aplasta = 0.07 * k * (1 - brinco);
      brazos(h, -0.2 + 0.16 * cos(t * 14.8), 0.55 + 0.12 * sin(t * 14.8));
      h.piernaIzq.x = h.piernaDer.x = -0.12 * brinco;
      h.cabeza.x = 0.08;
    },
  },
  dibuja: {
    dura: 5.2,
    mueve(h, t) {
      const alza = entre(t, 2.5, 3.7, 0.25); // a look at whoever is being drawn
      h.brazoIzq.x = -1.05;
      h.brazoIzq.z = 0.38;
      h.brazoDer.x = -1.12 + 0.07 * sin(t * 13) * (1 - alza);
      h.brazoDer.z = -0.34 + 0.09 * sin(t * 8.3) * (1 - alza);
      h.cabeza.x = 0.4 * (1 - alza) - 0.05;
      h.cabeza.y = 0.45 * alza;
      h.cabeza.z = 0.1 * sin(t * 1.4);
    },
  },
  investiga: {
    dura: 4.8,
    mueve(h, t) {
      const k = entre(t, 0, 3.7, 0.4);
      const susto = entre(t, 3.7, 4.8, 0.16);
      h.torso.x = 0.45 * k;
      h.torso.y = 0.5 * k * sin(t * 1.9);
      h.brazoIzq.x = -1.45 * k;
      h.brazoIzq.z = 0.3 * k - 0.1;
      h.brazoDer.x = 0.55 * k;
      h.brazoDer.z = 0.12;
      h.cabeza.x = 0.05 * k;
      h.cabeza.y = 0.7 * susto * sin((t - 3.7) * 6);
      h.piernaIzq.x = 0.2 * k * sin(t * 3.8);
      h.piernaDer.x = -h.piernaIzq.x;
    },
  },
  calienta: {
    dura: 4,
    mueve(h, t) {
      const trota = entre(t, 0, 2.5, 0.2);
      const s = sin(t * 19);
      h.piernaIzq.x = 0.42 * trota * s;
      h.piernaDer.x = -0.42 * trota * s + 0.5 * entre(t, 2.6, 3, 0.16) - 1.15 * entre(t, 3, 3.6, 0.13);
      h.alto = 0.05 * trota * abs(cos(t * 19));
      brazos(h, -0.55 * trota, 0.14 + 0.5 * entre(t, 2.6, 3.7, 0.2));
      h.brazoIzq.x -= 0.4 * trota * s;
      h.brazoDer.x += 0.4 * trota * s;
      h.torso.x = 0.08 * trota - 0.16 * entre(t, 3, 3.6, 0.13);
      h.torso.y = 0.1 * trota * s;
    },
  },
  limpia: {
    dura: 4,
    mueve(h, t) {
      const c = cos(t * 5);
      const s = sin(t * 5);
      h.brazoDer.x = -1.1 + 0.14 * c;
      h.brazoDer.z = -0.05 + 0.42 * s;
      h.brazoIzq.x = -0.5;
      h.brazoIzq.z = 0.12;
      h.torso.x = 0.14;
      h.torso.y = -0.12 * s;
      h.cabeza.x = 0.2;
      h.cabeza.y = 0.1 * s;
    },
  },
  barre: {
    dura: 5,
    mueve(h, t) {
      const s = sin(t * 3);
      h.torso.x = 0.1;
      h.torso.y = 0.3 * s;
      h.brazoIzq.x = -0.42 + 0.16 * cos(t * 3);
      h.brazoIzq.z = 0.16 + 0.2 * s;
      h.brazoDer.x = -0.95;
      h.brazoDer.z = -0.62;
      h.cabeza.x = 0.24;
      h.cabeza.y = -0.2 * s;
      cadera(h, 0.03 * s);
    },
  },
  abanica: {
    dura: 2.8,
    mueve(h, t) {
      const k = entre(t, 0, 2.8, 0.3);
      brazos(h, 0, 0.12);
      h.brazoDer.x = -1.95 * k;
      h.brazoDer.z = 0.12 - (0.3 + 0.2 * sin(t * 20)) * k;
      h.torso.x = -0.1 * k;
      h.cabeza.x = -0.12 * k;
      h.cabeza.z = 0.12 * k * sin(t * 2);
    },
  },
  reloj: {
    dura: 3,
    mueve(h, t) {
      const ve = entre(t, 0, 1.6, 0.25);
      const busca = entre(t, 1.7, 3, 0.25);
      brazos(h, 0, 0.12);
      h.brazoDer.x = -1.35 * ve;
      h.brazoDer.z = 0.12 - 0.62 * ve;
      h.cabeza.x = 0.34 * ve;
      h.cabeza.y = -0.2 * ve + 0.7 * busca * sin((t - 1.7) * 4.8);
    },
  },
  espalda: {
    dura: 3.2,
    mueve(h, t) {
      const k = entre(t, 0, 3.2, 0.5);
      brazos(h, 0.5 * k, 0.12 - 0.3 * k);
      h.torso.x = -0.22 * k;
      h.torso.z = 0.08 * k * sin(t * 2.4);
      h.cabeza.x = -0.18 * k;
    },
  },
  brinca: {
    dura: 1.7,
    mueve(h, t) {
      const k = entre(t, 0, 1.7, 0.12);
      const brinco = abs(sin((t / 0.42) * PI)) * k;
      h.alto = 0.16 * brinco;
      h.aplasta = 0.09 * k * (1 - brinco);
      brazos(h, 0, 0.12 + 1.3 * brinco);
      piernas(h, 0.22 * brinco);
      h.cabeza.z = 0.1 * k * sin(t * 7.5);
    },
  },
  atareada: {
    dura: 4,
    mueve(h, t) {
      const s = sin(t * 6);
      const alza = entre(t, 2.6, 3.8, 0.3);
      brazos(h, -1.05, -0.24);
      h.brazoIzq.x += 0.2 * s;
      h.brazoDer.x -= 0.2 * s;
      h.cabeza.x = 0.26 * (1 - alza);
      h.cabeza.z = 0.16 * alza;
      h.torso.y = 0.05 * s;
      cadera(h, 0.02 * sin(t * 3));
    },
  },
  cruzado: {
    dura: 7,
    mueve(h, t) {
      const aire = sin(t * 1.7);
      brazos(h, -1.2, -0.72);
      h.brazoIzq.x = -1.38;
      h.torso.x = -0.04;
      h.cabeza.x = 0.06;
      h.aplasta = -0.012 * aire;
      cadera(h, 0.025 * sin(t * 0.8));
    },
  },
  gallo: {
    dura: 2.2,
    mueve(h, t) {
      const canta = entre(t, 0.9, 2.2, 0.2);
      const ala = abs(sin(t * 9)) * entre(t, 0, 2.2, 0.15);
      brazos(h, 0.3, 0.25 + 1.15 * ala);
      h.torso.x = 0.2 * (1 - canta) - 0.14 * canta;
      h.cabeza.x = 0.15 * sin(t * 12) * (1 - canta) - 0.42 * canta;
      h.alto = 0.06 * ala * canta;
    },
  },
  acaricia: {
    dura: 1.7,
    mueve(h, t) {
      const k = entre(t, 0, 1.7, 0.3);
      h.torso.x = 0.55 * k;
      h.aplasta = 0.1 * k;
      h.cabeza.x = -0.05 * k;
      h.brazoDer.x = (-1.25 + 0.16 * sin(t * 11)) * k;
      h.brazoDer.z = 0.1 - 0.2 * k;
      h.brazoIzq.x = -0.35 * k;
      h.brazoIzq.z = -0.1;
    },
  },
} satisfies Record<string, { dura: number; mueve: (h: Huesos, t: number) => void }>;
export type Gesto = keyof typeof GESTOS;
