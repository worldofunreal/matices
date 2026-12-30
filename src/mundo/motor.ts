// The walking world: the child's character walks over the map and around its walls, in map pixels, and the camera
// follows. tres/vista.ts draws it in 3D from what is worked out here. HTML over the canvas (door signs, speech) is
// placed here every frame from its world point. The rules (doors, hours, situations) live in pantallas/Mundo.tsx.
import type { Hora } from "../datos/guardado";
import type { Apariencia, Direccion } from "../personaje/apariencia";
import type { Pose } from "../tres/figura.ts";
import { GESTOS, type Gesto } from "../tres/gestos.ts";
import { trajeDe } from "../tres/traje.ts";
import { DISTANCIAS, MIRADA, TOPES, Vista, type Particula } from "../tres/vista.ts";
import { TILE, celdaDe, libre, libreCerca, rutaA, visible, type Mapa, type Punto, type Puerta } from "./mapa";

const VELOCIDAD = 90; // game pixels per second
const CORRER = 165; // running
const PASO_MS = 140; // time per walking frame
const PAUSA_MS = 60; // time between frames while the world stands still under a card
const ESCENA_MS = 30; // and under a scene, where whoever speaks still moves
const HABITOS: Gesto[] = ["mira", "tararea", "piedrita", "estira"]; // what the character does when left standing
const ESPERA_HABITO = 5; // seconds still before the first one
const CADA_HABITO = 8; // and from each one to the next
const ZOOM_MAX = DISTANCIAS.length; // the closest the child can zoom, in whole steps
const GIRO_POR_PIXEL = 0.006; // how much the view turns as the finger drags
const ARRASTRE = 8; // screen pixels a finger moves before a tap becomes a drag
const PIE = { media: 10, alto: 12 }; // the feet box is 20 × 12 px, its bottom edge at the feet
const ANGULO: Record<Direccion, number> = { abajo: 0, der: Math.PI / 2, arriba: Math.PI, izq: -Math.PI / 2 };
const HACIA: Record<Direccion, [number, number]> = { abajo: [0, 1], arriba: [0, -1], izq: [-1, 0], der: [1, 0] };
const FLECHAS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
// The zoom the child picked stays while they walk from place to place.
let zoomElegido = 2;

export type AccionPersonaje = "brincar" | "golpear_1" | "golpear_2" | "patada_remate" | "golpear" | "patear";
const GOLPES: Record<Exclude<AccionPersonaje, "brincar">, Gesto> = { golpear_1: "golpe_der", golpear_2: "golpe_izq", patada_remate: "patada", golpear: "golpe_der", patear: "patada" };

export interface ResultadoAccion {
  accion: AccionPersonaje;
  combo_paso: number; // 0: salto, 1: golpe 1, 2: golpe 2, 3: patada remate
  objetivo: string | null;
  tipo_objetivo: "npc" | "fauna" | "objeto" | "muro" | "nada";
  distancia: number | null;
  x: number;
  y: number;
  es_caida?: boolean;
}

export interface OpcionesMotor {
  marco: HTMLElement; // the canvas of the 3D world goes in here
  mapa: Mapa;
  x: number;
  y: number;
  dir: Direccion;
  apariencia: Apariencia;
  hora: Hora;
  alCuadro: () => void; // after every frame, for the rules
  alTocar: (cx: number, cy: number) => void; // a tap on the screen, not the end of a drag
  vigila: (p: Punto) => boolean; // who turns to face the child right now (vigilancia.ts)
}

export class Motor {
  x: number;
  y: number;
  dir: Direccion;
  moviendo = false;
  pausado = false;
  corriendo = false; // the run button; Shift also runs while held
  corriendoSostenido = false; // continuous run while holding tap/click
  correrAlDestino = false; // double-tap run to destination
  guia: { x: number; y: number } | null = null;
  private o: OpcionesMotor;
  private vista: Vista;
  private canvas: HTMLCanvasElement;
  private ruta: { x: number; y: number }[] = [];
  private alLlegar: (() => void) | null = null;
  private teclas = new Set<string>();
  private zoomObjetivo = zoomElegido;
  private distancia = DISTANCIAS[zoomElegido - 1];
  private mirada = { ...MIRADA }; // where the camera looks from
  private miradaObjetivo = { ...MIRADA }; // where the child turned it to
  private angulo: number; // where the character faces, in any direction
  private rumbo: number; // where they are turning to
  private marcha = 0; // 0 standing, 1 walking, up to 1.3 running; it eases in and out
  private puntosVistos: Punto[];
  private entidadHover: Punto | null = null;
  private ultimoHover: Punto | null = null;
  private hoverAlfa = 0;
  private tPaso = 0;
  private tiempo = 0;
  private ultimo = 0;
  private raf = 0;
  private arrastre: { id: number; x: number; y: number; giro: number; alto: number; movio: boolean } | null = null;
  private temporizadorHold = 0;
  private destinoSostenido: { x: number; y: number } | null = null;
  private ultimoTap = 0;
  private ultimoTapX = 0;
  private ultimoTapY = 0;
  private ondas: { x: number; y: number; t0: number }[] = [];
  private rutaGuia: { tx: number; ty: number }[] = [];
  private celdaGuiaCalculada = { tx: -1, ty: -1, metaX: -1, metaY: -1 };
  private particulasPolvo: { x: number; y: number; t0: number; r: number }[] = [];
  private destellosGuia: { x: number; y: number; t0: number; dy: number }[] = [];
  private tUltimoPolvo = 0;
  private tUltimoDestello = 0;
  private acumulado = 0; // wheel movement not yet turned into a zoom step
  private shift = false;
  private accionActiva: { tipo: AccionPersonaje; gesto: Gesto; t0: number; duracion: number } | null = null;
  private saltos = 0;
  private actos = new Map<Punto | "yo", { gesto: Gesto; t0: number; segundos: number }>(); // what someone does for a while (actuar)
  private habitos: Gesto[];
  private quietoDesde = 0;
  private deFrente = 0; // 1 while the character turns to the camera to be seen, 0 facing where they walk
  private conGente = false; // stopped, but under a scene: the people still move
  private calma = matchMedia("(prefers-reduced-motion: reduce)").matches; // no habits, no gestures, no somersaults
  private saltoDemostracion = false;
  private pasoCombo = 0; // 0: golpe 1, 1: golpe 2, 2: patada remate
  private tUltimoAtaque = 0;
  private hitFlashes = new Map<string, number>(); // entity name -> expire timestamp
  private sacudidas = new Map<string, { t0: number; duracion: number; dx: number; dy: number }>();
  private chispasHit: { x: number; y: number; t0: number; duracion: number; color: string; vx: number; vy: number; r: number }[] = [];
  private polvoAterrizaje: { x: number; y: number; t0: number; duracion: number; vx: number; r: number }[] = [];
  alCaerSalto: ((res: ResultadoAccion) => void) | null = null;

