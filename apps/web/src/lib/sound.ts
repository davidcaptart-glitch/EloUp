import { Chess, type Move } from "chess.js";
import { play } from "./chess";

// Every sound is synthesised, so there are no audio files or licences to carry.

export type Sound = "move" | "capture" | "castle" | "check" | "end" | "wrong";

/** What going from one position to the next sounds like. Null if `uci` does not
 *  lead there: taking a move back or jumping around a game is silent. */
export function soundOf(before: string, uci: string, after: string): Sound | null {
  let chess: Chess;
  let move: Move | null;
  try {
    chess = new Chess(before);
    move = play(chess, uci);
  } catch {
    return null;
  }
  if (!move || chess.fen().split(" ")[0] !== after.split(" ")[0]) return null;
  if (chess.isGameOver()) return "end";
  if (chess.inCheck()) return "check";
  if (move.isKingsideCastle() || move.isQueensideCastle()) return "castle";
  return move.captured ? "capture" : "move";
}

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

/** A piece landing on wood: a click of filtered noise over a short low thump. */
function knock(at: number, pitch: number, volume: number) {
  const c = ctx!;
  if (!noise) {
    noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.08), c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const click = c.createBufferSource();
  click.buffer = noise;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = pitch * 6;
  band.Q.value = 1.1;
  const clickGain = c.createGain();
  clickGain.gain.setValueAtTime(volume, at);
  clickGain.gain.exponentialRampToValueAtTime(0.001, at + 0.045);
  click.connect(band).connect(clickGain).connect(c.destination);
  click.start(at);

  const body = c.createOscillator();
  body.type = "triangle";
  body.frequency.setValueAtTime(pitch * 1.5, at);
  body.frequency.exponentialRampToValueAtTime(pitch, at + 0.03);
  const bodyGain = c.createGain();
  bodyGain.gain.setValueAtTime(volume * 0.9, at);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, at + 0.11);
  body.connect(bodyGain).connect(c.destination);
  body.start(at);
  body.stop(at + 0.12);
}

function tone(at: number, frequency: number, length: number, volume: number) {
  const c = ctx!;
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.value = frequency;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

const PLAY: Record<Sound, (t: number) => void> = {
  move: (t) => knock(t, 190, 0.5),
  capture: (t) => { knock(t, 300, 0.6); knock(t + 0.055, 170, 0.6); },
  castle: (t) => { knock(t, 200, 0.5); knock(t + 0.13, 180, 0.5); },
  check: (t) => { knock(t, 210, 0.5); tone(t + 0.03, 880, 0.18, 0.12); },
  end: (t) => { knock(t, 190, 0.5); [523, 659, 784].forEach((f, i) => tone(t + 0.1 + i * 0.11, f, 0.4, 0.12)); },
  wrong: (t) => { tone(t, 233, 0.16, 0.16); tone(t + 0.12, 175, 0.24, 0.16); },
};

export function playSound(sound: Sound): void {
  if (typeof AudioContext === "undefined") return;
  try {
    ctx ??= new AudioContext();
    // Browsers keep audio suspended until the first tap.
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    PLAY[sound](ctx.currentTime + 0.005);
  } catch {
    // A move must never fail because the device has no audio.
  }
}
