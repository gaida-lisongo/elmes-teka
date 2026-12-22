/**
 * Son de notification synthétisé avec Web Audio (aucun fichier) : deux notes
 * sinusoïdales montantes, ~250 ms, fondu d'entrée et de sortie, volume modéré.
 * Navigateur uniquement ; tout échec est rattrapé en silence.
 */

const MUTE_KEY = "elmes-notification-muted";
const MIN_GAP_MS = 3000;

let ctx: AudioContext | null = null;
let lastPlayed = 0;
let unlockBound = false;

function getCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    return ctx;
  } catch {
    return null;
  }
}

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* stockage indisponible */
  }
}

/** Débloque l'audio au premier clic ou à la première touche (restriction des navigateurs). */
export function bindAudioUnlock() {
  if (unlockBound || typeof window === "undefined") return;
  unlockBound = true;
  const unlock = () => {
    const c = getCtx();
    if (c && c.state === "suspended") c.resume().catch(() => {});
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

/** Joue le son ; renvoie true s'il a été lancé (faux : muet, rafale ou audio bloqué). */
export function playNotificationSound(): boolean {
  try {
    if (typeof window === "undefined" || isSoundMuted()) return false;
    const t = Date.now();
    if (t - lastPlayed < MIN_GAP_MS) return false;
    const c = getCtx();
    if (!c || c.state !== "running") return false;
    lastPlayed = t;
    const start = c.currentTime;
    [[784, 0], [1047, 0.11]].forEach(([freq, offset]) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const s = start + offset;
      gain.gain.setValueAtTime(0.0001, s);
      gain.gain.linearRampToValueAtTime(0.12, s + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.14);
      osc.connect(gain).connect(c.destination);
      osc.start(s);
      osc.stop(s + 0.15);
    });
    return true;
  } catch {
    return false;
  }
}
