// The minigames of the story (contenido/escenas.yaml, `minijuego: <nombre>`). Each one covers the world and
// ends with alTerminar; the scene goes on from there. Every minigame is simple and has no wrong answer.
import { useEffect, useRef, useState, type PointerEvent, type ReactElement, type ReactNode } from "react";
import { Dibujo } from "./Dibujo";
import { Imagen, Personaje } from "../lienzo/Personaje";
import { esFinal } from "../lienzo/arte";
import { Icono } from "../ui/iconos";
import { sonarGolpe2, sonarImpactoCaida, sonarPatadaRemate, sonarSalto, sonarToque } from "../ui/sonido";
import { cambiarEstado, estado } from "../datos/guardado";
import { azar } from "../datos/azar";
import { semilla } from "../datos/eventos";
import "./juegos.css";

export interface Resultado {
  marca?: string; // the mark the choice leaves behind (ropero)
  codigo?: string; // the code of the choice (ropero)
  resultado?: "sin_respuesta";
  motivo?: string;
}
export type Alto = {
  alTerminar: (r?: Resultado) => void;
  alProgreso: (progreso: Record<string, unknown>) => void;
};

const ICONOS_ITEMS: Record<string, string> = {
  Huevos: "🥚",
  Leche: "🥛",
  Queso: "🧀",
  Jamón: "🥓",
  Yogur: "🥣",
  Jugo: "🧃",
  Verduras: "🥦",
  Libreta: "📓",
  Pelota: "⚽",
  Hoja: "📄",
  Mochila: "🎒",
  Lápiz: "✏️",
  Cuerda: "🪢",
  Gis: "🖍️",
  Vidrio: "🫙",
  Popote: "🥤",
  "Huella roja": "👣",
  Envoltura: "🍬",
  Boleto: "🎫",
  "Hoja seca": "🍂",
  Moneda: "🪙",
  Recibo: "🧾",
  Separador: "🔖",
};

// The picture of a thing in a minigame: its art (manifiesto.yaml, juegos) once it arrives, its emoji until then.
const juegoId = (nombre: string) => "juegos/" + nombre.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ /g, "_");
function Cosa({ nombre, emoji, tam = 32 }: { nombre: string; emoji?: string; tam?: number }) {
  if (esFinal(juegoId(nombre))) return <Imagen id={juegoId(nombre)} tam={tam} />;
  return emoji ? <span className="juego-icono" aria-hidden="true">{emoji}</span> : null;
}

// What the game asks of the child: the voice of the game, not of the story (estilos.css, data-tipo).
function Instruccion({ titulo, children }: { titulo: ReactNode; children?: ReactNode }) {
  return (
    <div className="juego-instruccion" data-tipo="sistema">
      <h2>{titulo}</h2>
      {children}
    </div>
  );
}

// Find what is needed among things on a shelf: all the marked ones.
function Buscar({ titulo, items, alTerminar, alProgreso }: Alto & { titulo: string; items: { nombre: string; buscado?: boolean }[] }) {
  const [tocados, setTocados] = useState<number[]>([]);
  const [completado, setCompletado] = useState(false);
  const hallados = tocados.filter((i) => items[i].buscado).length;
  const total = items.filter((x) => x.buscado).length;
  useEffect(() => alProgreso({ etapa: "busqueda", selecciones: 0, aciertos: 0, total }), [alProgreso, total]);
  const tocar = (i: number) => {
    if (tocados.includes(i) || completado) return;
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(items[i].buscado ? 25 : 12);
    const nuevos = [...tocados, i];
    const nuevosAciertos = nuevos.filter((k) => items[k].buscado).length;
    alProgreso({
      etapa: nuevosAciertos === total ? "completado" : "busqueda",
      selecciones: nuevos.length,
      aciertos: nuevosAciertos,
      total,
      elementos: nuevos.map((k) => ({ nombre: items[k].nombre, buscado: !!items[k].buscado })),
    });
    setTocados(nuevos);
    if (nuevosAciertos === total) {
      setCompletado(true);
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate([30, 50, 30]);
      setTimeout(() => alTerminar(), 600);
    }
  };
  return (
    <div className={`juego${completado ? " exito" : ""}`}>
      <Instruccion titulo={titulo} />
      <div className="juego-cuadricula">
        {items.map((x, i) => {
          const tocada = tocados.includes(i);
          const acertada = tocada && x.buscado;
          return (
            <button
              key={i}
              className={`boton juego-celda${tocada ? " tocada" : ""}${acertada ? " acertada" : ""}`}
              onClick={() => tocar(i)}
            >
              <Cosa nombre={x.nombre} emoji={ICONOS_ITEMS[x.nombre] ?? "📄"} />
              <span className="juego-texto">{x.nombre}</span>
            </button>
          );
        })}
      </div>
      <p className="juego-cuenta">
        {completado ? "¡Listo! ✨" : `${hallados} de ${total}`}
      </p>
    </div>
  );
}

