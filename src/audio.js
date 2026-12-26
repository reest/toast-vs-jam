// All sound is synthesised: no audio files. Tunes are original.
let ac, master, music, eng, engF, engG, timer, step = 0, next = 0, song = 0, fast = false, muted = false;
const SONGS = [
  { bpm: 138, bass: [36, 36, 43, 36, 41, 41, 48, 41, 43, 43, 50, 43, 36, 43, 40, 38], lead: [76, 0, 79, 76, 0, 72, 74, 0, 77, 0, 81, 77, 0, 72, 77, 79, 79, 0, 83, 79, 0, 74, 79, 0, 76, 79, 84, 0, 79, 76, 74, 72], wave: 'triangle' },
  { bpm: 126, bass: [38, 38, 45, 38, 38, 45, 36, 36, 43, 43, 50, 43, 45, 45, 40, 37], lead: [74, 77, 0, 81, 0, 77, 74, 0, 72, 0, 74, 77, 0, 74, 69, 0, 67, 70, 0, 74, 0, 70, 67, 0, 69, 0, 73, 76, 0, 73, 69, 0], wave: 'square' },
  { bpm: 146, bass: [33, 45, 33, 45, 29, 41, 29, 41, 36, 48, 36, 48, 31, 43, 32, 44], lead: [81, 0, 0, 76, 0, 84, 0, 81, 77, 0, 0, 72, 0, 81, 0, 77, 79, 0, 0, 76, 0, 84, 0, 79, 79, 0, 74, 0, 80, 0, 76, 0], wave: 'sine' },
];
const hz = m => 440 * 2 ** ((m - 69) / 12);
function tone(f, t, d, type = 'square', v = .15, to = null, out = master) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02); }
let nb; function noise(t, d, v, f = 3000, type = 'highpass', out = master) { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); s.buffer = nb; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .5, d + .02); }
function pump() {
  if (!ac || ac.state !== 'running') return; const S = SONGS[song], st = 60 / (S.bpm * (fast ? 1.14 : 1)) / 2; if (next < ac.currentTime) next = ac.currentTime + .05;
  while (next < ac.currentTime + .2) {
    const i = step % 32; tone(hz(S.bass[i >> 1]), next, st * .9, 'triangle', .24, null, music); if (S.lead[i]) { tone(hz(S.lead[i]), next, st * 1.6, S.wave, S.wave === 'square' ? .05 : .11, null, music); if (step % 64 > 31) tone(hz(S.lead[i] - 12), next, st, 'triangle', .07, null, music); }
    if (i % 4 === 0) tone(120, next, .1, 'sine', .3, 45, music); if (i % 4 === 2) noise(next, .08, .09, 1800, 'bandpass', music); noise(next, .03, i % 2 ? .035 : .018, 7000, 'highpass', music); next += st; step++;
  }
}
export const audio = {
  get muted() { return muted; },
  unlock() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : .8; master.connect(ac.destination); music = ac.createGain(); music.gain.value = .55; music.connect(master); eng = ac.createOscillator(); eng.type = 'sawtooth'; engF = ac.createBiquadFilter(); engF.frequency.value = 400; engG = ac.createGain(); engG.gain.value = 0; eng.connect(engF).connect(engG).connect(master); eng.start(); } if (ac.state !== 'running') ac.resume(); } catch { } },
  mute(m) { muted = m; if (master) master.gain.value = m ? 0 : .8; },
  suspend() { ac?.suspend(); }, resume() { ac?.resume(); },
  play(n) { song = n; step = 0; next = 0; fast = false; clearInterval(timer); timer = setInterval(pump, 60); }, hurry(b) { fast = b; }, stop() { clearInterval(timer); this.engine(0, 0); },
  engine(v, on = 1, drift = 0) { if (!ac) return; const t = ac.currentTime; eng.frequency.setTargetAtTime(48 + v * 2.3 + drift * 12, t, .05); engF.frequency.setTargetAtTime(260 + v * 16, t, .05); engG.gain.setTargetAtTime(on * (.035 + v * .0009), t, .08); },
  fx(n) {
    if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
    ({ hop: () => tone(260, t, .16, 'square', .09, 560), land: () => noise(t, .08, .12, 500, 'lowpass'), berry: () => { tone(1050, t, .07, 'square', .06); tone(1400, t + .05, .12, 'square', .06); }, crunch: () => { noise(t, .18, .35, 1500, 'bandpass'); noise(t + .05, .14, .25, 2600, 'bandpass'); }, item: () => [0, .07, .14].forEach((d, i) => tone(620 + i * 180, t + d, .12, 'triangle', .16)), tick: () => tone(900, t, .03, 'square', .04), boost: () => { tone(170, t, .5, 'sawtooth', .14, 760); noise(t, .45, .16, 900, 'bandpass'); }, launch: () => { tone(1900, t, .25, 'triangle', .2); tone(200, t, .5, 'square', .1, 900); }, hit: () => { tone(420, t, .5, 'sawtooth', .17, 70); noise(t, .3, .25, 700, 'lowpass'); }, throw: () => tone(700, t, .25, 'triangle', .18, 220), shield: () => { tone(520, t, .3, 'sine', .18, 1040); }, sneeze: () => { noise(t, .1, .1, 3000); noise(t + .16, .3, .35, 1400, 'bandpass'); }, spark: () => tone(1300, t, .09, 'square', .07, 1900), splash: () => { noise(t, .5, .35, 700, 'lowpass'); tone(300, t, .35, 'sine', .15, 90); }, count: () => tone(440, t, .2, 'square', .14), go: () => { tone(880, t, .5, 'square', .14); tone(1320, t, .5, 'triangle', .14); }, lap: () => [72, 76, 79, 84].forEach((m, i) => tone(hz(m), t + i * .08, .16, 'square', .09)), win: () => [72, 72, 76, 79, 76, 79, 84].forEach((m, i) => tone(hz(m), t + i * .12, .25, 'square', .1)), lose: () => [67, 65, 63, 60].forEach((m, i) => tone(hz(m), t + i * .2, .3, 'triangle', .16)) })[n]?.();
  },
};
