// The one place that draws in 3D. The whole game shares a single WebGL context: the world uses its canvas directly,
// and the pictures of a character on the screens (lienzo/Personaje.tsx) are drawn on it
// for an instant and copied to their own canvas.
import { ColorManagement, LinearSRGBColorSpace, MeshBasicMaterial, PerspectiveCamera, Scene, WebGLRenderer, type Object3D } from "three";

ColorManagement.enabled = false; // the colors are the ones written in the code, as in the rest of the interface

// The light is already in the colors (molde.ts), so this material only multiplies by the hour of the day.
export const MATERIAL = new MeshBasicMaterial({ vertexColors: true });
export const TENUE = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });

let pintor: WebGLRenderer | null | undefined;
// Null where the browser cannot draw in 3D (its graphics are turned off): the world says so (pantallas/Mundo.tsx).
export function elPintor(): WebGLRenderer | null {
  if (pintor === undefined) {
    try {
      pintor = new WebGLRenderer({ antialias: true, alpha: true, stencil: false, powerPreference: "low-power" });
      pintor.outputColorSpace = LinearSRGBColorSpace;
    } catch {
      pintor = null;
    }
  }
  return pintor;
}

// The world draws itself again after a picture was made on its canvas.
let repintarMundo: (() => void) | null = null;
export const alPedirMundo = (f: (() => void) | null) => (repintarMundo = f);

const camara = new PerspectiveCamera(24, 1, 0.1, 50);
const escena = new Scene();

export interface Encuadre {
  centro: number; // the height it looks at
  distancia: number;
  desde?: number; // how much higher the camera is than what it looks at
}

// One picture of `figura` on a canvas of the page, `w` × `h` CSS pixels, with no background.
export function retratar(c: HTMLCanvasElement, w: number, h: number, figura: Object3D, { centro, distancia, desde = 0.25 }: Encuadre) {
  const p = elPintor();
  if (!p) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const [pw, ph] = [Math.round(w * dpr), Math.round(h * dpr)];
  if (c.width !== pw || c.height !== ph) (c.width = pw), (c.height = ph);
  const g = p.domElement;
  if (g.width < pw || g.height < ph) p.setPixelRatio(1), p.setSize(Math.max(g.width, pw), Math.max(g.height, ph), false);
  const k = p.getPixelRatio();
  camara.aspect = w / h;
  camara.position.set(0, centro + desde, distancia);
  camara.lookAt(0, centro, 0);
  camara.updateProjectionMatrix();
  MATERIAL.color.set("#ffffff");
  p.setClearColor(0, 0);
  // Three counts from the bottom; the copy counts from the top.
  p.setViewport(0, 0, pw / k, ph / k);
  p.setScissor(0, 0, pw / k, ph / k);
  p.setScissorTest(true);
  escena.add(figura);
  p.render(escena, camara);
  escena.remove(figura);
  p.setScissorTest(false);
  const x = c.getContext("2d")!;
  x.clearRect(0, 0, pw, ph);
  x.drawImage(g, 0, g.height - ph, pw, ph, 0, 0, pw, ph);
  repintarMundo?.();
}