function generarRefri(sem: string) {
  const r = azar(`${sem}:refri`);
  const base = [
    { nombre: "Leche" },
    { nombre: "Jamón" },
    { nombre: "Queso" },
    { nombre: "Yogur" },
    { nombre: "Jugo" },
    { nombre: "Verduras" },
    { nombre: "Huevos", buscado: true },
    { nombre: "Huevos", buscado: true },
    { nombre: "Huevos", buscado: true },
  ];
  return r.barajar(base);
}

// The other searches of the story: what is asked for, what is looked for and what is only there. Scenes name what was found.
const BUSQUEDAS = {
  pistas: { titulo: "Busca las pistas", busca: ["Libreta", "Hoja", "Lápiz"], estorba: ["Pelota", "Mochila", "Cuerda", "Gis"] },
  evidencia: { titulo: "Separa las 3 pruebas de la basura", busca: ["Vidrio", "Popote", "Huella roja"], estorba: ["Envoltura", "Boleto", "Hoja seca", "Moneda"] },
  hojas: { titulo: "Busca las páginas 21, 22 y 23", busca: ["Página 21", "Página 22", "Página 23"], estorba: ["Página 12", "Página 32", "Página 33", "Página 13", "Recibo", "Separador"] },
};
function Busqueda({ cual, ...alto }: Alto & { cual: keyof typeof BUSQUEDAS }) {
  const { titulo, busca, estorba } = BUSQUEDAS[cual];
  const [items] = useState(() => azar(`${semilla()}:${estado().dia}:${cual}`).barajar([...busca.map((nombre) => ({ nombre, buscado: true })), ...estorba.map((nombre) => ({ nombre }))]));
  return <Buscar titulo={titulo} items={items} {...alto} />;
}

// Hold the button to heat the stove: the bar fills while it is held.
function Estufa({ alTerminar, alProgreso }: Alto) {
  const [nivel, setNivel] = useState(0);
  const [apretando, setApretando] = useState(false);
  const [completado, setCompletado] = useState(false);
  const presiones = useRef(0);
  useEffect(() => alProgreso({ etapa: "esperando", porcentaje: 0, presiones: 0 }), [alProgreso]);
  useEffect(() => {
    if (!apretando || completado) return;
    const id = setInterval(() => {
      setNivel((n) => {
        const sig = Math.min(100, n + 2.5);
        alProgreso({ etapa: sig >= 100 ? "completado" : "calentando", porcentaje: sig, presiones: presiones.current });
        if (sig >= 100) {
          setCompletado(true);
          if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate([25, 45, 25]);
          setTimeout(() => alTerminar({ marca: "estufa_prendida" }), 500);
        }
        return sig;
      });
    }, 45);
    return () => clearInterval(id);
  }, [apretando, completado, alProgreso]);
  return (
    <div className={`juego${completado ? " exito" : ""}`}>
      <Instruccion titulo={completado ? "¡Estufa lista! 🔥" : "Prende la estufa"} />
      <div className="juego-barra">
        <span style={{ width: `${nivel}%` }} />
      </div>
      <button
        className={`boton principal juego-mantener${apretando ? " caliente" : ""}`}
        onPointerDown={() => {
          if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(15);
          presiones.current++;
          alProgreso({ etapa: "calentando", porcentaje: nivel, presiones: presiones.current });
          setApretando(true);
        }}
        onPointerUp={() => {
          alProgreso({ etapa: "pausa", porcentaje: nivel, presiones: presiones.current, causa: "solto" });
          setApretando(false);
        }}
        onPointerLeave={() => {
          alProgreso({ etapa: "pausa", porcentaje: nivel, presiones: presiones.current, causa: "salio_del_boton" });
          setApretando(false);
        }}
      >
        {completado ? "¡Caliente! ✨" : apretando ? "🔥 Calentando..." : "Mantén presionado"}
      </button>
    </div>
  );
}

// Three sets of clothes. The one chosen is the one the child wears in the world.
const ROPA = [
  { nombre: "Uniforme", icono: "👔", marca: "ropa_uniforme", codigo: "ELIGE_UNIFORME", ropa: "uniforme" as const },
  { nombre: "Ropa de deporte", icono: "👟", marca: "ropa_deporte", codigo: "ELIGE_DEPORTE", ropa: "deporte" as const },
  { nombre: "Ropa casual", icono: "👕", marca: "ropa_casual", codigo: "ELIGE_CASUAL", ropa: "casa" as const },
];

