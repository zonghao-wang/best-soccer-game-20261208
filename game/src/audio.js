// A tiny WebAudio synth: kick thump, pass tap, referee whistle and a goal cheer made of
// filtered noise. No audio files, no network. Everything is guarded: in a headless run, or
// before the first gesture, the calls simply do nothing.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqFrom, freqTo, seconds, type, gainValue, when = 0) {
    if (!ensure()) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), t0 + seconds);
      gain.gain.setValueAtTime(gainValue, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch {
      // Audio is decoration; a failure never breaks the game.
    }
  }

  function noise(seconds, filterFreq, gainValue, when = 0) {
    if (!ensure()) return;
    try {
      const t0 = ctx.currentTime + when;
      const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainValue, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(t0);
    } catch {
      // Audio is decoration; a failure never breaks the game.
    }
  }

  return {
    /** A foot striking the ball: a low thump. */
    kick() {
      tone(150, 55, 0.12, 'sine', 0.5);
      noise(0.06, 900, 0.25);
    },
    /** A short pass: a softer tap. */
    pass() {
      tone(220, 110, 0.07, 'triangle', 0.3);
    },
    /** The referee's whistle: two blasts, or one long one for full time. */
    whistle(long = false) {
      tone(2350, 2250, long ? 0.9 : 0.22, 'square', 0.12);
      if (!long) tone(2350, 2250, 0.22, 'square', 0.12, 0.3);
    },
    /** The crowd after a goal: a rising swell of noise. */
    cheer() {
      noise(1.6, 700, 0.5);
      noise(1.2, 1400, 0.25, 0.1);
    },
    /** A menu click. */
    click() {
      tone(660, 660, 0.05, 'sine', 0.2);
    },
  };
}
