// audio.js — synthesized WebAudio SFX plus a small arpeggio loop. No audio files.
// Everything is an oscillator or filtered noise made at play time; M mutes.
export function createAudio() {
  const a = { ctx: null, muted: false, musicOn: false, musicStep: 0, musicTimer: 0 };

  a.ensure = () => {
    if (!a.ctx) {
      try {
        a.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        a.ctx = null;
      }
    }
    if (a.ctx && a.ctx.state === 'suspended') a.ctx.resume().catch(() => {});
  };

  const tone = (freq, dur, type, vol, slideTo) => {
    if (!a.ctx || a.muted) return;
    const t0 = a.ctx.currentTime;
    const o = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(a.ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  };

  const noise = (dur, vol, low) => {
    if (!a.ctx || a.muted) return;
    const t0 = a.ctx.currentTime;
    const len = Math.floor(a.ctx.sampleRate * dur);
    const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.ctx.createBufferSource();
    src.buffer = buf;
    const f = a.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = low || 1200;
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f).connect(g).connect(a.ctx.destination);
    src.start(t0);
  };

  a.shoot = () => tone(720, 0.08, 'square', 0.05, 240);
  a.boom = () => {
    noise(0.35, 0.25, 900);
    tone(120, 0.3, 'sine', 0.2, 40);
  };
  a.hit = () => tone(180, 0.07, 'triangle', 0.12, 90);
  a.alarm = () => {
    tone(520, 0.12, 'sawtooth', 0.12);
    setTimeout(() => tone(392, 0.14, 'sawtooth', 0.12), 110);
  };
  a.fanfare = () => {
    [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.12), i * 90));
  };
  a.gameover = () => {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sawtooth', 0.1), i * 160));
  };
  a.powerup = () => tone(880, 0.1, 'sine', 0.1, 1320);

  const SCALE = [220, 261.6, 293.7, 329.6, 392, 440];
  a.startMusic = () => {
    a.musicOn = true;
  };
  a.stopMusic = () => {
    a.musicOn = false;
  };
  a.tickMusic = (now) => {
    if (!a.musicOn || !a.ctx || a.muted) return;
    if (now - a.musicTimer < 230) return;
    a.musicTimer = now;
    const f = SCALE[a.musicStep % SCALE.length] * (a.musicStep % 12 >= 6 ? 2 : 1);
    tone(f, 0.22, 'sine', 0.035);
    a.musicStep++;
  };
  a.toggleMute = () => {
    a.muted = !a.muted;
    return a.muted;
  };
  return a;
}
