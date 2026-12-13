import * as THREE from 'three';

export function setupInteractions({ canvas, camera, controls, hit, timeline, audio, resetView }) {
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), active = new Set();
  let start = null;
  const touches = (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObject(hit).length > 0;
  };
  canvas.addEventListener('pointerdown', (e) => {
    active.add(e.pointerId);
    start = active.size === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  });
  // Chỉ tính là "chạm" khi một ngón, gần như không di chuyển: không xung đột với xoay/zoom
  addEventListener('pointerup', (e) => {
    if (!active.delete(e.pointerId) || !start) return;
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (moved < 10 && e.timeStamp - start.t < 600) {
      if (touches(e)) { audio.init(); timeline.trigger(); }
    }
    start = null;
  });
  addEventListener('pointercancel', (e) => { active.delete(e.pointerId); start = null; });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') canvas.style.cursor = touches(e) ? 'pointer' : 'grab'; });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { audio.init(); timeline.trigger(); }
  });
  document.getElementById('sound').addEventListener('click', (e) => {
    const on = audio.toggle();
    e.target.textContent = `Âm thanh: ${on ? 'bật' : 'tắt'}`;
    e.target.setAttribute('aria-pressed', on);
  });
  document.getElementById('replay').addEventListener('click', () => { audio.init(); resetView(); timeline.replay(); });
  document.getElementById('reset').addEventListener('click', resetView);
}
