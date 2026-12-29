import { state } from '../state/gameState.js';

let actx = null;
let bgmEnabled = true;
let bgmTimer = null;
let bgmToken = 0;
let bgmStarting = false;
let stepIdx = 0;

const MELODY = [
  523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 659.25,
  523.25, 0, 392.00, 0,      440.00, 493.88, 523.25, 0,
  587.33, 0, 698.46, 880.00, 783.99, 0, 659.25, 523.25,
  587.33, 659.25, 587.33, 493.88, 523.25, 0, 0, 0
];
const BASS = [
  130.81, 0, 196.00, 0, 130.81, 0, 196.00, 0,
  146.83, 0, 220.00, 0, 196.00, 0, 246.94, 0,
  174.61, 0, 261.63, 0, 164.81, 0, 246.94, 0,
  196.00, 0, 246.94, 0, 130.81, 196.00, 130.81, 0
];

function ensureCtx() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}

function playTone(freq, type = 'sine', duration = 0.12, gainVal = 0.12, slideTo = null) {
  try {
    const c = ensureCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + duration);
    gain.gain.setValueAtTime(gainVal, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duration);
  } catch (e) {}
}

function playBgmStep(token) {
  if (!bgmEnabled || token !== bgmToken) return;
  if (bgmTimer) {
    clearTimeout(bgmTimer);
    bgmTimer = null;
  }
  try {
    const c = ensureCtx();
    const now = c.currentTime;
    const mFreq = MELODY[stepIdx % MELODY.length];
    const bFreq = BASS[stepIdx % BASS.length];

    if (mFreq > 0) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(mFreq, now);
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    if (bFreq > 0) {
      const oscB = c.createOscillator();
      const gB = c.createGain();
      oscB.type = 'sine';
      oscB.frequency.setValueAtTime(bFreq, now);
      gB.gain.setValueAtTime(0.055, now);
      gB.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      oscB.connect(gB);
      gB.connect(c.destination);
      oscB.start(now);
      oscB.stop(now + 0.19);
    }

    stepIdx = (stepIdx + 1) % MELODY.length;
  } catch (e) {}

  if (!bgmEnabled || token !== bgmToken) return;
  const isHurry = (!state.practiceMode && state.timeLeft <= 20 && state.timeLeft > 0) || state.stage >= 3;
  const stepMs = isHurry ? 175 : 210;
  bgmTimer = setTimeout(() => playBgmStep(token), stepMs);
}

export const sfx = {
  pick:       () => playTone(520, 'sine', 0.09, 0.12, 740),
  place:      () => playTone(380, 'triangle', 0.09, 0.12, 260),
  throwItem:  () => playTone(320, 'sine', 0.15, 0.12, 680),
  catchItem:  () => playTone(620, 'triangle', 0.12, 0.14, 920),
  scan:       () => { playTone(880, 'square', 0.07, 0.08); setTimeout(() => playTone(1180, 'square', 0.09, 0.08), 75); },
  bagDone:    () => { playTone(523, 'triangle', 0.1, 0.14); setTimeout(() => playTone(659, 'triangle', 0.1, 0.14), 90); setTimeout(() => playTone(784, 'triangle', 0.16, 0.14), 180); },
  deliver:    () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 'triangle', 0.14, 0.15), i * 85)); },
  caughtLost: () => { playTone(420, 'sawtooth', 0.16, 0.1, 210); },
  cartHit:    () => {
    playTone(230, 'triangle', 0.11, 0.16, 95);
    playTone(980, 'square', 0.06, 0.07, 640);
    setTimeout(() => playTone(520, 'sine', 0.10, 0.11, 780), 85);
  },
  rescue:     () => { playTone(587, 'sine', 0.1, 0.14); setTimeout(() => playTone(880, 'sine', 0.18, 0.14), 100); },
  startBgm() {
    if (!bgmEnabled || bgmStarting) return;
    bgmStarting = true;
    this.stopBgm();
    const token = ++bgmToken;
    try { ensureCtx(); } catch (e) {}
    playBgmStep(token);
    bgmStarting = false;
  },
  stopBgm() {
    bgmToken++;
    if (bgmTimer) {
      clearTimeout(bgmTimer);
      bgmTimer = null;
    }
  },
  toggleBgm() {
    bgmEnabled = !bgmEnabled;
    if (bgmEnabled) this.startBgm();
    else this.stopBgm();
    return bgmEnabled;
  },
  isBgmEnabled: () => bgmEnabled
};