function Ropero({ alTerminar, alProgreso }: Alto) {
  useEffect(() => alProgreso({ etapa: "eleccion", respuestas: 0, opciones: ROPA.length }), [alProgreso]);
  const elegir = (o: (typeof ROPA)[number]) => {
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(20);
    alProgreso({ etapa: "completado", respuestas: 1, opciones: ROPA.length, codigo: o.codigo });
    cambiarEstado({ apariencia: { ...estado().apariencia, ropa: o.ropa } }, true);
    alTerminar({ marca: o.marca, codigo: o.codigo });
  };
  return (
    <div className="juego">
      <Instruccion titulo="¿Qué te pones hoy?" />
      <div className="juego-opciones">
        {ROPA.map((o) => (
          <button key={o.marca} className="boton principal juego-ropa-btn" onClick={() => elegir(o)}>
            <Cosa nombre={o.nombre} emoji={o.icono} />
            <span>{o.nombre}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Tap when the rope is low: five times is enough. A miss only means the next try. The first turns only show it: the
// character jumps by itself, the button says when, and nothing counts yet.
const DEMOSTRACIONES = 2;
function Cuerda({ alTerminar, alProgreso }: Alto) {
  const [ronda, setRonda] = useState(0);
  const [ventana, setVentana] = useState(false);
  const [aciertos, setAciertos] = useState(0);
  const [intentos, setIntentos] = useState(0);
  const [fallos, setFallos] = useState(0);
  const demostrando = ronda < DEMOSTRACIONES;
  const turno = ronda - DEMOSTRACIONES + 1;
  const figura = useRef<HTMLDivElement>(null);
  const vuelo = useRef<Animation>(undefined);
  const [enAire, setEnAire] = useState(false);
  // The child's own character, with the pose, the sound and the icon of the jump in the world.
  const animarSalto = () => {
    vuelo.current?.cancel();
    vuelo.current = figura.current?.animate([{ transform: "none" }, { transform: "translateY(-40px)" }, { transform: "none" }], { duration: 360, easing: "ease-out" });
    if (vuelo.current) (vuelo.current.onfinish = () => setEnAire(false)), setEnAire(true);
    sonarSalto();
  };
  useEffect(() => alProgreso(demostrando ? { etapa: "demostracion" } : { etapa: ventana ? "oportunidad" : "espera", ronda: turno, aciertos, intentos, fallos }), [alProgreso, demostrando, ventana, turno, aciertos, intentos, fallos]);
  useEffect(() => {
    if (aciertos >= 5) return;
    const a = setTimeout(() => setVentana(true), 900);
    const b = setTimeout(() => {
      setVentana(false);
      setRonda((r) => r + 1);
    }, 1700);
    const c = demostrando ? setTimeout(animarSalto, 1110) : undefined; // highest while the rope is at the feet
    return () => {
      clearTimeout(a);
      clearTimeout(b);
      clearTimeout(c);
    };
  }, [ronda, aciertos]);
  useEffect(() => {
    if (aciertos < 5) return;
    alProgreso({ etapa: "completado", ronda: turno, aciertos, intentos, fallos });
    alTerminar();
  }, [aciertos, turno, intentos, fallos, alProgreso, alTerminar]);
  const saltar = () => {
    if (demostrando) return;
    animarSalto();
    const nuevosIntentos = intentos + 1;
    setIntentos(nuevosIntentos);
    if (!ventana) {
      const nuevosFallos = fallos + 1;
      setFallos(nuevosFallos);
      alProgreso({ etapa: "espera", ronda: turno, aciertos, intentos: nuevosIntentos, fallos: nuevosFallos });
      return;
    }
    alProgreso({ etapa: aciertos + 1 === 5 ? "completado" : "salto", ronda: turno, aciertos: aciertos + 1, intentos: nuevosIntentos, fallos });
    setVentana(false);
    setAciertos((n) => n + 1);
  };
  // Space jumps here as it does in the world.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      e.preventDefault();
      saltar();
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  });
  return (
    <div className="juego">
      <Instruccion titulo="Salta la cuerda">
        <p className="juego-pregunta">{demostrando ? "Mira: salta cuando la cuerda llega a los pies." : "Ahora tú: salta cuando la cuerda llegue a tus pies."}</p>
      </Instruccion>
      <div className="cuerda-escenario" aria-hidden="true">
        {/* keyed by turn: the rope reaches the feet in the middle of the moment to jump */}
        <span key={`${ronda}-${aciertos}`} className="cuerda-arco" />
        <div ref={figura}>
          <Personaje a={estado().apariencia} escala={2} gesto={enAire ? "salto" : undefined} />
        </div>
      </div>
      <p className="juego-cuenta">{aciertos} de 5</p>
      <button className={`boton principal juego-saltar${ventana ? " lista" : ""}`} title="Saltar (Espacio)" aria-disabled={demostrando} onClick={saltar}>
        {Icono.brincar}
        {ventana ? "¡Ahora!" : "Saltar"}
      </button>
    </div>
  );
}

// Hold to load the kick, let go to shoot. The bar swings up and down while it is held, so nobody can fail: every kick goes
// somewhere and counts. `balonazo` is the kick of the story: one, and it always flies off.
const BARRIDO = 700; // ms from empty to full
const fuerzaDe = (ms: number) => Math.round(100 * (1 - Math.abs(1 - ((ms / BARRIDO) % 2))));
const LLEGA = [
  { hasta: 40, dice: "Rodó tantito.", y: -46, tam: 0.85 },
  { hasta: 85, dice: "¡Gol!", y: -104, tam: 0.55 },
  { hasta: 100, dice: "Ese ya va para la Luna.", y: -230, tam: 0.3 },
];
function Tiro({ tiros, alTerminar, alProgreso }: Alto & { tiros: number }) {
  const [fuerzas, setFuerzas] = useState<number[]>([]);
  const [cargando, setCargando] = useState(false);
  const [vuela, setVuela] = useState(false);
  const [patea, setPatea] = useState(false);
  const desde = useRef(0);
  const barra = useRef<HTMLSpanElement>(null);
  const balon = useRef<HTMLSpanElement>(null);
  const hechos = fuerzas.length;
  const terminado = hechos === tiros;
  useEffect(() => alProgreso({ etapa: "inicio", tiros: [], total: tiros }), [alProgreso, tiros]);
  useEffect(() => {
    if (!cargando) return;
    let cuadro = requestAnimationFrame(function pintar(t) {
      if (barra.current) barra.current.style.width = `${fuerzaDe(Math.max(0, t - desde.current))}%`;
      cuadro = requestAnimationFrame(pintar);
    });
    return () => cancelAnimationFrame(cuadro);
  }, [cargando]);
  const cargar = () => {
    if (cargando || vuela || terminado) return;
    desde.current = performance.now();
    setCargando(true);
  };
  const soltar = () => {
    if (!cargando) return;
    const fuerza = fuerzaDe(performance.now() - desde.current);
    const nuevas = [...fuerzas, fuerza];
    setCargando(false);
    setVuela(true);
    setPatea(true);
    setTimeout(() => setPatea(false), 350);
    if (barra.current) barra.current.style.width = `${fuerza}%`;
    sonarPatadaRemate();
    const { y, tam } = LLEGA.find((l) => fuerza <= l.hasta)!;
    const x = tiros === 1 ? 190 : 0;
    const vuelo = balon.current!.animate(
      [{ transform: "none" }, { transform: `translate(${x}px, ${tiros === 1 ? -230 : y}px) scale(${tiros === 1 ? 0.3 : tam}) rotate(540deg)` }],
      { duration: 620, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" },
    );
    setTimeout(() => {
      sonarImpactoCaida();
      setFuerzas(nuevas);
      alProgreso({ etapa: nuevas.length === tiros ? "completado" : "tiro", tiros: nuevas, intentos: nuevas.length, total: tiros });
      if (nuevas.length === tiros) return void setTimeout(() => alTerminar(), 900);
      setTimeout(() => {
        vuelo.cancel();
        setVuela(false);
      }, 700);
    }, 620);
  };
  // Space loads and shoots as the button does.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      if (e.type === "keyup") soltar();
      else if (!e.repeat) cargar();
    };
    addEventListener("keydown", tecla);
    addEventListener("keyup", tecla);
    return () => {
      removeEventListener("keydown", tecla);
      removeEventListener("keyup", tecla);
    };
  });
  return (
    <div className={`juego${terminado ? " exito" : ""}`}>
      <Instruccion titulo={tiros === 1 ? "Tiro libre" : `Tiro ${Math.min(hechos + 1, tiros)} de ${tiros}`}>
        <p className="juego-pregunta">Mantén presionado y suelta para tirar.</p>
      </Instruccion>
      <div className="tiro-escenario" aria-hidden="true">
        {tiros > 1 && <span className="tiro-porteria">🥅</span>}
        <span ref={balon} className="tiro-balon">⚽</span>
        <Personaje a={estado().apariencia} escala={2} direccion="arriba" gesto={patea ? "patada" : undefined} />
      </div>
      <div className="juego-barra">
        <span ref={barra} style={{ width: 0 }} />
      </div>
      <p className="juego-cuenta" role="status">{tiros === 1 ? (terminado ? "¡CRASH!" : " ") : hechos ? LLEGA.find((l) => fuerzas[hechos - 1] <= l.hasta)!.dice : " "}</p>
      <button
        className={`boton principal juego-mantener${cargando ? " caliente" : ""}`}
        title="Tirar (Espacio)"
        aria-disabled={vuela || terminado}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId); // letting go outside the button shoots too
          cargar();
        }}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      >
        {cargando ? "¡Suelta!" : "Mantén presionado"}
      </button>
    </div>
  );
}

