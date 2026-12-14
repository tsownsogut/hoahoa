import './style.css';
import * as THREE from 'three';
import { createScene, lowPower } from './scene.js';
import { createFlower } from './flower.js';
import { createAmbient, createBurst } from './particles.js';
import { createEnvironment } from './environment.js';
import { createButterflies } from './butterflies.js';
import { createAudio } from './audio.js';
import { createTimeline } from './animations.js';
import { setupInteractions } from './interactions.js';
import { TEXT } from './config.js';
import { inject } from '@vercel/analytics';

inject();

const canvas = document.getElementById('scene');

try {
  const world = createScene(canvas);
  const flower = createFlower();
  const ambient = createAmbient(lowPower);
  const burst = createBurst(lowPower);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 96), new THREE.MeshBasicMaterial({
    color: '#ffe2ae', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  const env = createEnvironment(lowPower);
  const butterflies = createButterflies(lowPower);
  world.scene.add(env.group, flower.group, ambient.points, burst.group, ring, butterflies.group);

  const audio = createAudio();
  const timeline = createTimeline(audio);
  setupInteractions({ ...world, canvas, hit: flower.hit, timeline, audio });

  const clock = new THREE.Clock();
  let time = 0, flow = 0;
  world.renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const s = timeline.update(dt);
    time += dt;
    flow += dt * (1 + s.flash * 4);

    flower.update(time, s.bloom, s.flash * 0.7 + 0.08 * s.bloom, 1);
    env.update(time, 0.08 + 0.22 * s.awake + 0.45 * s.bloom + 0.25 * s.magic + s.flash, s.wave, s.magic);
    butterflies.update(time, s.magic);
    world.heart.intensity = 0.3 + s.awake * 1.5 + s.bloom * 0.6 + s.flash * 18;
    const bloom = world.getBloom();
    if (bloom) bloom.strength = 0.2 + 0.12 * s.awake + s.flash * 0.5;

    const scale = world.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(20)));
    ambient.uniforms.uTime.value = flow;
    ambient.uniforms.uMagic.value = s.magic;
    ambient.uniforms.uScale.value = burst.uniforms.uScale.value = scale;
    burst.update(s.burst);

    ring.visible = s.ring >= 0 && s.ring < 2;
    if (ring.visible) {
      ring.scale.setScalar(0.2 + s.ring * 2.5);
      ring.material.opacity = 0.7 * (1 - s.ring / 2);
      ring.quaternion.copy(world.camera.quaternion);
    }
    canvas.style.filter = s.dim ? `brightness(${1 - 0.35 * s.dim})` : '';

    world.controls.update();
    world.render(dt);
  });
} catch (error) {
  console.error(error);
  document.getElementById('intro').classList.add('show');
  document.getElementById('love').textContent = TEXT.message;
  document.getElementById('hint').textContent = 'Thiết bị này chưa hiển thị được hoa 3D. Cậu thử mở bằng Chrome hoặc Safari nhé.';
}