  constructor(o: OpcionesMotor) {
    this.o = o;
    this.vista = new Vista(o.mapa, o.hora, trajeDe(o.apariencia));
    this.habitos = o.apariencia.extras.includes("mochila") ? ["mochila", ...HABITOS] : HABITOS;
    this.canvas = this.vista.canvas;
    this.puntosVistos = o.mapa.puntos;
    this.angulo = this.rumbo = ANGULO[o.dir];
    this.x = o.x;
    this.y = o.y;
    this.dir = o.dir;
    this.salirDelMuro();
  }

  // Something solid took the floor the child stands on: they go to the nearest free tile.
  private salirDelMuro() {
    if (!this.bloquea(this.x, this.y)) return;
    const c = libreCerca(this.o.mapa, Math.floor(this.x / TILE), Math.floor((this.y - PIE.alto / 2) / TILE));
    if (!c) return;
    this.x = c.tx * TILE + TILE / 2;
    this.y = c.ty * TILE + TILE;
  }

  // Running right now: moving with the run button on, Shift held, tap-and-hold or double-tap.
  get rapido() {
    return this.moviendo && (this.corriendo || this.shift || this.corriendoSostenido || this.correrAlDestino);
  }

  private generarHitSparks(cx: number, cy: number, dx: number, dy: number) {
    const colores = ["#ffffff", "#ffeb3b", "#ff9800", "#ff5722"];
    for (let i = 0; i < 7; i++) {
      const angulo = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.8;
      const rap = 45 + Math.random() * 65;
      this.chispasHit.push({
        x: cx,
        y: cy,
        t0: this.tiempo,
        duracion: 220 + Math.random() * 100,
        color: colores[Math.floor(Math.random() * colores.length)],
        vx: Math.cos(angulo) * rap,
        vy: Math.sin(angulo) * rap,
        r: 1.5 + Math.random() * 2,
      });
    }
  }

  private generarPolvoAterrizaje(cx: number, cy: number) {
    for (let i = 0; i < 3; i++) {
      const vxIzq = -(22 + i * 14 + Math.random() * 8);
      const vxDer = +(22 + i * 14 + Math.random() * 8);
      this.polvoAterrizaje.push({
        x: cx - 4,
        y: cy + (Math.random() * 2 - 1),
        t0: this.tiempo,
        duracion: 320 + i * 40,
        vx: vxIzq,
        r: 3 + i * 1.5,
      });
      this.polvoAterrizaje.push({
        x: cx + 4,
        y: cy + (Math.random() * 2 - 1),
        t0: this.tiempo,
        duracion: 320 + i * 40,
        vx: vxDer,
        r: 3 + i * 1.5,
      });
    }
  }

  // Unified attack action with chaining combos: Golpe 1 -> Golpe 2 -> Patada Remate
  atacar(): ResultadoAccion {
    const ahora = this.tiempo;
    if (ahora - this.tUltimoAtaque < 480) {
      this.pasoCombo = (this.pasoCombo + 1) % 3;
    } else {
      this.pasoCombo = 0;
    }
    this.tUltimoAtaque = ahora;

    const tipos: AccionPersonaje[] = ["golpear_1", "golpear_2", "patada_remate"];
    const tipo = tipos[this.pasoCombo];
    return this.ejecutarAccion(tipo);
  }