// Blow up balloons (BART, Lejuez 2002; docs/metodologia.md): each puff makes one bigger and may pop it, and the child ties
// it whenever they want. Nothing is won or lost on screen; how far they go each time is the data.
const GLOBOS = 5;
const TRUENAN = [3, 12]; // the puff that pops each one is any of these, so the first two never do
function Globos({ alTerminar, alProgreso }: Alto) {
  const [topes] = useState(() => {
    const r = azar(`${semilla()}:${estado().dia}:globos`);
    return Array.from({ length: GLOBOS }, () => TRUENAN[0] + Math.floor(r.frac() * (TRUENAN[1] - TRUENAN[0] + 1)));
  });
  const [hechos, setHechos] = useState<{ soplos: number; trono: boolean }[]>([]);
  const [soplos, setSoplos] = useState(0);
  const [pum, setPum] = useState(false);
  const terminado = hechos.length === GLOBOS;
  useEffect(() => alProgreso({ etapa: "inicio", globos: [], total: GLOBOS }), [alProgreso]);
  const cerrar = (trono: boolean, cuantos: number) => {
    const nuevos = [...hechos, { soplos: cuantos, trono }];
    setHechos(nuevos);
    setSoplos(0);
    alProgreso({ etapa: nuevos.length === GLOBOS ? "completado" : trono ? "trono" : "amarrado", globos: nuevos, amarrados: nuevos.filter((g) => !g.trono).length, tronados: nuevos.filter((g) => g.trono).length, soplos: nuevos.reduce((a, g) => a + g.soplos, 0), total: GLOBOS });
    if (nuevos.length === GLOBOS) setTimeout(() => alTerminar(), 900);
  };
  const soplar = () => {
    if (pum || terminado) return;
    const van = soplos + 1;
    if (van < topes[hechos.length]) return setSoplos(van), sonarToque();
    sonarGolpe2();
    setPum(true);
    setTimeout(() => {
      setPum(false);
      cerrar(true, van);
    }, 700);
  };
  const amarrar = () => !pum && !terminado && soplos > 0 && cerrar(false, soplos);
  // Space puffs and Enter ties, as the two buttons do.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.code !== "Space" && e.code !== "Enter") || e.repeat) return;
      e.preventDefault();
      e.code === "Space" ? soplar() : amarrar();
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  });
  return (
    <div className={`juego${terminado ? " exito" : ""}`}>
      <Instruccion titulo={terminado ? "¡Listo! ✨" : `Globo ${hechos.length + 1} de ${GLOBOS}`}>
        <p className="juego-pregunta">Sopla y amárralo cuando quieras. Si te pasas, truena.</p>
      </Instruccion>
      <div className="globos" aria-hidden="true">
        {!terminado && <span className="globo-actual" style={{ transform: `scale(${pum ? 1.7 : 0.4 + soplos * 0.1})` }}>{pum ? "💥" : "🎈"}</span>}
      </div>
      <p className="globos-fila" role="status" aria-label={`${hechos.filter((g) => !g.trono).length} globos amarrados`}>
        {hechos.map((g, i) => (
          <span key={i} style={{ fontSize: g.trono ? 16 : 16 + g.soplos * 3 }}>{g.trono ? "💨" : "🎈"}</span>
        ))}
      </p>
      <div className="globos-botones">
        <button className="boton principal juego-mantener" title="Soplar (Espacio)" aria-disabled={pum || terminado} onClick={soplar}>
          {pum ? "¡PUM!" : "Soplar"}
        </button>
        <button className="boton juego-mantener" title="Amarrar (Enter)" disabled={!soplos || pum || terminado} onClick={amarrar}>
          Amarrar
        </button>
      </div>
    </div>
  );
}

