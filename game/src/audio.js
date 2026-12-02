// audio.js — all sound is synthesized with WebAudio. No audio files, no network.
export function createAudio() {
  const a = {
    ctx: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
  };

  function ensure() {
    if (a.ctx) return a.ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      a.ctx = new AC();
    } catch {
      return null;
    }
    return a.ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (a.muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch { /* audio is decoration; never break the game */ }
  }

  a.unlock = () => { ensure(); };
  a.shoot = () => tone(880, 0.07, 'square', 0.05, 320);
  a.boom = () => { tone(160, 0.4, 'sawtooth', 0.16, 40); tone(70, 0.5, 'sine', 0.2, 30); };
  a.hit = () => tone(220, 0.25, 'sawtooth', 0.14, 90);
  a.alarm = () => { tone(520, 0.16, 'square', 0.1, 520); setTimeout(() => tone(390, 0.2, 'square', 0.1), 140); };
  a.waveClear = () => { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.1), i * 90)); };
  a.gameOver = () => { [392, 311, 233, 175].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.12), i * 180)); };
  a.power = () => { tone(660, 0.1, 'sine', 0.09, 990); };
  a.toggleMute = () => { a.muted = !a.muted; return a.muted; };

  // Quiet ember arpeggio: one soft note every 260 ms while playing.
  const SCALE = [220, 262, 330, 392, 330, 262];
  a.startMusic = () => {
    if (a.musicTimer) return;
    a.musicTimer = setInterval(() => {
      if (a.muted) return;
      const ctx = a.ctx;
      if (!ctx || ctx.state === 'suspended') return;
      a.musicStep = (a.musicStep + 1) % SCALE.length;
      tone(SCALE[a.musicStep], 0.24, 'sine', 0.022);
    }, 260);
  };
  a.stopMusic = () => {
    if (a.musicTimer) { clearInterval(a.musicTimer); a.musicTimer = null; }
  };

  return a;
}
