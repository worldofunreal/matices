// Procedural sound effects using Web Audio API. Respects estado().opciones.efectos (0 to 5).
import { estado } from "../datos/guardado";

type NavigatorWithActivation = Navigator & { userActivation?: { hasBeenActive: boolean } };

let ctx: AudioContext | null = null;
let listenerVisibilidad = false;
let temporizadorSuspension: number | null = null;
let pendiente: { id: number; pedido: number; fn: (c: AudioContext, vol: number) => void; vol: number } | null = null;
let siguienteId = 0;
let ultimoProximidad = 0;

function programarSuspension() {
  if (temporizadorSuspension !== null) window.clearTimeout(temporizadorSuspension);
  temporizadorSuspension = window.setTimeout(() => {
    temporizadorSuspension = null;
    if (ctx && ctx.state === "running") void ctx.suspend();
  }, 2500);
}

function suspenderSiActivo() {
  if (temporizadorSuspension !== null) {
    window.clearTimeout(temporizadorSuspension);
    temporizadorSuspension = null;
  }
  pendiente = null;
  if (ctx && ctx.state === "running") void ctx.suspend();
}

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (document.hidden) return null;
  const nav = navigator as NavigatorWithActivation;
  if (nav.userActivation && !nav.userActivation.hasBeenActive) return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  }
  if (ctx && !listenerVisibilidad) {
    listenerVisibilidad = true;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) suspenderSiActivo();
    });
  }
  return ctx;
}

function volumenEfectos(): number {
  const nivel = estado().opciones?.efectos ?? 3;
  // 0 is mute, 1..5 scales from 0.08 to 0.45
  if (nivel <= 0) return 0;
  return 0.08 + (nivel - 1) * 0.09;
}

function reproducir(fn: (c: AudioContext, vol: number) => void) {
  const vol = volumenEfectos();
  if (vol <= 0) {
    suspenderSiActivo();
    return;
  }
  const c = getContext();
  if (!c) return;

  if (c.state === "running") {
    pendiente = null;
    fn(c, vol);
    programarSuspension();
    return;
  }

  if (c.state === "suspended") {
    const id = ++siguienteId;
    pendiente = { id, pedido: performance.now(), fn, vol };
    void c.resume().then(() => {
      const p = pendiente;
      if (!p || p.id !== id) return;
      pendiente = null;
      if (!ctx || ctx.state !== "running" || document.hidden || performance.now() - p.pedido > 150) {
        if (ctx && ctx.state === "running") void ctx.suspend();
        return;
      }
      p.fn(ctx, p.vol);
      programarSuspension();
    }).catch(() => {
      if (pendiente?.id === id) pendiente = null;
    });
  }
}

function tono(
  c: AudioContext,
  t0: number,
  tipo: OscillatorType,
  freqInicio: number,
  freqFin: number | null,
  rampFreqFin: number,
  picoVol: number,
  tPico: number,
  tFin: number,
) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  const fin = t0 + tFin;

  osc.type = tipo;
  osc.frequency.setValueAtTime(freqInicio, t0);
  if (freqFin !== null) {
    osc.frequency.exponentialRampToValueAtTime(freqFin, t0 + rampFreqFin);
  }

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, picoVol), t0 + tPico);
  gain.gain.exponentialRampToValueAtTime(0.0001, Math.max(t0 + tPico + 0.005, fin - 0.008));
  gain.gain.linearRampToValueAtTime(0, fin);

  osc.connect(gain);
  gain.connect(c.destination);

  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };

  osc.start(t0);
  osc.stop(fin);
}

// Level 1: Warm 2-note chime (marimba style, e.g. C5 -> G5) on new active story mission or major step
export function sonarMision() {
  reproducir((c, vol) => {
    const t0 = c.currentTime;
    const notas = [523.25, 783.99]; // C5, G5
    notas.forEach((freq, idx) => {
      tono(c, t0 + idx * 0.11, "sine", freq, null, 0, vol * 0.9, 0.02, 0.3);
    });
  });
}

// Level 2: Discrete soft bubble pop when approaching an optional nearby interaction (pet, mirror, bed)
export function sonarProximidad() {
  const ahora = performance.now();
  if (ahora - ultimoProximidad < 400) return;
  reproducir((c, vol) => {
    const tAhora = performance.now();
    if (tAhora - ultimoProximidad < 400) return;
    ultimoProximidad = tAhora;
    tono(c, c.currentTime, "sine", 380, 620, 0.08, vol * 0.55, 0.015, 0.1);
  });
}

// Level 3: Soft subtle wooden click when inspecting an environmental object or advancing dialogue
export function sonarToque() {
  reproducir((c, vol) => {
    tono(c, c.currentTime, "triangle", 240, 120, 0.04, vol * 0.45, 0.008, 0.05);
  });
}

// Physical character action: Jump (springy rising pitch)
export function sonarSalto() {
  reproducir((c, vol) => {
    tono(c, c.currentTime, "sine", 180, 360, 0.14, vol * 0.6, 0.02, 0.18);
  });
}

// Physical character action: Combo Step 1 - Quick Jab
export function sonarGolpe1() {
  reproducir((c, vol) => {
    tono(c, c.currentTime, "triangle", 320, 110, 0.08, vol * 0.7, 0.008, 0.11);
  });
}

// Physical character action: Combo Step 2 - Heavy Cross
export function sonarGolpe2() {
  reproducir((c, vol) => {
    tono(c, c.currentTime, "triangle", 260, 70, 0.1, vol * 0.85, 0.01, 0.14);
  });
}

// Physical character action: Combo Step 3 - Finisher Kick with wind whoosh
export function sonarPatadaRemate() {
  reproducir((c, vol) => {
    const t0 = c.currentTime;
    const osc1 = c.createOscillator();
    const osc2 = c.createOscillator();
    const gain = c.createGain();
    const fin = t0 + 0.19;

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(220, t0);
    osc1.frequency.exponentialRampToValueAtTime(45, t0 + 0.15);

    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(140, t0);
    osc2.frequency.exponentialRampToValueAtTime(35, t0 + 0.16);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.95), t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, fin - 0.008);
    gain.gain.linearRampToValueAtTime(0, fin);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(c.destination);

    osc1.onended = () => osc1.disconnect();
    osc2.onended = () => {
      osc2.disconnect();
      gain.disconnect();
    };

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(fin);
    osc2.stop(fin);
  });
}

// Physical character action: Ground Pound / Jump Landing Impact
export function sonarImpactoCaida() {
  reproducir((c, vol) => {
    tono(c, c.currentTime, "sine", 150, 38, 0.16, vol * 0.9, 0.012, 0.22);
  });
}

// Compatibility aliases
export const sonarGolpe = sonarGolpe1;
export const sonarPatada = sonarPatadaRemate;