// Scrub the dirt off a thing: each stain fades under the finger or the mouse as it rubs over it. Space or Enter rubs too.
const MANCHAS = [[24, 34], [60, 24], [44, 56], [76, 60], [26, 76]]; // where each one is, in % of the thing
const ROCE = 300; // pixels of rubbing that clean one
const ALCANCE = 0.24; // how far from its middle a rub still counts, in parts of the thing
const TALLADOS = {
  lavar_tenis: { titulo: "Talla los tenis", emoji: "👟", mancha: "#b3123f" },
  lavar_sarten: { titulo: "Talla el sartén", emoji: "🍳", mancha: "#2b211c" },
  lavar_trastes: { titulo: "Talla los trastes", emoji: "🍽️", mancha: "#8a5a2b" },
};
function Tallar({ que, alTerminar, alProgreso }: Alto & { que: keyof typeof TALLADOS }) {
  const { titulo, emoji, mancha } = TALLADOS[que];
  const [sucio, setSucio] = useState(MANCHAS.map(() => 1));
  const ultimo = useRef<[number, number] | null>(null);
  const roces = useRef(0);
  const limpio = sucio.every((s) => s <= 0);
  useEffect(() => {
    alProgreso({ etapa: limpio ? "completado" : "tallando", limpias: sucio.filter((s) => s <= 0).length, total: MANCHAS.length, roces: roces.current });
    if (!limpio) return;
    const id = setTimeout(() => alTerminar(), 800);
    return () => clearTimeout(id);
  }, [sucio, limpio]);
  const quitar = (cuanto: (i: number) => number) => setSucio((antes) => antes.map((s, i) => Math.max(0, s - cuanto(i))));
  const mover = (e: PointerEvent<HTMLDivElement>) => {
    if (!ultimo.current || limpio) return;
    const caja = e.currentTarget.getBoundingClientRect();
    const paso = Math.hypot(e.clientX - ultimo.current[0], e.clientY - ultimo.current[1]);
    if (paso < 4) return;
    ultimo.current = [e.clientX, e.clientY];
    const [x, y] = [(e.clientX - caja.left) / caja.width, (e.clientY - caja.top) / caja.height];
    quitar((i) => (Math.hypot(x - MANCHAS[i][0] / 100, y - MANCHAS[i][1] / 100) < ALCANCE ? paso / ROCE : 0));
  };
  const soltar = () => {
    if (ultimo.current) roces.current++;
    ultimo.current = null;
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "Enter") return;
      e.preventDefault();
      if (e.repeat || limpio) return;
      roces.current++;
      sonarToque();
      const cual = sucio.findIndex((s) => s > 0);
      quitar((i) => (i === cual ? 0.5 : 0));
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  });
  return (
    <div className={`juego${limpio ? " exito" : ""}`}>
      <Instruccion titulo={titulo}>
        <p className="juego-pregunta">Pasa el dedo o el mouse de un lado a otro.</p>
      </Instruccion>
      <div
        className="tallar"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          ultimo.current = [e.clientX, e.clientY];
        }}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      >
        <span aria-hidden="true">{emoji}</span>
        {MANCHAS.map(([x, y], i) => (
          <i key={i} aria-hidden="true" style={{ left: `${x}%`, top: `${y}%`, background: mancha, opacity: sucio[i] * 0.85 }} />
        ))}
      </div>
      <p className="juego-cuenta" role="status">{limpio ? "¡Listo! ✨" : `${sucio.filter((s) => s <= 0).length} de ${MANCHAS.length}`}</p>
    </div>
  );
}

