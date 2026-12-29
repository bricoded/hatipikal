/** Optional room tone: a soft chord that darkens through the day, and the heart at 22:00. Off until asked for. */
let ac, master, lp, on = false, last = 0;
export function toggleSound() {
  if (!ac) {
    ac = new AudioContext(); master = ac.createGain(); master.gain.value = 0; lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 0.4; lp.connect(master); master.connect(ac.destination);
    [[110, .16], [164.81, .11], [220, .08], [277.18, .05], [329.63, .035]].forEach(([f, g], i) => { for (const d of [-3, 3]) { const o = ac.createOscillator(), a = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = i < 2 ? "sine" : "triangle"; o.frequency.value = f; o.detune.value = d; a.gain.value = g * .5; l.frequency.value = .04 + i * .017 + d * .002; lg.gain.value = g * .28; l.connect(lg).connect(a.gain); o.connect(a).connect(lp); o.start(); l.start(); } });
  }
  on = !on; ac.resume(); master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(on ? .5 : 0, ac.currentTime, .5); return on;
}
export function soundTick(p, beat) {
  if (!on) return; lp.frequency.setTargetAtTime(420 + 1500 * Math.exp(-Math.pow((p - 2.6) / 1.9, 2)), ac.currentTime, .4);
  if (p > 5.6 && p < 6.6 && beat > .5 && ac.currentTime - last > .16) { last = ac.currentTime; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(74, last); o.frequency.exponentialRampToValueAtTime(38, last + .16); g.gain.setValueAtTime(.0001, last); g.gain.exponentialRampToValueAtTime(.55, last + .015); g.gain.exponentialRampToValueAtTime(.0001, last + .26); o.connect(g).connect(master); o.start(last); o.stop(last + .3); }
}
export const silence = (hide) => { if (ac && on) master.gain.setTargetAtTime(hide ? 0 : .5, ac.currentTime, .2); };