  // Executes a physical character action (jump or combo step), detects front target, and records analytical outcome
  ejecutarAccion(tipo: AccionPersonaje): ResultadoAccion {
    const configAccion: Record<AccionPersonaje, { duracion: number; alcance: number; lunge: number; paso: number }> = {
      brincar: { duracion: 360, alcance: 34, lunge: 0, paso: 0 },
      golpear_1: { duracion: 220, alcance: 36, lunge: 7, paso: 1 },
      golpear_2: { duracion: 240, alcance: 40, lunge: 9, paso: 2 },
      patada_remate: { duracion: 300, alcance: 52, lunge: 14, paso: 3 },
      golpear: { duracion: 220, alcance: 36, lunge: 7, paso: 1 },
      patear: { duracion: 300, alcance: 52, lunge: 14, paso: 3 },
    };
    const cfg = configAccion[tipo] ?? configAccion.golpear_1;
    // On the move the jump is a somersault; standing, one opens up and the next one spins.
    const salto = this.calma || this.saltoDemostracion ? "salto" : this.moviendo ? "mortal" : this.saltos++ % 2 ? "salto_vuelta" : "salto";
    this.accionActiva = { tipo, gesto: tipo === "brincar" ? salto : GOLPES[tipo], t0: this.tiempo, duracion: cfg.duracion };

    const [dx, dy] = HACIA[this.dir];
    const centroX = this.x + (tipo === "brincar" ? 0 : dx * (cfg.alcance / 2));
    const centroY = this.y + (tipo === "brincar" ? 0 : dy * (cfg.alcance / 2));

    let objetivoPunto: Punto | null = null;
    let menorDist = Infinity;

    // Search for entities in front (or nearby if jump)
    for (const p of this.o.mapa.puntos) {
      if (!visible(p, this.o.hora)) continue;
      const d = Math.hypot(p.x - centroX, p.y - centroY);
      if (d <= cfg.alcance && d < menorDist) {
        menorDist = d;
        objetivoPunto = p;
      }
    }

    // Check if hitting a solid wall/obstacle in front
    const celdaFrente = celdaDe(this.x + dx * TILE, this.y + dy * TILE - PIE.alto / 2);
    const esMuro = !libre(this.o.mapa, celdaFrente.tx, celdaFrente.ty);

    if (objetivoPunto) {
      // Elastic shake + Hit Flash on the entity!
      this.sacudidas.set(objetivoPunto.nombre, {
        t0: this.tiempo,
        duracion: 220,
        dx: dx * (cfg.paso === 3 ? 5 : 3),
        dy: dy * (cfg.paso === 3 ? 5 : 3),
      });
      this.hitFlashes.set(objetivoPunto.nombre, this.tiempo + 90);
      this.generarHitSparks(objetivoPunto.x, objetivoPunto.y - 18, dx, dy);
    } else if (esMuro && tipo !== "brincar") {
      this.generarHitSparks(this.x + dx * 22, this.y + dy * 22 - 16, -dx, -dy);
    } else if (tipo === "brincar") {
      // Dust puff on jump launch
      this.particulasPolvo.push({ x: this.x - 4, y: this.y, t0: this.tiempo, r: 3 });
      this.particulasPolvo.push({ x: this.x + 4, y: this.y, t0: this.tiempo, r: 3 });
    }

    return {
      accion: tipo,
      combo_paso: cfg.paso,
      objetivo: objetivoPunto?.nombre ?? (esMuro ? "muro" : null),
      tipo_objetivo: objetivoPunto?.tipo ?? (esMuro ? "muro" : "nada"),
      distancia: menorDist < Infinity ? Math.round(menorDist) : null,
      x: Math.round(this.x),
      y: Math.round(this.y),
    };
  }

  // Evaluates ground pound / offensive landing impact on nearby entities
  evaluarImpactoCaida(): ResultadoAccion | null {
    this.generarPolvoAterrizaje(this.x, this.y);

    const radioImpacto = 38;
    let objetivoPunto: Punto | null = null;
    let menorDist = Infinity;

    for (const p of this.o.mapa.puntos) {
      if (!visible(p, this.o.hora)) continue;
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      if (d <= radioImpacto && d < menorDist) {
        menorDist = d;
        objetivoPunto = p;
      }
    }

    if (objetivoPunto) {
      this.sacudidas.set(objetivoPunto.nombre, {
        t0: this.tiempo,
        duracion: 240,
        dx: (Math.random() - 0.5) * 6,
        dy: 4,
      });
      this.hitFlashes.set(objetivoPunto.nombre, this.tiempo + 90);
      this.generarHitSparks(objetivoPunto.x, objetivoPunto.y - 12, 0, 1);
      return {
        accion: "brincar",
        combo_paso: 0,
        objetivo: objetivoPunto.nombre,
        tipo_objetivo: objetivoPunto.tipo,
        distancia: Math.round(menorDist),
        x: Math.round(this.x),
        y: Math.round(this.y),
        es_caida: true,
      };
    }
    return null;
  }

  // `demostracion`: the game shows the jump by itself, so its landing is not the child's action.
  brincar(demostracion = false): ResultadoAccion {
    this.saltoDemostracion = demostracion;
    return this.ejecutarAccion("brincar");
  }

  // Someone does something for a while: "yo" is the child's character and the others go by their point or their name on
  // the map. By the clock of the page, as a scene can start before the first frame.
  actuar(quien: Punto | string, gesto: Gesto, segundos: number = GESTOS[gesto].dura) {
    const p = typeof quien === "string" && quien !== "yo" ? this.o.mapa.puntos.find((x) => x.nombre === quien && visible(x, this.o.hora)) : (quien as Punto | "yo");
    if (p && !this.calma) this.actos.set(p, { gesto, t0: performance.now(), segundos });
  }

  private actoDe(quien: Punto | "yo"): Pose["gesto"] {
    const a = this.actos.get(quien);
    if (!a) return null;
    const t = Math.max(0, this.tiempo - a.t0) / 1000;
    if (t < a.segundos) return { cual: a.gesto, t };
    this.actos.delete(quien);
    return null;
  }

  // What the child's character does besides walking: the jump or the blow of now, what the story asks of them, or a
  // small habit after a while standing still.
  private loSuyo(): Pose["gesto"] {
    const a = this.accionActiva;
    if (a) return { cual: a.gesto, t: ((this.tiempo - a.t0) / a.duracion) * GESTOS[a.gesto].dura };
    const acto = this.actoDe("yo");
    const quieto = (this.tiempo - this.quietoDesde) / 1000 - ESPERA_HABITO;
    if (acto || this.calma || quieto < 0) return acto;
    const cual = this.habitos[Math.floor(quieto / CADA_HABITO) % this.habitos.length];
    const t = quieto % CADA_HABITO;
    return t < GESTOS[cual].dura ? { cual, t } : null;
  }

