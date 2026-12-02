// audio.js — synthesized WebAudio SFX + a quiet arpeggio loop. No audio
// files, no network. The context is created lazily on the first gesture so
// headless / screenshot runs stay silent, and every call is guarded so a
// missing AudioContext can never break the game.
export function createAudio() {
  const a = { ctx: null, muted: false, musicStep: 0, musicTimer: 0 };

  a.unlock = () => {
    try {
      if (!a.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        a.ctx = new AC();
      }
      if (a.ctx.state === 'suspended') void a.ctx.resume();
    } catch { /* audio unavailable — game stays silent */ }
  };

  function tone(freq, dur, type, vol, slideTo = 0, delay = 0) {
    if (!a.ctx || a.muted) return;
    try {
      const t0 = a.ctx.currentTime + delay;
      const o = a.ctx.createOscillator();
      const g = a.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(a.ctx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch { /* ignore */ }
  }

  a.shoot = () => tone(880, 0.07, 'square', 0.05, 320);
  a.kill = () => { tone(520, 0.12, 'triangle', 0.09, 180); tone(1040, 0.08, 'sine', 0.05, 0, 0.02); };
  a.bomb = () => { tone(160, 0.5, 'sawtooth', 0.14, 40); tone(60, 0.6, 'sine', 0.16, 30); };
  a.alarm = () => { tone(220, 0.3, 'sawtooth', 0.12, 110); tone(220, 0.3, 'sawtooth', 0.12, 110, 0.32); };
  a.wave = () => { tone(392, 0.12, 'triangle', 0.08); tone(523, 0.12, 'triangle', 0.08, 0, 0.1); tone(659, 0.2, 'triangle', 0.09, 0, 0.2); };
  a.power = () => { tone(660, 0.1, 'sine', 0.09, 990); tone(990, 0.14, 'sine', 0.07, 1320, 0.08); };
  a.overheat = () => tone(140, 0.25, 'square', 0.07, 90);

  // Quiet minor arpeggio, one note per step, only while playing.
  a.music = (dt) => {
    if (!a.ctx || a.muted) return;
    a.musicTimer -= dt;
    if (a.musicTimer > 0) return;
    a.musicTimer = 0.24;
    const scale = [220, 261.63, 329.63, 392, 329.63, 261.63];
    tone(scale[a.musicStep % scale.length], 0.22, 'sine', 0.028);
    a.musicStep += 1;
  };

  a.toggleMute = () => {
    a.muted = !a.muted;
    return a.muted;
  };

  return a;
}
