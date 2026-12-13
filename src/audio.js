// Toàn bộ âm thanh được tổng hợp bằng Web Audio, không dùng file nhạc
export function createAudio() {
  let ctx, master, echo, timer, enabled = true;

  function init() {
    if (!enabled) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      echo = ctx.createDelay();
      echo.delayTime.value = 0.42;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.35;
      echo.connect(feedback).connect(echo);
      echo.connect(master);
      let step = 0;
      const chords = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 261.6, 329.6, 440], [196, 293.7, 392, 440]];
      const play = () => {
        if (ctx.state !== 'running') return;
        const chord = chords[Math.floor(step / 8) % 4];
        if (step % 8 === 0) chord.forEach((f) => note(f / 2, 0, 5, 0.025));
        note(chord[[0, 1, 2, 3, 2, 1, 3, 2][step % 8]] * 2, 0, 2.4, 0.045);
        step++;
      };
      timer = setInterval(play, 650);
    }
    ctx.resume();
  }
  function note(freq, when, length, volume) {
    if (!ctx || !enabled) return;
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g);
    g.connect(master);
    g.connect(echo);
    o.start(t);
    o.stop(t + length);
  }
  const chime = () => [1046.5, 1318.5, 1568, 2093].forEach((f, i) => note(f, i * 0.11, 2, 0.07));
  const sparkle = () => { for (let i = 0; i < 18; i++) note(1400 + Math.random() * 2400, i * 0.08, 0.9, 0.035); };
  function toggle() {
    enabled = !enabled;
    if (enabled) init(); else ctx?.suspend();
    return enabled;
  }
  document.addEventListener('visibilitychange', () => {
    if (ctx) document.hidden || !enabled ? ctx.suspend() : ctx.resume();
  });
  return { init, chime, sparkle, toggle };
}
