import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const lowPower = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 3;

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, lowPower ? 1 : 1.75);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#4d4a86');
  scene.fog = new THREE.Fog('#4d4a86', 16, 60);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 5, maxDistance: 20, minPolarAngle: 0.45, maxPolarAngle: 1.6 });

  scene.add(new THREE.HemisphereLight('#b9c4ff', '#15261f', 1.3));
  const key = new THREE.DirectionalLight('#fff0d4', 1.6);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight('#e7a6c8', 1.4);
  rim.position.set(-4, 2, -4);
  const heart = new THREE.PointLight('#ffd27a', 6, 7, 1.6);
  heart.position.set(0, 0.3, 0.5);
  scene.add(key, rim, heart);

  let composer = null, bloom = null;
  if (!lowPower) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 0.8);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer?.setPixelRatio(ratio);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function resetView() {
    const d = Math.max(10.5, 6.6 / (innerWidth / innerHeight));
    controls.target.set(0, -1.25, 0);
    camera.position.set(0, -1.25 + d * 0.16, d);
    controls.update();
  }
  addEventListener('resize', () => { resize(); resetView(); });
  resize(); resetView();

  // Máy chạy chậm: tắt bloom, giảm độ phân giải
  let frames = 0, time = 0;
  function render(dt) {
    if (time < 4) {
      time += dt; frames++;
      if (time >= 4 && frames / time < 32) { composer = null; ratio = 1; resize(); }
    }
    composer ? composer.render() : renderer.render(scene, camera);
  }
  return { renderer, scene, camera, controls, heart, render, resetView, getBloom: () => bloom };
}
