// The world: one place at a time. Walking and running are in mundo/motor.ts; this screen holds
// the rules: doors and their hours with a sign on each one, the bed, the mirror and what a tap says.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import contenido, { type Escena } from "virtual:contenido";
import { cargarMapa, libre, quitarAusentes, visible, refrescarVidaProcedural, type Mapa, type Puerta, type Punto } from "../mundo/mapa";
import { Motor } from "../mundo/motor";
import { esVigilante } from "../mundo/vigilancia";
import { TINTES } from "../lienzo/arte";
import type { Gesto } from "../tres/gestos.ts";
import { elPintor } from "../tres/pintor.ts";
import { estado, cambiarEstado, type Estado } from "../datos/guardado";
import { bloqueo, revisarHora, dormir } from "../datos/dia";
import { primerPaso } from "../datos/progreso";
import { aparienciaEnHistoria, escenaPara, objetivoActual, pistaPaso, quedaAlgoCon, sincronizarHistoria, terminarEscena } from "../datos/escenas";
import { Escena as EscenaEnCurso, type TipoLinea } from "./Escena";
import { EmpezarDeNuevo } from "./Opciones";
import { registrar } from "../datos/eventos";
import { Bocina } from "../ui/Bocina";
import { Icono } from "../ui/iconos";
import { useSuperpuesto } from "../ui/Siempre";
import { sonarGolpe1, sonarGolpe2, sonarImpactoCaida, sonarMision, sonarPatadaRemate, sonarProximidad, sonarSalto, sonarToque } from "../ui/sonido";
import "./mundo.css";

const M = contenido.textos.mundo;
const CAIDA = 6; // the walker's body center sits 6 game pixels above the feet

const ICONOS_LUGAR: Record<string, string> = {
  casa: "🏡",
  calle: "🌳",
  tiendita: "🛒",
  parque: "⛲",
  escuela_planta_baja: "🏫",
  escuela_planta_alta: "🏫",
  escuela_patio: "🏀",
  biblioteca_planta_baja: "📚",
  biblioteca_planta_alta: "📖",
};

