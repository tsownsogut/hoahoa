import * as THREE from 'three';
import { TEXT } from './config.js';

const { smoothstep, clamp, lerp } = THREE.MathUtils;
const $ = (id) => document.getElementById(id);

// Gõ từng ký tự, giữ nguyên dấu tiếng Việt và emoji
function type(el, text) {
  el.setAttribute('aria-label', text);
  let i = 0;
  el.replaceChildren(...text.normalize('NFC').split(' ').flatMap((word, w) => {
    const box = document.createElement('span');
    box.style.whiteSpace = 'nowrap';
    for (const c of Array.from(word)) {
      const s = document.createElement('span');
      s.className = 'ch';
      s.textContent = c;
      s.style.animationDelay = `${i++ * 0.08}s`;
      box.append(s);
    }
    return w ? [' ', box] : [box];
  }));
}

function hearts(on) {
  $('hearts').replaceChildren(...(on ? Array.from({ length: 9 }, (_, i) => {
    const s = document.createElement('span');
    s.textContent = i % 3 ? '♥' : '✦';
    s.style.left = `${8 + i * 10.5}%`;
    s.style.animationDelay = `${(i * 1.3) % 6}s`;
    return s;
  }) : []));
}

// Máy trạng thái: chỉ sang trạng thái kế khi trạng thái hiện tại chạy đủ thời gian
export const STATES = ['idle', 'awakening', 'blooming', 'magical', 'message', 'completed'];
const DURATION = { awakening: 2.5, blooming: 4.5, magical: 4, message: 6 };

export function createTimeline(audio) {
  let index, t, burst, typed;
  $('love').textContent = TEXT.love;
  $('hint').textContent = TEXT.hint;

  function enter(next) {
    index = next; t = 0;
    const state = STATES[index];
    document.body.dataset.state = state;
    $('intro').classList.toggle('show', state === 'idle');
    $('replay').hidden = state !== 'completed';
    if (state === 'awakening') audio.chime();
    if (state === 'magical') audio.sparkle();
    if (state === 'message') type($('prelude'), TEXT.prelude);
  }
  function reset() {
    burst = -1; typed = false;
    $('prelude').replaceChildren();
    $('message').replaceChildren();
    $('prelude').className = '';
    hearts(false);
    enter(0);
  }
  const trigger = () => { if (index === 0) enter(1); }; // chỉ kích hoạt một lần
  const replay = () => { reset(); trigger(); };

  // Tiến độ 0..1 của một trạng thái
  const progress = (n, seconds) => (index < n ? 0 : index > n ? 1 : smoothstep(t, 0, seconds));

  function update(dt) {
    t += dt;
    if (index >= 3) burst = burst < 0 ? 0 : burst + dt;
    if (index === 4) {
      if (t > 3.2) $('prelude').className = 'out';
      if (t > 4 && !typed) {
        typed = true;
        type($('message'), TEXT.message);
        hearts(true);
        audio.chime();
      }
    }
    if (t >= DURATION[STATES[index]]) enter(index + 1);

    const flash = index === 3 ? smoothstep(t, 0, 0.35) * (1 - smoothstep(t, 0.5, 2.5)) : 0;
    const calm = index === 5 ? lerp(1, 0.75, clamp(t / 3, 0, 1)) : 1;
    return {
      awake: progress(1, DURATION.awakening),
      bloom: progress(2, DURATION.blooming),
      magic: progress(3, 3) * calm,
      wave: index === 1 ? t * 3.5 : index === 3 ? t * 4.5 : -10,
      ring: index === 1 ? t : -1,
      dim: index < 4 ? 0 : index > 4 ? 1 : smoothstep(t, 0, 2),
      burst,
      flash,
    };
  }
  reset();
  return { update, trigger, replay };
}