  golpear(): ResultadoAccion {
    return this.atacar();
  }

  patear(): ResultadoAccion {
    return this.atacar();
  }

  iniciar() {
    this.o.marco.append(this.canvas);
    this.medir();
    addEventListener("resize", this.medir);
    addEventListener("keydown", this.teclaBajar);
    addEventListener("keyup", this.teclaSubir);
    addEventListener("blur", this.soltarTeclas);
    addEventListener("pointermove", this.mover);
    addEventListener("pointerup", this.soltar);
    addEventListener("pointercancel", this.cancelar);
    this.canvas.addEventListener("pointerdown", this.bajar);
    this.canvas.addEventListener("pointerleave", this.alSalirPuntero);
    this.canvas.addEventListener("wheel", this.rueda, { passive: false });
    this.ultimo = this.quietoDesde = performance.now();
    const cuadro = (t: number) => {
      this.raf = requestAnimationFrame(cuadro);
      if (this.pausado && t - this.ultimo < (this.conGente ? ESCENA_MS : PAUSA_MS)) return; // still under a scene or a card: fewer frames are enough
      const dt = Math.min(0.05, (t - this.ultimo) / 1000);
      if (!this.pausado) this.vista.calibrar(t - this.ultimo);
      this.ultimo = t;
      this.tiempo = t;
      this.actualizar(dt);
      this.dibujar(dt);
      this.o.alCuadro();
    };
    this.raf = requestAnimationFrame(cuadro);
  }

  detener() {
    clearTimeout(this.temporizadorHold);
    cancelAnimationFrame(this.raf);
    removeEventListener("resize", this.medir);
    removeEventListener("keydown", this.teclaBajar);
    removeEventListener("keyup", this.teclaSubir);
    removeEventListener("blur", this.soltarTeclas);
    removeEventListener("pointermove", this.mover);
    removeEventListener("pointerup", this.soltar);
    removeEventListener("pointercancel", this.cancelar);
    this.canvas.removeEventListener("pointerdown", this.bajar);
    this.canvas.removeEventListener("pointerleave", this.alSalirPuntero);
    this.canvas.removeEventListener("wheel", this.rueda);
    this.canvas.style.cursor = "default";
    this.vista.soltar();
  }

  private medir = () => this.vista.medir();

  private teclaBajar = (e: KeyboardEvent) => {
    if (e.key === "Shift") this.shift = true;
    if (!FLECHAS[e.code]) return;
    e.preventDefault();
    if (e.repeat && !this.teclas.has(e.code)) return; // stopped (parar) with the key held: only a new press walks
    this.teclas.add(e.code);
  };

  private teclaSubir = (e: KeyboardEvent) => {
    if (e.key === "Shift") this.shift = false;
    this.teclas.delete(e.code);
  };

  private soltarTeclas = () => {
    this.teclas.clear();
    this.shift = false;
  };

  // The zoom buttons and the wheel change the zoom smoothly towards the next whole step.
  acercar() {
    this.fijarZoom(Math.round(this.zoomObjetivo) + 1);
  }

  alejar() {
    this.fijarZoom(Math.round(this.zoomObjetivo) - 1);
  }

  // The camera goes back behind the character.
  centrar() {
    this.miradaObjetivo = { ...MIRADA };
  }

  private fijarZoom(nuevo: number) {
    const n = Math.min(ZOOM_MAX, Math.max(1, nuevo));
    if (n === this.zoomObjetivo) return;
    this.zoomObjetivo = n;
    zoomElegido = n;
  }

