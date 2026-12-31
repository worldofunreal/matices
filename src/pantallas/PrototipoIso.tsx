// Validación del prototipo isométrico (?prototipo=iso). Dibuja el cuarto y el personaje horneados
// (herramientas/iso-bake.ts) en Canvas2D con zoom entero y nearest, recoloreados con el mismo pieza()
// del juego y el tinte multiply de día/noche. No toca motor.ts: es una pantalla aparte para validar
// proyección, recoloreado baked y rendimiento en Chromebook antes de comprometer el motor.
import { useEffect, useRef, useState } from "react";
import { pieza, piezaYa, precargar, TINTES } from "../lienzo/arte";
import "./PrototipoIso.css";

const DIRS = ["se", "sw", "ne", "nw"] as const;
type Dir = (typeof DIRS)[number];
const LUZ: Record<string, string | null> = { manana: null, tarde: "#ffe6c4", noche: "#6f7fb8" };
const W = 640, H = 448;
const IDS = [
  "lugar_iso/fondo", "lugar_iso/cama", "lugar_iso/ropero",
  ...DIRS.flatMap((d) => [`personaje_iso/cuerpo_${d}`, `personaje_iso/cabello_${d}`, `personaje_iso/ropa_${d}`]),
];

export function PrototipoIso() {
  const [piel, setPiel] = useState(0);
  const [cabello, setCabello] = useState(0);
  const [playera, setPlayera] = useState(0);
  const [tinte, setTinte] = useState(1);
  const [hora, setHora] = useState("manana");
  const [dir, setDir] = useState<Dir>("se");
  const [zoom, setZoom] = useState(1);
  const [stress, setStress] = useState(1);
  const [fps, setFps] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pos = useRef({ x: 320, y: 300 });
  const listo = useRef(false);

  useEffect(() => { precargar(IDS).then(() => { listo.current = true; }); }, []);

  // Calienta el cache recoloreado; el loop dibuja con piezaYa (sync).
  useEffect(() => {
    const tinteColor = TINTES[tinte];
    Promise.all([
      pieza("lugar_iso/fondo"),
      pieza("lugar_iso/cama", { tinte: tinteColor }),
      pieza("lugar_iso/ropero", { tinte: tinteColor }),
      pieza(`personaje_iso/cuerpo_${dir}`, { piel }),
      pieza(`personaje_iso/cabello_${dir}`, { cabello }),
      pieza(`personaje_iso/ropa_${dir}`, { playera }),
    ]).then(() => { listo.current = true; });
  }, [piel, cabello, playera, tinte, dir]);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    let raf = 0, ultimo = performance.now(), cuadros = 0, tFps = ultimo;
    const dibuja = (ahora: number) => {
      raf = requestAnimationFrame(dibuja);
      cuadros++;
      if (ahora - tFps >= 500) { setFps(Math.round(cuadros * 1000 / (ahora - tFps))); cuadros = 0; tFps = ahora; }
      if (!listo.current) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);
      const fondo = piezaYa("lugar_iso/fondo");
      if (fondo) ctx.drawImage(fondo, 0, 0);
      const tinteColor = TINTES[tinte];
      const cama = piezaYa("lugar_iso/cama", { tinte: tinteColor });
      const ropero = piezaYa("lugar_iso/ropero", { tinte: tinteColor });
      const cuerpo = piezaYa(`personaje_iso/cuerpo_${dir}`, { piel });
      const pelo = piezaYa(`personaje_iso/cabello_${dir}`, { cabello });
      const ropa = piezaYa(`personaje_iso/ropa_${dir}`, { playera });
      // Orden pintor por la base (y). El personaje principal se mueve con flechas.
      const entidades: { y: number; d: () => void }[] = [];
      if (ropero) entidades.push({ y: 190, d: () => ctx.drawImage(ropero, 120 - 64, 190 - 192) });
      if (cama) entidades.push({ y: 360, d: () => ctx.drawImage(cama, 470 - 96, 360 - 160) });
      const prota = (x: number, y: number) => {
        if (cuerpo) ctx.drawImage(cuerpo, x - 64, y - 160);
        if (ropa) ctx.drawImage(ropa, x - 64, y - 160);
        if (pelo) ctx.drawImage(pelo, x - 64, y - 160);
      };
      entidades.push({ y: pos.current.y, d: () => prota(pos.current.x, pos.current.y) });
      for (let i = 1; i < stress; i++) {
        const x = 80 + (i * 106) % 500, y = 220 + (i * 74) % 180;
        entidades.push({ y, d: () => prota(x, y) });
      }
      entidades.sort((a, b) => a.y - b.y).forEach((e) => e.d());
      const luz = LUZ[hora];
      if (luz) {
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = luz;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      ultimo = ahora;
    };
    raf = requestAnimationFrame(dibuja);
    const tecla = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      const p = pos.current, paso = e.shiftKey ? 16 : 8;
      let used = true;
      if (e.key === "ArrowLeft") p.x -= paso;
      else if (e.key === "ArrowRight") p.x += paso;
      else if (e.key === "ArrowUp") p.y -= paso;
      else if (e.key === "ArrowDown") p.y += paso;
      else used = false;
      if (used) e.preventDefault();
    };
    const tocar = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      pos.current = {
        x: Math.max(40, Math.min(W - 40, (e.clientX - r.left) / r.width * W)),
        y: Math.max(120, Math.min(H - 10, (e.clientY - r.top) / r.height * H)),
      };
    };
    window.addEventListener("keydown", tecla);
    c.addEventListener("pointerdown", tocar);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", tecla); c.removeEventListener("pointerdown", tocar); };
  }, [piel, cabello, playera, tinte, hora, dir, stress]);

  const sel = (label: string, val: number, set: (n: number) => void, n: number) => (
    <label>{label}
      <select value={val} onChange={(e) => set(+e.target.value)}>
        {Array.from({ length: n }, (_, i) => <option key={i} value={i}>{i}</option>)}
      </select>
    </label>
  );

  return (
    <div className="iso">
      <h1>Prototipo isométrico · Sims GBA</h1>
      <p className="iso-nota">Banco de pruebas del estilo isométrico (no es el juego aún). Toca el canvas o usa flechas para mover al personaje; los selectores recolorean y cambian la luz. {fps} FPS.</p>
      <div className="iso-controles">
        {sel("Piel", piel, setPiel, 8)}
        {sel("Cabello", cabello, setCabello, 6)}
        {sel("Playera", playera, setPlayera, 5)}
        {sel("Tinte muebles", tinte, setTinte, TINTES.length)}
        <label>Hora
          <select value={hora} onChange={(e) => setHora(e.target.value)}>
            <option value="manana">mañana</option><option value="tarde">tarde</option><option value="noche">noche</option>
          </select>
        </label>
        <label>Dirección
          <select value={dir} onChange={(e) => setDir(e.target.value as Dir)}>
            {DIRS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        {sel("Zoom", zoom, setZoom, 4)}
        {sel("Estrés (personajes)", stress, setStress, 60)}
      </div>
      <canvas ref={canvas} width={W} height={H} style={{ width: W * (zoom + 1), imageRendering: "pixelated" }} />
    </div>
  );
}