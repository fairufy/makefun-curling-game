// Small sounds, synthesised with WebAudio so the game ships no audio files: a soft
// click when a stone is thrown, a low thunk when stones meet, a chime when an end is
// scored. Everything is guarded: no audio context exists until the player first acts,
// and a browser without WebAudio simply stays silent.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function blip(frequency, duration, gainValue, type) {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Sound is garnish: a failure here never stops the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    throwStone() {
      blip(220, 0.12, 0.12, 'triangle');
    },
    hit() {
      blip(140, 0.09, 0.16, 'square');
    },
    score() {
      blip(523, 0.18, 0.12, 'sine');
      window.setTimeout(() => blip(659, 0.22, 0.12, 'sine'), 120);
    },
  };
}