  // A tap walks or acts (see Mundo.tsx). Holding runs towards the pointer; a drag turns the camera around the child.
  private bajar = (e: PointerEvent) => {
    clearTimeout(this.temporizadorHold);
    this.arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY, giro: this.miradaObjetivo.giro, alto: this.miradaObjetivo.alto, movio: false };
    this.temporizadorHold = window.setTimeout(() => {
      const a = this.arrastre;
      if (!a || a.id !== e.pointerId || a.movio || this.pausado) return;
      this.corriendoSostenido = true;
      const p = this.aMundo(e.clientX, e.clientY);
      this.destinoSostenido = p;
      this.caminarA(p.x, p.y);
    }, 220);
  };

  private mover = (e: PointerEvent) => {
    const a = this.arrastre;
    if (!a || a.id !== e.pointerId) {
      this.actualizarHover(e.clientX, e.clientY);
      return;
    }
    if (this.corriendoSostenido) {
      // A new tile under the finger plans a new walk, the same as a tap does.
      const antes = this.destinoSostenido;
      const nuevo = this.aMundo(e.clientX, e.clientY);
      this.destinoSostenido = nuevo;
      const otraCelda = !antes || Math.floor(antes.x / TILE) !== Math.floor(nuevo.x / TILE) || Math.floor(antes.y / TILE) !== Math.floor(nuevo.y / TILE);
      if (otraCelda) this.caminarA(nuevo.x, nuevo.y);
      return;
    }
    const dx = e.clientX - a.x;
    const dy = e.clientY - a.y;
    if (!a.movio) {
      if (Math.hypot(dx, dy) <= ARRASTRE) return;
      clearTimeout(this.temporizadorHold);
      a.movio = true;
      this.entidadHover = null;
      this.canvas.style.cursor = "default";
    }
    const entre = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
    this.miradaObjetivo = { giro: entre(a.giro - dx * GIRO_POR_PIXEL, -TOPES.giro, TOPES.giro), alto: entre(a.alto + dy * GIRO_POR_PIXEL, TOPES.bajo, TOPES.sobre) };
  };

  private actualizarHover(cx: number, cy: number) {
    if (this.arrastre?.movio || this.pausado) {
      if (this.entidadHover) {
        this.entidadHover = null;
        this.canvas.style.cursor = "default";
      }
      return;
    }
    const pt = this.puntoEn(cx, cy);
    if (pt) {
      this.entidadHover = pt;
      this.ultimoHover = pt;
      this.canvas.style.cursor = "pointer";
      return;
    }
    const puerta = this.puertaEn(cx, cy);
    if (puerta) {
      this.entidadHover = null;
      this.canvas.style.cursor = "pointer";
      return;
    }
    this.entidadHover = null;
    this.canvas.style.cursor = "default";
  }

  private alSalirPuntero = () => {
    this.entidadHover = null;
    this.canvas.style.cursor = "default";
  };

  private soltar = (e: PointerEvent) => {
    const a = this.arrastre;
    clearTimeout(this.temporizadorHold);
    if (!a || a.id !== e.pointerId) return;
    this.arrastre = null;
    if (this.corriendoSostenido) {
      this.corriendoSostenido = false;
      this.destinoSostenido = null;
      this.parar();
      return;
    }
    if (a.movio) return;
    const ahora = performance.now();
    const dobleTap = ahora - this.ultimoTap < 320 && Math.hypot(e.clientX - this.ultimoTapX, e.clientY - this.ultimoTapY) < 36;
    this.ultimoTap = ahora;
    this.ultimoTapX = e.clientX;
    this.ultimoTapY = e.clientY;
    this.correrAlDestino = dobleTap;
    const { x, y } = this.aMundo(e.clientX, e.clientY);
    this.ondas.push({ x, y, t0: this.tiempo });
    this.o.alTocar(e.clientX, e.clientY);
  };

  private cancelar = () => {
    clearTimeout(this.temporizadorHold);
    if (this.corriendoSostenido) this.ruta = []; // the hold's walk stops with the gesture
    this.corriendoSostenido = false;
    this.destinoSostenido = null;
    this.arrastre = null;
  };

  // Mouse wheel or trackpad: a few small movements make one step.
  private rueda = (e: WheelEvent) => {
    e.preventDefault();
    this.acumulado += e.deltaY;
    if (Math.abs(this.acumulado) < 80) return;
    if (this.acumulado < 0) this.acercar();
    else this.alejar();
    this.acumulado = 0;
  };

  // The thing under a tap, if it is an object, a person or an animal. The nearest one wins.
  puntoEn(cx: number, cy: number): Punto | null {
    return this.vista.puntoEn(cx, cy);
  }

  puertaEn(cx: number, cy: number): Puerta | null {
    const { x, y } = this.aMundo(cx, cy);
    for (const p of this.o.mapa.puertas) {
      if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return p;
    }
    return null;
  }

  // A tap on the floor: walk there.
  tocarSuelo(cx: number, cy: number) {
    const { x, y } = this.aMundo(cx, cy);
    this.caminarA(x, y);
  }

  // Walks to a point, turns to it and does what the child asked for (the tile below an object, or beside a person).
  irA(p: { x: number; y: number }, accion: () => void) {
    const llega = () => {
      this.encarar(p.x - this.x, p.y - this.y);
      accion();
    };
    this.caminarA(p.x, p.y + TILE / 2);
    if (this.ruta.length) this.alLlegar = llega;
    else llega();
  }

  private encarar(dx: number, dy: number) {
    this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "der" : "izq") : dy > 0 ? "abajo" : "arriba";
    this.rumbo = Math.atan2(dx, dy);
  }

  // Stops where it is (someone speaks to the child); the next tap or key walks again.
  parar() {
    this.ruta = [];
    this.alLlegar = null;
    this.correrAlDestino = false;
    this.corriendoSostenido = false;
    this.destinoSostenido = null;
    this.teclas.clear();
  }

  // `conGente`: under a scene, where the people of the world are still seen.
  pausar(pausa: boolean, conGente = false) {
    this.pausado = pausa;
    this.conGente = conGente;
    if (pausa) {
      clearTimeout(this.temporizadorHold);
      this.corriendoSostenido = false;
      this.destinoSostenido = null;
      this.correrAlDestino = false;
      this.ruta = [];
      this.alLlegar = null;
      this.teclas.clear();
    }
  }

  private caminarA(x: number, y: number) {
    this.alLlegar = null;
    this.ruta = [];
    const destino = libreCerca(this.o.mapa, Math.floor(x / TILE), Math.floor(y / TILE));
    if (!destino) return;
    const origen = celdaDe(this.x, this.y - PIE.alto / 2);
    this.ruta = rutaA(this.o.mapa, origen, destino).map((c) => ({ x: c.tx * TILE + TILE / 2, y: c.ty * TILE + TILE / 2 }));
  }

  // Screen point (CSS pixels) → the floor there, in map pixels.
  private aMundo(cx: number, cy: number) {
    return this.vista.aMundo(cx, cy);
  }

  private velocidadDeRuta(): [number, number] {
    while (this.ruta.length && Math.hypot(this.ruta[0].x - this.x, this.ruta[0].y - this.y) < 3) this.ruta.shift();
    const p = this.ruta[0];
    if (!p) {
      const accion = this.alLlegar;
      this.alLlegar = null;
      this.correrAlDestino = false;
      accion?.();
      return [0, 0];
    }
    const d = Math.hypot(p.x - this.x, p.y - this.y);
    const v = this.corriendo || this.shift || this.corriendoSostenido || this.correrAlDestino ? CORRER : VELOCIDAD;
    return [((p.x - this.x) / d) * v, ((p.y - this.y) / d) * v];
  }

  private actualizar(dt: number) {
    if (this.puntosVistos !== this.o.mapa.puntos) {
      this.puntosVistos = this.o.mapa.puntos;
      this.vista.acomodar();
      this.salirDelMuro();
    }
    let vx = 0;
    let vy = 0;
    if (!this.pausado) {
      if (this.corriendoSostenido) {
        // The walk planned when the hold started or the finger moved to another tile.
        [vx, vy] = this.velocidadDeRuta();
      } else {
        for (const t of this.teclas) {
          vx += FLECHAS[t][0];
          vy += FLECHAS[t][1];
        }
        if (vx || vy) {
          // "Up" is away from the camera, wherever it is turned to.
          const [c, d] = [Math.cos(this.mirada.giro), Math.sin(this.mirada.giro)];
          [vx, vy] = [vx * c + vy * d, vy * c - vx * d];
          this.ruta = [];
          this.alLlegar = null;
          const n = Math.hypot(vx, vy);
          const v = this.corriendo || this.shift ? CORRER : VELOCIDAD;
          vx = (vx / n) * v;
          vy = (vy / n) * v;
        } else [vx, vy] = this.velocidadDeRuta();
      }
    }
    const x0 = this.x;
    const y0 = this.y;
    // Each axis is tried on its own, so the walker slides along a wall instead of stopping dead.
    if (vx && !this.bloquea(this.x + vx * dt, this.y)) this.x += vx * dt;
    if (vy && !this.bloquea(this.x, this.y + vy * dt)) this.y += vy * dt;
    this.moviendo = this.x !== x0 || this.y !== y0;
    if (vx || vy) this.encarar(vx, vy);
    const giro = this.rumbo - this.angulo;
    this.angulo += Math.atan2(Math.sin(giro), Math.cos(giro)) * (1 - Math.exp(-dt * 14)); // the short way around
    // Running plays the same steps faster.
    if (this.moviendo) this.tPaso += dt * 1000 * (Math.hypot(vx, vy) / VELOCIDAD);
    if (this.moviendo) this.actos.delete("yo");
    if (this.moviendo || this.pausado || this.accionActiva || this.actos.has("yo")) this.quietoDesde = this.tiempo;
    const meta = this.moviendo ? (this.rapido ? 1.3 : 0.8) : 0;
    this.marcha += (meta - this.marcha) * (1 - Math.exp(-dt * 12));
    if (!meta && this.marcha < 0.02) this.marcha = 0;
    const camara = 1 - Math.exp(-dt * 14);
    this.mirada.giro += (this.miradaObjetivo.giro - this.mirada.giro) * camara;
    this.mirada.alto += (this.miradaObjetivo.alto - this.mirada.alto) * camara;
    this.distancia += (DISTANCIAS[this.zoomObjetivo - 1] - this.distancia) * (1 - Math.exp(-dt * 8));

    // Smooth hover alpha transition
    const objetivoAlfa = this.entidadHover ? 1 : 0;
    this.hoverAlfa += (objetivoAlfa - this.hoverAlfa) * (1 - Math.exp(-dt * 14));
    if (Math.abs(this.hoverAlfa - objetivoAlfa) < 0.005) {
      this.hoverAlfa = objetivoAlfa;
      if (!this.entidadHover) this.ultimoHover = null;
    }

    // Dust puffs when running
    if (this.rapido && this.tiempo - this.tUltimoPolvo > 110) {
      this.tUltimoPolvo = this.tiempo;
      this.particulasPolvo.push({
        x: this.x + (Math.random() * 10 - 5),
        y: this.y + (Math.random() * 4 - 2),
        t0: this.tiempo,
        r: 2 + Math.random() * 2,
      });
    }

    // Sparkles on guided object
    if (this.guia && !this.pausado && this.tiempo - this.tUltimoDestello > 340) {
      this.tUltimoDestello = this.tiempo;
      this.destellosGuia.push({
        x: this.guia.x + (Math.random() * 24 - 12),
        y: this.guia.y - 12 + (Math.random() * 16 - 8),
        t0: this.tiempo,
        dy: 10 + Math.random() * 10,
      });
    }

    // Refresh guide route when character or guide changes tile
    if (this.guia) {
      const tx = Math.floor(this.x / TILE);
      const ty = Math.floor((this.y - PIE.alto / 2) / TILE);
      const gx = Math.round(this.guia.x);
      const gy = Math.round(this.guia.y);
      if (tx !== this.celdaGuiaCalculada.tx || ty !== this.celdaGuiaCalculada.ty || gx !== this.celdaGuiaCalculada.metaX || gy !== this.celdaGuiaCalculada.metaY) {
        this.celdaGuiaCalculada = { tx, ty, metaX: gx, metaY: gy };
        const origen = celdaDe(this.x, this.y - PIE.alto / 2);
        const meta = libreCerca(this.o.mapa, Math.floor(this.guia.x / TILE), Math.floor(this.guia.y / TILE));
        this.rutaGuia = meta ? rutaA(this.o.mapa, origen, meta) : [];
      }
    } else {
      this.rutaGuia = [];
    }
  }

  // Whether the feet box at (x, y) touches a blocked tile (outside the map counts as blocked).
  private bloquea(x: number, y: number) {
    const m = this.o.mapa;
    for (let ty = Math.floor((y - PIE.alto) / TILE); ty <= Math.floor((y - 0.01) / TILE); ty++)
      for (let tx = Math.floor((x - PIE.media) / TILE); tx <= Math.floor((x + PIE.media - 0.01) / TILE); tx++) if (!libre(m, tx, ty)) return true;
    return false;
  }

  private dibujar(dt = 0.016) {
    const t = this.tiempo;
    const particulas: Particula[] = [];

    // Halos on the floor: under the goal, under what the pointer is on, and where the child tapped.
    const halos: { x: number; y: number; r: number; fuerza: number }[] = [];
    if (this.guia && !this.pausado) halos.push({ x: this.guia.x, y: this.guia.y, r: 0.62 + 0.08 * Math.sin(t / 450), fuerza: 1 });
    if (this.ultimoHover && this.hoverAlfa > 0.01 && !this.pausado) {
      const p = this.ultimoHover;
      if (!this.guia || Math.hypot(p.x - this.guia.x, p.y - this.guia.y) >= 4) halos.push({ x: p.x, y: p.y, r: 0.55, fuerza: this.hoverAlfa });
    }
    this.ondas = this.ondas.filter((o) => t - o.t0 < 350);
    for (const o of this.ondas) {
      const prog = (t - o.t0) / 350;
      halos.push({ x: o.x, y: o.y, r: 0.15 + 0.5 * prog, fuerza: 1 - prog });
    }

    // Guide path dots on the floor (only when not immediately next to the goal)
    const distGuia = this.guia ? Math.hypot(this.guia.x - this.x, this.guia.y - this.y) : 0;
    if (this.rutaGuia.length > 1 && !this.pausado && distGuia > 110)
      for (let i = 0; i < Math.min(50, this.rutaGuia.length - 1); i++) {
        const c = this.rutaGuia[i];
        particulas.push({ x: c.tx * TILE + TILE / 2, y: c.ty * TILE + TILE / 2, alto: 0.05, r: 0.17 + 0.06 * Math.sin(t / 260 - i * 0.7), color: "#f2c14e", plana: true });
      }
    this.destellosGuia = this.destellosGuia.filter((d) => t - d.t0 < 700);
    for (const d of this.destellosGuia) {
      const prog = (t - d.t0) / 700;
      particulas.push({ x: d.x, y: d.y, alto: 0.3 + prog * (d.dy / 14), r: 0.1 * (1 - prog), color: "#ffe08a" });
    }

    // Dust: behind running feet, and around them on landing.
    this.particulasPolvo = this.particulasPolvo.filter((p) => t - p.t0 < 250);
    for (const p of this.particulasPolvo) {
      const prog = (t - p.t0) / 250;
      particulas.push({ x: p.x, y: p.y - 6, alto: 0.08 + prog * 0.2, r: (p.r / 18) * (1 - prog * 0.7), color: "#e8dfd3" });
    }
    this.polvoAterrizaje = this.polvoAterrizaje.filter((p) => t - p.t0 < p.duracion);
    for (const p of this.polvoAterrizaje) {
      const prog = (t - p.t0) / p.duracion;
      particulas.push({ x: p.x + (p.vx * (t - p.t0)) / 1000, y: p.y - 6, alto: 0.08 + Math.sin(prog * Math.PI) * 0.16, r: (p.r / 18) * (1 - prog * 0.8), color: "#e0d3c1" });
    }
    this.chispasHit = this.chispasHit.filter((s) => t - s.t0 < s.duracion);
    for (const s of this.chispasHit) {
      const dtS = (t - s.t0) / 1000;
      const prog = (t - s.t0) / s.duracion;
      particulas.push({ x: s.x + s.vx * dtS, y: s.y + s.vy * dtS + 14, alto: 0.7 + Math.sin(prog * Math.PI) * 0.35, r: (s.r / 16) * (1 - prog * 0.8), color: s.color });
    }

    // What the action of now does to the character.
    let salto = 0;
    let avanceX = 0;
    let avanceY = 0;
    let ancho = 1;
    let alto = 1;
    if (this.accionActiva) {
      const { tipo, t0, duracion } = this.accionActiva;
      const prog = (t - t0) / duracion;
      if (prog >= 1) {
        this.accionActiva = null;
        if (tipo === "brincar") {
          const resCaida = this.evaluarImpactoCaida();
          if (resCaida && this.alCaerSalto && !this.saltoDemostracion) this.alCaerSalto(resCaida);
        }
      } else if (tipo === "brincar") {
        salto = Math.sin(prog * Math.PI) * 0.85;
        // Crouch before the leap, stretch in the air, and give on touchdown.
        if (prog < 0.16) {
          const f = 1 - prog / 0.16;
          ancho = 1 + f * 0.16;
          alto = 1 - f * 0.18;
        } else if (prog < 0.78) {
          const v = Math.sin(((prog - 0.16) / 0.62) * Math.PI);
          ancho = 1 - v * 0.08;
          alto = 1 + v * 0.1;
        } else {
          const v = Math.sin(((prog - 0.78) / 0.22) * Math.PI);
          ancho = 1 + v * 0.18;
          alto = 1 - v * 0.2;
        }
      } else {
        const patada = tipo === "patada_remate" || tipo === "patear";
        const lunge = Math.sin(prog * Math.PI) * (patada ? 13 : tipo === "golpear_2" ? 9 : 7);
        avanceX = HACIA[this.dir][0] * lunge;
        avanceY = HACIA[this.dir][1] * lunge;
      }
    }

    // Celebrating, or with a small habit, the character turns to the camera to be seen, and back as soon as there is
    // something to do.
    const gesto = this.loSuyo();
    const alFrente = gesto && !this.accionActiva && (gesto.cual === "festeja" || !this.actos.has("yo")) ? 1 : 0;
    this.deFrente += (alFrente - this.deFrente) * (1 - Math.exp(-dt * (alFrente ? 7 : 16)));
    const vuelta = this.mirada.giro - this.angulo;

    for (const [nombre, s] of this.sacudidas) if (t - s.t0 >= s.duracion) this.sacudidas.delete(nombre);
    const golpeado = [...this.hitFlashes].find(([, hasta]) => hasta > t)?.[0];

    this.vista.pintar(
      {
        x: this.x + avanceX,
        y: this.y + avanceY,
        angulo: this.angulo + Math.atan2(Math.sin(vuelta), Math.cos(vuelta)) * this.deFrente,
        pose: { reloj: t / 1000, paso: (this.tPaso / (PASO_MS * 4)) * Math.PI * 2, fuerza: this.marcha, gesto, calma: this.calma },
        salto,
        escala: [ancho, alto],
        camara: { ...this.mirada, distancia: this.distancia },
        halos,
        particulas,
        destello: golpeado ? this.o.mapa.puntos.find((p) => p.nombre === golpeado) ?? null : null,
        sacudida: (p) => {
          const s = this.sacudidas.get(p.nombre);
          if (!s) return null;
          const f = (t - s.t0) / s.duracion;
          const bote = Math.sin(f * Math.PI * 2) * (1 - f) * 0.12;
          return { x: (Math.sin((t - s.t0) / 20) * s.dx * (1 - f)) / TILE, y: 0, ancho: 1 + bote, alto: 1 - bote };
        },
        mira: this.o.vigila,
        gesto: (p) => this.actoDe(p),
      },
      dt,
    );
    this.ponerHtml(this.guia && !this.pausado ? this.flechaGuia(this.guia) : null); // a cover over the world hides the ring; no arrow then
  }

  // HTML over the world: every element with data-mundo-x / data-mundo-y sits on that world point, one with
  // data-mundo-sigue on the feet of the child ("prota"). data-mundo-alto lifts it that many tiles, and
  // data-mundo-sobre puts it over the head of whoever stands there. The ones with data-punta and data-flecha are the
  // edge arrow and its text, and hide when there is no arrow.
  private ponerHtml(flecha: { x: number; y: number; giro: number; tx: number; ty: number } | null) {
    const raiz = this.o.marco.parentElement;
    if (!raiz) return;
    for (const el of raiz.querySelectorAll<HTMLElement>("[data-mundo-x], [data-mundo-sigue]")) {
      const sigue = el.dataset.mundoSigue === "prota" ? this : null;
      const x = sigue?.x ?? Number(el.dataset.mundoX);
      const y = sigue?.y ?? Number(el.dataset.mundoY);
      const alto = el.dataset.mundoSobre !== undefined ? this.vista.altoEn(x, y) + 0.2 : Number(el.dataset.mundoAlto ?? 0);
      this.vista.poner(el, this.vista.proyectar(x, y, alto));
    }
    const texto = raiz.querySelector<HTMLElement>("[data-flecha]");
    const punta = raiz.querySelector<HTMLElement>("[data-punta]");
    if (!texto || !punta) return;
    texto.hidden = !flecha;
    punta.hidden = !flecha;
    if (!flecha) return;
    this.vista.poner(texto, { x: flecha.tx, y: flecha.ty });
    this.vista.poner(punta, flecha);
    punta.style.rotate = `${flecha.giro.toFixed(2)}rad`;
  }

  // When the ring is off screen or under a button, an arrow points at it, so the child always knows where to go.
  // In CSS pixels: where the arrow and its label go (the label a little toward the middle), or null when the ring is in view.
  private flechaGuia(g: { x: number; y: number }) {
    const r = this.canvas.getBoundingClientRect();
    const p = this.vista.proyectar(g.x, g.y);
    const libreEn = (x: number, y: number) => document.elementFromPoint(r.left + x, r.top + y) === this.canvas;
    if (p && p.x >= 0 && p.x <= r.width && p.y >= 0 && p.y <= r.height && libreEn(p.x, p.y)) return null;
    // Toward the ring as seen from the child: across the screen, and up when it is away from the camera.
    const [wx, wy] = [g.x - this.x, g.y - this.y];
    const [c, d] = [Math.cos(this.mirada.giro), Math.sin(this.mirada.giro)];
    const dx = wx * c - wy * d;
    const dy = (wx * d + wy * c) * Math.sin(this.mirada.alto);
    const borde = 32;
    const [cx, cy] = [r.width / 2, r.height / 2];
    // On the edge, toward the ring; where a button sits there, it slides toward the middle until it is clear.
    const lleno = Math.min((cx - borde) / Math.abs(dx || 1e-6), (cy - borde) / Math.abs(dy || 1e-6));
    let t = 1;
    while (t > 0.2 && !libreEn(cx + dx * lleno * t, cy + dy * lleno * t)) t -= 0.04;
    const [px, py] = [dx * lleno * t, dy * lleno * t];
    const k = Math.max(0, 1 - 64 / (Math.hypot(px, py) || 1));
    return { x: cx + px, y: cy + py, giro: Math.atan2(dy, dx), tx: cx + px * k, ty: cy + py * k };
  }
}