// Keep a drawing: Mi libro gets the page, as on the sheet of its own. What each scene asks to draw:
export const DIBUJOS: Record<string, string> = {
  dibujo: "Dibuja lo que quieras.",
  letrero: "Haz un letrero para la kermés.",
  retrato: "Haz el retrato.",
  ultima_pagina: "La última página es tuya. Dibuja lo que quieras.",
};
function Dibujar({ cual, alTerminar, alProgreso }: Alto & { cual: string }) {
  return (
    <Dibujo
      origen={`minijuego-${cual}`}
      consigna={DIBUJOS[cual]}
      modoActividad
      alProgreso={alProgreso}
      alTerminar={(imagen) => {
        if (imagen) cambiarEstado({ libro: [...estado().libro, { dibujo: imagen, cuando: Date.now() }] }, true);
        alTerminar({ resultado: imagen ? undefined : "sin_respuesta", motivo: imagen ? undefined : "listo_sin_dibujo" });
      }}
    />
  );
}

const BANCO_EXAMEN = [
  { pregunta: "Un vitrolero llena 30 vasos. ¿Cuántos llenan dos vitroleros y medio?", opciones: ["60", "75", "90"] },
  { pregunta: "Hoy es martes. ¿Qué día será dentro de 10 días?", opciones: ["Jueves", "Viernes", "Sábado"] },
  { pregunta: "¿Qué número sigue? 1, 1, 2, 3, 5, __", opciones: ["6", "7", "8"] },
  { pregunta: "¿Cuánto es la mitad de la mitad de 100?", opciones: ["20", "25", "50"] },
  { pregunta: "¿Qué planeta está más cerca del Sol?", opciones: ["Venus", "Marte", "Mercurio"] },
  { pregunta: "¿Cuál es el plural de «lápiz»?", opciones: ["Lápizes", "Lápices", "Lápiz"] },
];