const dentro = (r: { x: number; y: number; w: number; h: number }, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

// The sign over a door: where it leads. Inside the same building a place has its inside name ("Patio").
export const nombreSalida = (desde: string, destino: string) => (desde.split("_")[0] === destino.split("_")[0] && M.lugares_dentro[destino]) || M.lugares[destino];

// The family in the house, each figure at its spot (figuras.yaml). One is there while something is still to say to them
// here and now (escenas.yaml decides when): Mamá stops being there once she has been spoken to, Papá comes when his scene is due.
function sincronizarFamiliaEnCasa(m: Mapa) {
  if (m.lugar !== "casa") return;
  const piel = estado().apariencia.colores.piel ?? 0;
  m.puntos = m.puntos.filter((p) => !contenido.figuras.some((f) => f.id === p.nombre));
  for (const f of contenido.figuras) {
    if (f.casa && quedaAlgoCon("casa", f.id)) m.puntos.push({ nombre: f.id, tipo: "npc", x: f.casa.x, y: f.casa.y, arte: `figuras/${f.id}`, piel });
  }
}

// How to jump, said for the device in hand: a phone has no Space bar.
const ENSENA_SALTO = matchMedia("(hover: none)").matches ? ["mundo.ensena_salto", M.ensena_salto] : ["mundo.ensena_salto_teclado", M.ensena_salto_teclado];

// The furniture of the child's room wears the color they chose in the mirror.
function tenirMuebles(m: Mapa) {
  for (const p of m.puntos) if (p.mueble) p.tinte = TINTES[estado().muebles[p.nombre] ?? 0];
}

// The name a world point goes by: on its nameplate, its emote and the guide.
function etiquetaDe(p: Punto, lugar: string): string {
  return M.nombres[p.nombre] ?? M.objetos[lugar]?.[p.nombre] ?? M.objetos.comun[p.nombre] ?? p.nombre;
}

// Whether the main goal points at this world point (a door is not one): its nameplate turns gold.
function esObjetivo(p: Punto, g: ReturnType<typeof guiaDe>): boolean {
  return !!g && !g.puerta && g.x === p.x && g.y === p.y;
}

// Where the story guides the child right now: the active object/person in this map, or the next door toward the active map.
function guiaDe(m: Mapa): { x: number; y: number; nombre: string; puerta: string | null } | null {
  const obj = objetivoActual();

  if (obj && m.lugar === obj.lugar) {
    if (obj.puertaDestino) {
      const puerta = m.puertas.find((p) => p.destino === obj.puertaDestino);
      if (puerta) return { x: puerta.x + puerta.w / 2, y: puerta.y + puerta.h / 2, nombre: obj.etiqueta, puerta: puerta.nombre };
    }
    if (obj.objeto) {
      const p = m.puntos.find((x) => x.nombre === obj.objeto);
      if (p) return { x: p.x, y: p.y, nombre: obj.etiqueta, puerta: null };
    }
  }

  // On the way, whoever or whatever has a scene now, in the order of the story file. A delicate scene is never pointed at.
  for (const e of contenido.escenas) {
    if (e.donde !== m.lugar || e.delicada || e.al === "calendario") continue;
    const p = m.puntos.find((x) => x.nombre === e.al);
    if (p && escenaPara(m.lugar, e.al) === e) return { x: p.x, y: p.y, nombre: etiquetaDe(p, m.lugar), puerta: null };
  }

  if (obj && m.lugar !== obj.lugar) {
    const paso = primerPaso(contenido.conexiones, m.lugar, obj.lugar);
    const puerta = m.puertas.find((p) => p.destino === paso);
    if (puerta) {
      return { x: puerta.x + puerta.w / 2, y: puerta.y + puerta.h / 2, nombre: nombreSalida(m.lugar, puerta.destino), puerta: puerta.nombre };
    }
  }

  return null;
}

// Where the child starts: the arrival of a door, or where they stopped, or where they put their
// character in the house.
function inicioDe(m: Mapa, e: Estado) {
  if (e.llegada && m.llegadas[e.llegada]) return m.llegadas[e.llegada];
  if (e.x !== null && e.y !== null) {
    const tx = Math.floor(e.x / 32);
    const ty = Math.floor((e.y - CAIDA) / 32);
    if (libre(m, tx, ty)) return { x: e.x, y: e.y };
  }
  return m.inicio;
}

interface PuntoInteraccion {
  id: string;
  nombre: string;
  tipo: "npc" | "objeto" | "fauna";
  x: number;
  y: number;
  icono: string;
  etiqueta: string;
  esGuia: boolean;
  nivel: 1 | 2;
  punto: Punto;
  fase?: "entrando" | "staged" | "saliendo";
}

interface SaludoAmbiental {
  id: string;
  quien: string;
  texto: string;
  x: number;
  y: number;
}

export function Mundo({ alEspejo }: { alEspejo: () => void }) {
  const lienzo = useRef<HTMLDivElement>(null);
  const accion = useRef<{
    tocar: (cx: number, cy: number) => void;
    interactuar: (p: Punto) => void;
  } | null>(null);
  const alEspejoRef = useRef(alEspejo);
  alEspejoRef.current = alEspejo;
  const temporizador = useRef(0);
  const temporizadorSaludo = useRef(0);
  const ultimosSaludos = useRef<Record<string, number>>({});
  const motorRef = useRef<Motor | null>(null);
  // Mi libro, Opciones or the "Quiero hablar" card cover the screen (Siempre.tsx): the world stands still under them.
  const superpuesto = useSuperpuesto();
  const superpuestoRef = useRef(superpuesto);
  superpuestoRef.current = superpuesto;
  const [recarga, setRecarga] = useState(0);
  const [cubierto, setCubierto] = useState(true);
  const [burbuja, setBurbuja] = useState<{ id: number; tipo: TipoLinea; clave: string; texto: string; x?: number; y?: number } | null>(null);
  const [cartel, setCartel] = useState<{ texto: string; final?: boolean } | null>(null);
  const [mapa, setMapa] = useState<Mapa | null>(null);
  const [guia, setGuia] = useState<ReturnType<typeof guiaDe>>(null);
  const [emotes, setEmotes] = useState<PuntoInteraccion[]>([]);
  const [saludoAmbiental, setSaludoAmbiental] = useState<SaludoAmbiental | null>(null);
  const [anuncioLugar, setAnuncioLugar] = useState<{ id: number; icono: string; nombre: string } | null>(null);
  const temporizadorLugar = useRef(0);
  const cicloEscenaRef = useRef(0);
  const [corriendo, setCorriendo] = useState(false);
  // A scene of the story is on: the world stands still under it, and the mission shows once it is over.
  const [escena, setEscena] = useState<{ escena: Escena; alFin: (hecha: boolean) => void } | null>(null);
  const escenaRef = useRef(escena);
  escenaRef.current = escena;
  const [mision, setMision] = useState<string | null>(() => sincronizarHistoria()?.mision ?? null);
  // The scene with `ensena: salto` is over: the jump is shown beside the button that does it, until the child jumps.
  const [ensenaSalto, setEnsenaSalto] = useState(false);

  useEffect(() => {
    if (!ensenaSalto) return;
    if (escena) return setEnsenaSalto(false); // the story went on: the lesson is over and does not come back after the scene
    if (superpuesto) return;
    const demostrar = () => {
      const m = motorRef.current;
      if (m && !m.pausado && !m.moviendo) m.brincar(true); // never over the child's own walk
    };
    const primero = setTimeout(() => (sonarSalto(), demostrar()), 300);
    const otros = setInterval(demostrar, 2000);
    const fin = setTimeout(() => setEnsenaSalto(false), 12000);
    return () => {
      clearTimeout(primero);
      clearInterval(otros);
      clearTimeout(fin);
    };
  }, [ensenaSalto, escena, superpuesto]);

  // Lifecyle for world emotes: Entrada (180ms pop-in), Staged (idle loop), Salida (140ms shrink)
  useEffect(() => {
    const haySaliendo = emotes.some((e) => e.fase === "saliendo");
    const hayEntrando = emotes.some((e) => e.fase === "entrando");

    let timerEntrando: number | undefined;
    let timerSaliendo: number | undefined;

    if (hayEntrando) {
      timerEntrando = window.setTimeout(() => {
        setEmotes((prev) => prev.map((e) => (e.fase === "entrando" ? { ...e, fase: "staged" } : e)));
      }, 180);
    }

    if (haySaliendo) {
      timerSaliendo = window.setTimeout(() => {
        setEmotes((prev) => prev.filter((e) => e.fase !== "saliendo"));
      }, 140);
    }

    return () => {
      if (timerEntrando) clearTimeout(timerEntrando);
      if (timerSaliendo) clearTimeout(timerSaliendo);
    };
  }, [emotes]);

  useEffect(() => {
    motorRef.current?.pausar(superpuesto || !!escena, !superpuesto);
  }, [superpuesto, escena]);
  const actuar = useCallback((quien: string, gesto: Gesto, segundos?: number) => motorRef.current?.actuar(quien, gesto, segundos), []);

  useEffect(() => {
    if (motorRef.current) motorRef.current.corriendo = corriendo;
  }, [corriendo]);

  const dispararSalto = () => {
    if (!motorRef.current || motorRef.current.pausado || escena || superpuesto) return;
    setEnsenaSalto(false);
    sonarSalto();
    const res = motorRef.current.brincar();
    registrar("accion_personaje", {
      accion: "brincar",
      combo_paso: 0,
      sub_tipo: "salto",
      objetivo: res.objetivo,
      tipo_objetivo: res.tipo_objetivo,
      distancia: res.distancia,
      lugar: estado().lugar,
      x: res.x,
      y: res.y,
    });
  };

  const dispararAtaque = () => {
    if (!motorRef.current || motorRef.current.pausado || escena || superpuesto) return;
    const res = motorRef.current.atacar();
    if (res.combo_paso === 1) sonarGolpe1();
    else if (res.combo_paso === 2) sonarGolpe2();
    else if (res.combo_paso === 3) sonarPatadaRemate();

    const subTipo = res.combo_paso === 1 ? "combo_1" : res.combo_paso === 2 ? "combo_2" : "combo_remate";
    registrar("accion_personaje", {
      accion: res.accion,
      combo_paso: res.combo_paso,
      sub_tipo: subTipo,
      objetivo: res.objetivo,
      tipo_objetivo: res.tipo_objetivo,
      distancia: res.distancia,
      lugar: estado().lugar,
      x: res.x,
      y: res.y,
    });
  };

  useEffect(() => {
    const alTeclado = (ev: KeyboardEvent) => {
      if (escena || superpuesto) return;
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      if (ev.code === "Space" || ev.key === " ") {
        ev.preventDefault();
        if (!ev.repeat) dispararSalto();
      } else if (!ev.repeat && (ev.code === "KeyZ" || ev.code === "KeyJ" || ev.code === "KeyX" || ev.code === "KeyK")) {
        dispararAtaque();
      }
    };
    addEventListener("keydown", alTeclado);
    return () => removeEventListener("keydown", alTeclado);
  }, [escena, superpuesto]);

  // One place per run of this effect: a door, a new day or a return from the mirror starts it again.
  useEffect(() => {
    sincronizarHistoria();
    const e0 = estado();
    const lugarActual = e0.lugar;
    const visitas = (e0.visitas[lugarActual] ?? 0) + 1;
    const t0 = performance.now();
    let vivo = true;
    let activo: Motor | null = null;
    let mapaActual: Mapa | null = null;
    let puerta: string | null = null;
    let corriendoDesde = 0; // when the current run started
    let ultimoChequeoCercanos = 0;
    let conObjetivo = new Set<Punto>(); // the people and animals a main or secondary goal points at right now
    let nivel2Activos = new Set<string>();
    let chequeoInicialHecho = false;
    setBurbuja(null);
    setMision(e0.historia.mision);

    const mostrar = (tipo: TipoLinea, clave: string, texto: string, punto?: { x: number; y: number }) => {
      setBurbuja({ id: Date.now(), tipo, clave, texto, x: punto?.x, y: punto?.y });
      clearTimeout(temporizador.current);
      temporizador.current = window.setTimeout(() => setBurbuja(null), Math.max(3500, texto.length * 70));
    };

    const refrescarGuia = () => {
      sincronizarHistoria();
      setMision(estado().historia.mision);
      if (!mapaActual) return;
      sincronizarFamiliaEnCasa(mapaActual);
      const g = guiaDe(mapaActual);
      if (activo) activo.guia = g;
      setGuia(g);
      setMapa({ ...mapaActual, puntos: [...mapaActual.puntos] });
    };

    // A scene starts over the world. When it is over, the mission, family presence and yellow guide update immediately,
    // a changed look is drawn again, any chained "entrar" scene starts, and `alFin` goes on.
    const iniciarEscena = (e: Escena, alFin: (hecha: boolean) => void = () => {}) => {
      const antes = JSON.stringify(aparienciaEnHistoria());
      activo?.pausar(true);
      sonarMision();
      setEscena({
        escena: e,
        alFin: (hecha) => {
          setEscena(null);
          cicloEscenaRef.current++;
          if (mapaActual) {
            const obj = objetivoActual();
            refrescarVidaProcedural(
              mapaActual,
              estado().semilla,
              lugarActual,
              estado().dia,
              estado().hora,
              visitas,
              cicloEscenaRef.current,
              obj?.objeto
            );
            setMapa({ ...mapaActual, puntos: [...mapaActual.puntos] });
          }
          refrescarGuia();
          if (JSON.stringify(aparienciaEnHistoria()) !== antes) setRecarga((r) => r + 1);
          if (hecha && e.ensena === "salto") setEnsenaSalto(true);
          const siguienteEntrar = hecha ? escenaPara(lugarActual, "entrar") : null;
          if (siguienteEntrar) {
            iniciarEscena(siguienteEntrar, alFin);
          } else {
            alFin(hecha);
          }
        },
      });
    };

    const dormirse = () => {
      activo?.pausar(true);
      mostrar("pensamiento", "mundo.dormir", M.dormir);
      window.setTimeout(() => {
        const { dia, fin } = dormir();
        sincronizarHistoria();
        setMision(estado().historia.mision);
        if (fin) return setCartel({ texto: M.fin, final: true });
        setCartel({ texto: M.dias[dia - 1] ?? M.dia.replace("{n}", String(dia)) });
        window.setTimeout(() => {
          setCartel(null);
          setRecarga((r) => r + 1);
        }, 2500);
      }, 1200);
    };

    const usar = (p: Punto) => {
      const e = escenaPara(lugarActual, p.nombre);
      // At night the scenes at the bed play one after another and then the child sleeps; a paused one waits for the next touch.
      if (e && p.nombre === "cama" && estado().hora === "noche") return iniciarEscena(e, (hecha) => hecha && usar(p));
      if (e) return iniciarEscena(e);
      const pista = pistaPaso(lugarActual, p.nombre);
      if (pista) return mostrar("sistema", `mundo.pista.${p.nombre}`, pista, { x: p.x, y: p.y });
      registrar("explora", { lugar: lugarActual, objeto: p.nombre });
      if (p.nombre === "espejo") return alEspejoRef.current();
      if (p.nombre === "cama" && estado().hora === "noche") return dormirse();
      mostrar("pensamiento", `mundo.objetos.${lugarActual}.${p.nombre}`, M.objetos[lugarActual]?.[p.nombre] ?? M.objetos.comun[p.nombre], { x: p.x, y: p.y });
    };

    // Fixed people greet or start their story scene.
    const saludar = (p: Punto) => {
      const e = escenaPara(lugarActual, p.nombre);
      if (e) return iniciarEscena(e);
      const pista = pistaPaso(lugarActual, p.nombre);
      if (pista) return mostrar("sistema", `mundo.pista.${p.nombre}`, pista, { x: p.x, y: p.y });
      registrar("explora", { lugar: lugarActual, persona: p.nombre });
      const saludos = M.saludos[p.nombre] ?? M.saludos.vecino_generico ?? ["Buenos días.", "Hola."];
      const i = (estado().visitas[lugarActual] ?? 0) % saludos.length;
      mostrar("dialogo", `mundo.saludos.${p.nombre}.${i}`, saludos[i], { x: p.x, y: p.y });
      for (const quien of [p, "yo"]) activo?.actuar(quien, "saluda");
    };

    const acariciar = (p: Punto) => {
      registrar("explora", { lugar: lugarActual, animal: p.nombre });
      const esGato = p.nombre.startsWith("gato");
      const saludos = (esGato ? M.saludos.gato : M.saludos.perro) ?? (esGato ? ["¡Miau!"] : ["¡Guau!"]);
      const i = (estado().visitas[lugarActual] ?? 0) % saludos.length;
      mostrar("dialogo", `mundo.animal.${p.nombre}`, saludos[i], { x: p.x, y: p.y });
      activo?.actuar("yo", "acaricia");
      activo?.actuar(p, "festeja");
    };

    // The scenes of this door play one after another, then the child goes through. A scene with `frena` keeps the
    // child at the door and is seen once: it counts as done as it appears, so the next try goes through (contenido/escenas.yaml).
    const cruzar = (p: Puerta) => {
      const no = bloqueo(lugarActual, p.horas);
      if (no) return mostrar(no === "noche" ? "pensamiento" : "sistema", `mundo.${no}`, M[no]);
      const e = escenaPara(lugarActual, `salir:${p.destino}`);
      if (!e) return irse(p);
      if (!e.frena) return iniciarEscena(e, () => irse(p));
      terminarEscena(e.id, true, 0);
      iniciarEscena(e);
    };

    const irse = (p: Puerta) => {
      activo?.pausar(true);
      cambiarEstado({ lugar: p.destino, llegada: p.llegada, x: null, y: null }, true);
      revisarHora(p.destino, lugarActual);
      sincronizarHistoria();
      setMision(estado().historia.mision);
      setCubierto(true);
      window.setTimeout(() => setRecarga((r) => r + 1), 260);
    };

    const objInicial = objetivoActual();
    void cargarMapa(lugarActual, e0.semilla, estado().dia, estado().hora, visitas, cicloEscenaRef.current, objInicial?.objeto).then((m) => {
      if (!vivo) return;
      mapaActual = m;
      sincronizarFamiliaEnCasa(m);
      tenirMuebles(m);
      quitarAusentes(m, estado().hora);
      const inicio = inicioDe(m, estado());
      puerta = m.puertas.find((d) => dentro(d, inicio.x, inicio.y - CAIDA))?.nombre ?? null;
      cambiarEstado({ llegada: null, x: Math.round(inicio.x), y: Math.round(inicio.y), visitas: { ...estado().visitas, [lugarActual]: visitas } });
      if (!elPintor()) return setCubierto(false), setCartel({ texto: M.sin_3d });
      const motor = new Motor({
        marco: lienzo.current!,
        mapa: m,
        x: inicio.x,
        y: inicio.y,
        dir: estado().direccion,
        apariencia: aparienciaEnHistoria(),
        hora: estado().hora,
        alTocar: (cx, cy) => accion.current?.tocar(cx, cy),
        vigila: (p) => esVigilante(p, conObjetivo, estado().historia.marcas),
        alCuadro: () => {
          if (motor.moviendo) cambiarEstado({ x: Math.round(motor.x), y: Math.round(motor.y), direccion: motor.dir });
          const p = m.puertas.find((d) => dentro(d, motor.x, motor.y - CAIDA));
          if (!p) puerta = null;
          else if (puerta !== p.nombre) {
            puerta = p.nombre;
            cruzar(p);
          }
          const ahora = performance.now();
          if (motor.rapido && !corriendoDesde) corriendoDesde = ahora;
          if (!motor.rapido && corriendoDesde) {
            registrar("corre", { lugar: lugarActual, ms: Math.round(ahora - corriendoDesde) });
            corriendoDesde = 0;
          }

          if (ahora - ultimoChequeoCercanos > 120 && !motor.pausado && !superpuestoRef.current && !escenaRef.current) {
            ultimoChequeoCercanos = ahora;
            const obj = objetivoActual();
            const nuevos: PuntoInteraccion[] = [];

            for (const pt of m.puntos) {
              if (!visible(pt, estado().hora)) continue;
              const id = `${pt.nombre}_${pt.x}_${pt.y}`;
              const dist = Math.hypot(pt.x - motor.x, pt.y - motor.y);
              const esGuia = obj?.lugar === lugarActual && obj?.objeto === pt.nombre;
              const tieneEscena = !!escenaPara(lugarActual, pt.nombre);
              const estaCerca = nivel2Activos.has(id) ? dist <= 88 : dist <= 75;

              // Nivel 1: Objetivo Principal activo de la historia
              if (esGuia) {
                const icono = pt.tipo === "npc" ? "💬" : "✨";
                const etiqueta = etiquetaDe(pt, lugarActual);
                nuevos.push({
                  id,
                  nombre: pt.nombre,
                  tipo: pt.tipo,
                  x: pt.x,
                  y: pt.y,
                  icono,
                  etiqueta,
                  esGuia: true,
                  nivel: 1,
                  punto: pt,
                });
              } else if (estaCerca && (pt.tipo === "fauna" || tieneEscena || pt.nombre === "espejo" || (pt.nombre === "cama" && estado().hora === "noche"))) {
                // Nivel 2: Acción Secundaria Cercana
                let icono = "💬";
                if (pt.tipo === "fauna") icono = "🐾";
                else if (pt.nombre === "espejo") icono = "🪞";
                else if (pt.nombre === "cama") icono = "💤";

                const etiqueta = etiquetaDe(pt, lugarActual);
                nuevos.push({
                  id,
                  nombre: pt.nombre,
                  tipo: pt.tipo,
                  x: pt.x,
                  y: pt.y,
                  icono,
                  etiqueta,
                  esGuia: false,
                  nivel: 2,
                  punto: pt,
                });
              }

              // Saludo ambiental al pasar cerca de un NPC común
              if (motor.moviendo && pt.tipo === "npc" && !tieneEscena && !esGuia && dist <= 56) {
                const ultimo = ultimosSaludos.current[pt.nombre] ?? 0;
                if (ahora - ultimo > 14000) {
                  ultimosSaludos.current[pt.nombre] = ahora;
                  const saludos = M.saludos[pt.nombre] ?? M.saludos.vecino_generico ?? ["¡Hola!"];
                  const idx = (estado().visitas[lugarActual] ?? 0) % saludos.length;
                  const texto = saludos[idx];
                  motor.actuar(pt, "saluda");
                  setSaludoAmbiental({ id: pt.nombre, quien: M.nombres[pt.nombre] ?? "Vecino", texto, x: pt.x, y: pt.y });
                  clearTimeout(temporizadorSaludo.current);
                  temporizadorSaludo.current = window.setTimeout(() => setSaludoAmbiental(null), 2800);
                }
              }
            }

            const nuevosNivel2 = new Set(nuevos.filter((n) => n.nivel === 2).map((n) => n.id));
            if (chequeoInicialHecho && [...nuevosNivel2].some((id) => !nivel2Activos.has(id))) {
              sonarProximidad();
            }
            nivel2Activos = nuevosNivel2;
            chequeoInicialHecho = true;

            conObjetivo = new Set(nuevos.map((n) => n.punto));
            setEmotes((prev) => {
              const mapaNuevos = new Map(nuevos.map((n) => [n.id, n]));
              const resultado: PuntoInteraccion[] = [];

              for (const viejo of prev) {
                if (mapaNuevos.has(viejo.id)) {
                  const n = mapaNuevos.get(viejo.id)!;
                  resultado.push({ ...n, fase: viejo.fase === "entrando" ? "entrando" : "staged" });
                  mapaNuevos.delete(viejo.id);
                } else if (viejo.fase !== "saliendo") {
                  resultado.push({ ...viejo, fase: "saliendo" });
                }
              }

              for (const n of mapaNuevos.values()) {
                resultado.push({ ...n, fase: "entrando" });
              }

              if (
                resultado.length === prev.length &&
                resultado.every((r, idx) => {
                  const p = prev[idx];
                  return (
                    r.id === p.id &&
                    r.fase === p.fase &&
                    r.nivel === p.nivel &&
                    r.esGuia === p.esGuia &&
                    r.x === p.x &&
                    r.y === p.y &&
                    r.icono === p.icono
                  );
                })
              ) {
                return prev;
              }

              return resultado;
            });
          }
        },
      });
      motor.corriendo = corriendo;
      activo = motor;
      motorRef.current = motor;
      const alEntrar = escenaPara(lugarActual, "entrar");
      // The story opens with the title of its first day, like every day after it (dormirse).
      if (alEntrar && visitas === 1 && lugarActual === "casa" && estado().dia === 1) {
        setCartel({ texto: M.dias[0] });
        window.setTimeout(() => {
          setCartel(null);
          if (vivo) iniciarEscena(alEntrar);
        }, 2500);
      } else if (alEntrar) iniciarEscena(alEntrar);
      const g = guiaDe(m);
      motor.guia = g;
      motor.pausar(superpuestoRef.current || !!alEntrar || !!escenaRef.current);
      accion.current = {
        tocar: (cx, cy) => {
          if (motor.pausado) return;
          const p = motor.puntoEn(cx, cy);
          if (p?.tipo === "objeto") motor.irA(p, () => usar(p));
          else if (p?.tipo === "npc") motor.irA(p, () => saludar(p));
          else if (p?.tipo === "fauna") motor.irA(p, () => acariciar(p));
          else motor.tocarSuelo(cx, cy);
        },
        interactuar: (p: Punto) => {
          if (motor.pausado) return;
          if (p.tipo === "objeto") motor.irA(p, () => usar(p));
          else if (p.tipo === "npc") motor.irA(p, () => saludar(p));
          else if (p.tipo === "fauna") motor.irA(p, () => acariciar(p));
        },
      };
      setMapa(m);
      setGuia(g);
      motor.alCaerSalto = (res) => {
        sonarImpactoCaida();
        registrar("accion_personaje", {
          accion: "brincar",
          combo_paso: 0,
          sub_tipo: "impacto_caida",
          objetivo: res.objetivo,
          tipo_objetivo: res.tipo_objetivo,
          distancia: res.distancia,
          lugar: lugarActual,
          x: res.x,
          y: res.y,
        });
      };
      motor.iniciar();
      setCubierto(false);
      const nombreLugar = M.lugares[lugarActual] ?? lugarActual;
      const iconoLugar = ICONOS_LUGAR[lugarActual] ?? "📍";
      setAnuncioLugar({ id: Date.now(), icono: iconoLugar, nombre: nombreLugar });
      clearTimeout(temporizadorLugar.current);
      temporizadorLugar.current = window.setTimeout(() => setAnuncioLugar(null), 2800);
    });

    return () => {
      vivo = false;
      accion.current = null;
      clearTimeout(temporizador.current);
      clearTimeout(temporizadorSaludo.current);
      clearTimeout(temporizadorLugar.current);
      setEmotes([]);
      setSaludoAmbiental(null);
      if (activo) {
        activo.detener();
        registrar("explora", { lugar: lugarActual, ms: Math.round(performance.now() - t0), visitas });
      }
      motorRef.current = null;
    };
  }, [recarga]);

  const fuerza = estado().opciones.efectos / 5; // Efectos in Opciones: how strong the main goal's pulse is

  return (
    <main className="mundo" style={{ "--fuerza": fuerza } as CSSProperties}>
      <div ref={lienzo} className="mundo-lienzo" />

      {/* A nameplate under each person here, and under an animal or object only while the main goal points at it. */}
      {mapa && mapa.puntos.filter((p) => (p.tipo === "npc" || esObjetivo(p, guia)) && visible(p, estado().hora)).map((p, i) => (
        <div key={`${p.nombre}_${i}`} className="nombre-mundo" data-mundo-x={p.x} data-mundo-y={p.y} aria-hidden="true">
          <span className={`placa${esObjetivo(p, guia) ? " guia" : ""}`}>
            {p.tipo === "npc" ? M.nombres[p.nombre] ?? M.nombres.vecino_generico ?? "Vecino" : etiquetaDe(p, mapa.lugar)}
          </span>
        </div>
      ))}
      {mapa && estado().nombre && (
        <div className="nombre-mundo" data-mundo-sigue="prota" aria-hidden="true">
          <span className="placa">{estado().nombre}</span>
        </div>
      )}

      {/* A sign on every door: where it leads, dimmed with a lock when it is closed now. */}
      {mapa?.puertas.map((d) => {
        const cerrada = !!bloqueo(mapa.lugar, d.horas);
        return (
          <div key={d.nombre} className={`letrero${cerrada ? " cerrada" : ""}${guia?.puerta === d.nombre ? " guia" : ""}`} data-mundo-x={d.x + d.w / 2} data-mundo-y={d.y + d.h / 2} data-mundo-alto={1.5} aria-hidden="true">
            <span>
              {cerrada && Icono.candado}
              {nombreSalida(mapa.lugar, d.destino)}
            </span>
          </div>
        );
      })}
      {/* Edge arrow and its text when the guided target is outside the screen */}
      <div className="flecha-guia" data-punta hidden aria-hidden="true">
        <svg viewBox="-20 -20 40 40">
          <path d="M18 0L-12 -11L-5 0L-12 11Z" />
        </svg>
      </div>
      <div className="letrero guia flecha-texto" data-flecha hidden aria-hidden="true">
        <span>{guia?.nombre}</span>
      </div>

      {/* Interactive comic balloons over the active goal or nearby characters/activities */}
      {!escena && emotes.map((p) => (
        <div
          key={`emote_${p.id}`}
          className={`contenedor-emote fase-${p.fase ?? "staged"}`}
          data-mundo-x={p.x}
          data-mundo-y={p.y}
          data-mundo-sobre
        >
          <button
            type="button"
            className={`emote-mundo nivel-${p.nivel}${p.esGuia ? " guia" : ""} ${p.fase ?? "staged"}`}
            onClick={(ev) => {
              if (p.fase === "saliendo") return;
              ev.stopPropagation();
              sonarToque();
              accion.current?.interactuar(p.punto);
            }}
            aria-label={p.etiqueta}
          >
            <span>{p.icono}</span>
          </button>
        </div>
      ))}

      {/* Ambient speech over an NPC's head */}
      {!escena && saludoAmbiental && (
        <div
          className="globo-figura-mundo"
          data-mundo-x={saludoAmbiental.x}
          data-mundo-y={saludoAmbiental.y}
          data-mundo-sobre
          role="status"
        >
          <div className="globo-figura-caja panel panel-compacto">
            <span className="globo-quien">{saludoAmbiental.quien}</span>
            <p>{saludoAmbiental.texto}</p>
          </div>
        </div>
      )}

      <div className="controles mundo-controles">
        <button className="boton redondo" aria-label="Acercar" onClick={() => motorRef.current?.acercar()}>
          {Icono.mas}
        </button>
        <button className="boton redondo" aria-label="Alejar" onClick={() => motorRef.current?.alejar()}>
          {Icono.menos}
        </button>
        <button className="boton redondo" aria-label="Centrar en el personaje" onClick={() => motorRef.current?.centrar()}>
          {Icono.encuadrar}
        </button>
        <button className="boton redondo correr" aria-label={M.correr} aria-pressed={corriendo} onClick={() => setCorriendo((c) => !c)}>
          {Icono.correr}
        </button>
      </div>

      {!escena && (
        <div className="mundo-acciones" role="toolbar" aria-label="Acciones del personaje">
          {ensenaSalto && (
            <div className="ensena-salto panel panel-compacto" data-tipo="sistema" role="status">
              <p>{ENSENA_SALTO[1]}</p>
              <Bocina clave={ENSENA_SALTO[0]} texto={ENSENA_SALTO[1]} />
            </div>
          )}
          <button
            type="button"
            className={`boton redondo accion-btn brincar${ensenaSalto ? " ensena" : ""}`}
            aria-label="Saltar"
            title="Saltar (Espacio)"
            onClick={dispararSalto}
          >
            {Icono.brincar}
            <span className="accion-nombre">Saltar</span>
          </button>
          <button
            type="button"
            className="boton redondo accion-btn atacar"
            aria-label="Atacar"
            title="Atacar (Z o J) - Combo de 3 golpes"
            onClick={dispararAtaque}
          >
            {Icono.atacar}
            <span className="accion-nombre">Atacar</span>
          </button>
        </div>
      )}

      {burbuja && (burbuja.x !== undefined && burbuja.y !== undefined ? (
        <div
          key={burbuja.id}
          className="globo-figura-mundo"
          data-mundo-x={burbuja.x}
          data-mundo-y={burbuja.y}
          data-mundo-sobre
          role="status"
        >
          <div className="globo-figura-caja panel panel-compacto" data-tipo={burbuja.tipo}>
            <p>{burbuja.texto}</p>
            <Bocina clave={burbuja.clave} texto={burbuja.texto} />
          </div>
        </div>
      ) : (
        <div key={burbuja.id} className="globo" data-tipo={burbuja.tipo} role="status">
          <p>{burbuja.texto}</p>
          <Bocina clave={burbuja.clave} texto={burbuja.texto} />
        </div>
      ))}

      {/* keyed by scene: a scene chained right after another starts from its first step */}
      {escena && <EscenaEnCurso key={escena.escena.id} escena={escena.escena} alTerminar={escena.alFin} actuar={actuar} />}
      {anuncioLugar && !escena && (
        <aside key={anuncioLugar.id} className="banner-ubicacion" role="status" aria-live="polite">
          <span className="banner-ubicacion-icono" aria-hidden="true">{anuncioLugar.icono}</span>
          <span className="banner-ubicacion-texto">{anuncioLugar.nombre}</span>
        </aside>
      )}
      {/* one at a time: a long mission takes the place name's spot on a phone */}
      {mision && !escena && !anuncioLugar && (
        <div className="mision-mundo" data-tipo="sistema">
          <span className="mision-icono" aria-hidden="true">⭐</span>
          <span className="mision-texto">{mision}</span>
        </div>
      )}

      <div className={`velo-mundo${cubierto ? " cubierto" : ""}`} />

      {cartel && (
        <div className="cartel" role="status">
          <div className="cartel-contenido">
            <p>{cartel.texto}</p>
            {/* the story is over: the free days go on (docs/diseno.md) */}
            {cartel.final && (
              <>
                <button className="boton principal" onClick={() => {
                  setCartel(null);
                  setRecarga((r) => r + 1);
                }}>
                  {M.seguir_jugando}
                </button>
                <EmpezarDeNuevo />
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