function generarExamen(sem: string) {
  const r = azar(`${sem}:examen`);
  const barajadas = r.barajar(BANCO_EXAMEN).slice(0, 4);
  return barajadas.map((q) => ({ pregunta: q.pregunta, opciones: r.barajar(q.opciones) }));
}

// Four short questions. No answer is right or wrong on screen: the choices are logged and the test goes on.
function Examen({ preguntas, alTerminar, alProgreso }: Alto & { preguntas: { pregunta: string; opciones: string[] }[] }) {
  const [i, setI] = useState(0);
  const respuestas = useRef<{ pregunta: number; respuesta: string }[]>([]);
  useEffect(() => alProgreso({ etapa: "pregunta", pregunta: 1, respondidas: 0, total: preguntas.length, respuestas: [] }), [alProgreso, preguntas.length]);
  const responder = (respuesta: string) => {
    const nuevas = [...respuestas.current, { pregunta: i + 1, respuesta }];
    respuestas.current = nuevas;
    if (i + 1 === preguntas.length) {
      alProgreso({ etapa: "completado", pregunta: i + 1, respondidas: nuevas.length, total: preguntas.length, respuestas: nuevas });
      alTerminar({ marca: "hizo_examen" });
    } else {
      alProgreso({ etapa: "pregunta", pregunta: i + 2, respondidas: nuevas.length, total: preguntas.length, respuestas: nuevas });
      setI(i + 1);
    }
  };
  const q = preguntas[i];
  return (
    <div className="juego">
      <Instruccion titulo={`Examen ${i + 1} de ${preguntas.length}`}>
        <p className="juego-pregunta">{q.pregunta}</p>
      </Instruccion>
      <div className="juego-opciones">
        {q.opciones.map((o) => (
          <button key={o} className="boton principal" onClick={() => responder(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

const PRODUCTOS_TIENDA = [
  { nombre: "Leche", precio: 25 },
  { nombre: "Pan", precio: 18 },
  { nombre: "Huevos", precio: 42 },
  { nombre: "Manzanas", precio: 30 },
  { nombre: "Jugo", precio: 22 },
  { nombre: "Tortillas", precio: 24 },
  { nombre: "Frijoles", precio: 28 },
  { nombre: "Arroz", precio: 20 },
];
const PRESUPUESTO = 120;

// Five of them; bread and beans are always there: they are what the molletes of the fair take.
function generarTienda(sem: string) {
  const r = azar(`${sem}:tienda`);
  const fijo = (x: { nombre: string }) => x.nombre === "Pan" || x.nombre === "Frijoles";
  return r.barajar([...PRODUCTOS_TIENDA.filter(fijo), ...r.barajar(PRODUCTOS_TIENDA.filter((x) => !fijo(x))).slice(0, 3)]);
}

// Buy from the list with $120. Going over is not allowed; the change is shown at the end.
function Tienda({ items, alTerminar, alProgreso }: Alto & { items: { nombre: string; precio: number }[] }) {
  const [carrito, setCarrito] = useState<number[]>([]);
  const total = carrito.reduce((a, i) => a + items[i].precio, 0);
  useEffect(() => alProgreso({ etapa: "seleccion", seleccionados: 0, gasto: 0, total: items.length }), [alProgreso, items.length]);
  const alternar = (i: number) => {
    const nuevo = carrito.includes(i) ? carrito.filter((k) => k !== i) : [...carrito, i];
    const gasto = nuevo.reduce((a, k) => a + items[k].precio, 0);
    setCarrito(nuevo);
    alProgreso({ etapa: "seleccion", seleccionados: nuevo.length, gasto, total: items.length, compra: nuevo.map((k) => ({ nombre: items[k].nombre, precio: items[k].precio })) });
  };
  return (
    <div className="juego">
      <Instruccion titulo={`Compras · $${PRESUPUESTO}`} />
      <div className="juego-cuadricula">
        {items.map((x, i) => {
          const sube = !carrito.includes(i) && total + x.precio > PRESUPUESTO;
          return (
            <button key={x.nombre} className={`boton juego-celda${carrito.includes(i) ? " tocada" : ""}`} disabled={sube} onClick={() => alternar(i)}>
              <Cosa nombre={x.nombre} />
              {x.nombre} ${x.precio}
            </button>
          );
        })}
      </div>
      <p className="juego-cuenta">
        Total ${total} · Cambio ${PRESUPUESTO - total}
      </p>
      <button className="boton principal" disabled={carrito.length === 0} onClick={() => {
        alProgreso({ etapa: "completado", seleccionados: carrito.length, gasto: total, total: items.length, compra: carrito.map((k) => ({ nombre: items[k].nombre, precio: items[k].precio })) });
        alTerminar({ marca: "hizo_compras" });
      }}>
        Pagar
      </button>
    </div>
  );
}

// Effort for reward (EEfRT, Treadway 2009; docs/metodologia.md): each round the child picks the easy job that pays little
// or the heavy one that pays more, then does it by tapping. "Ya no quiero" ends it at any moment; that is data too.
// ponytail: no chance of not being paid, as the original task has; add it if the pilot shows every child picks the same.
const RONDAS = 4;
const TRABAJOS = {
  facil: { que: "Acomodar 5 latas", toques: 5, paga: 5 },
  pesado: { que: "Acomodar 20 cajas", toques: 20, paga: 15 },
};
type Tipo = keyof typeof TRABAJOS;
function Trabajo({ alTerminar, alProgreso }: Alto) {
  const [rondas, setRondas] = useState<{ trabajo: Tipo; ms_decidir: number; ms_hacer: number }[]>([]);
  const [actual, setActual] = useState<{ trabajo: Tipo; ms_decidir: number } | null>(null);
  const [toques, setToques] = useState(0);
  const desde = useRef(performance.now());
  const ganado = rondas.reduce((a, r) => a + TRABAJOS[r.trabajo].paga, 0);
  const terminado = rondas.length === RONDAS;
  useEffect(() => alProgreso({ etapa: "eleccion", rondas: [], ganado: 0 }), [alProgreso]);
  const elegir = (trabajo: Tipo) => {
    setActual({ trabajo, ms_decidir: Math.round(performance.now() - desde.current) });
    setToques(0);
    desde.current = performance.now();
  };
  const acomodar = () => {
    if (!actual) return;
    if (toques + 1 < TRABAJOS[actual.trabajo].toques) return setToques(toques + 1);
    const nuevas = [...rondas, { ...actual, ms_hacer: Math.round(performance.now() - desde.current) }];
    setRondas(nuevas);
    setActual(null);
    desde.current = performance.now();
    alProgreso({ etapa: nuevas.length === RONDAS ? "completado" : "eleccion", rondas: nuevas, ganado: ganado + TRABAJOS[actual.trabajo].paga });
    if (nuevas.length === RONDAS) setTimeout(() => alTerminar(), 900);
  };
  const dejar = () => {
    alProgreso({ etapa: "ya_no_quiero", rondas, en_curso: actual?.trabajo ?? null, toques, ganado });
    alTerminar({ motivo: "ya_no_quiero" });
  };
  return (
    <div className={`juego${terminado ? " exito" : ""}`}>
      <Instruccion titulo={actual ? TRABAJOS[actual.trabajo].que : `Tanda ${Math.min(rondas.length + 1, RONDAS)} de ${RONDAS}: ¿qué acomodas?`} />
      {!actual && !terminado && (
        <div className="juego-cuadricula">
          {(Object.keys(TRABAJOS) as Tipo[]).map((t) => (
            <button key={t} className="boton juego-celda" onClick={() => elegir(t)}>
              {TRABAJOS[t].que} · ${TRABAJOS[t].paga}
            </button>
          ))}
        </div>
      )}
      {actual && (
        <button className="boton principal" onClick={acomodar}>
          Acomodar · {toques} de {TRABAJOS[actual.trabajo].toques}
        </button>
      )}
      <p className="juego-cuenta">Llevas ${ganado}</p>
      {!terminado && (
        <button className="boton" onClick={dejar}>
          Ya no quiero
        </button>
      )}
    </div>
  );
}

export const JUEGOS: Record<string, (p: Alto) => ReactElement> = {
  trabajo: (p) => <Trabajo {...p} />,
  refri: (p) => <Buscar titulo="Busca lo del desayuno" items={generarRefri(`${semilla()}:${estado().dia}`)} {...p} />,
  estufa: (p) => <Estufa {...p} />,
  ropero: (p) => <Ropero {...p} />,
  cuerda: (p) => <Cuerda {...p} />,
  ...Object.fromEntries(Object.keys(DIBUJOS).map((cual) => [cual, (p: Alto) => <Dibujar cual={cual} {...p} />])),
  ...Object.fromEntries((Object.keys(BUSQUEDAS) as (keyof typeof BUSQUEDAS)[]).map((cual) => [cual, (p: Alto) => <Busqueda cual={cual} {...p} />])),
  ...Object.fromEntries((Object.keys(TALLADOS) as (keyof typeof TALLADOS)[]).map((que) => [que, (p: Alto) => <Tallar que={que} {...p} />])),
  globos: (p) => <Globos {...p} />,
  balonazo: (p) => <Tiro tiros={1} {...p} />,
  tiro: (p) => <Tiro tiros={3} {...p} />,
  examen: (p) => <Examen preguntas={generarExamen(`${semilla()}:${estado().dia}`)} {...p} />,
  tienda: (p) => <Tienda items={generarTienda(`${semilla()}:${estado().dia}`)} {...p} />,
};
