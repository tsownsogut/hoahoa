import * as THREE from 'three';

const PALETTE = ['#ffe6a3', '#fff8ee', '#f3d28b', '#f9bfd0'].map((c) => new THREE.Color(c));
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

const fragment = `varying vec3 vC; varying float vA;
void main(){ float d = length(gl_PointCoord - .5) * 2.;
 float a = (smoothstep(1., 0., d) * .55 + smoothstep(.35, 0., d)) * vA;
 gl_FragColor = vec4(vC, a); }`;

function glowPoints(count, vertex, uniforms) {
  const geo = new THREE.BufferGeometry();
  const attr = (size) => new THREE.BufferAttribute(new Float32Array(count * size), size);
  geo.setAttribute('position', attr(3));
  geo.setAttribute('color', attr(3));
  geo.setAttribute('seed', attr(4));
  for (let i = 0; i < count; i++) {
    PALETTE[i % 4].toArray(geo.attributes.color.array, i * 3);
    geo.attributes.seed.array.set([Math.random(), Math.random(), Math.random(), i % 10], i * 4);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment, vertexColors: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

// Sao xa, hạt bay lên từ lá, hạt xoắn quanh hoa: tính hoàn toàn trên GPU
export function createAmbient(low) {
  const uniforms = { uTime: { value: 0 }, uFade: { value: 1 }, uMagic: { value: 0 }, uScale: { value: 1 } };
  const points = glowPoints(low ? 500 : 1200, `
    attribute vec4 seed; uniform float uTime, uFade, uScale, uMagic; varying vec3 vC; varying float vA;
    void main(){
      vec3 p; float size, a; float an = seed.x * 6.2832;
      if (seed.w < 4.) { // sao
        float r = 16. + seed.y * 16.;
        p = vec3(cos(an) * r, (seed.z - .4) * 30., sin(an) * r);
        size = .14 + seed.y * .1; a = .25 + .5 * abs(sin(uTime * .6 + seed.z * 30.));
      } else if (seed.w < 7.) { // bay lên
        float l = fract(seed.y + uTime * (.035 + seed.z * .04));
        float r = .2 + seed.z * 2.;
        p = vec3(cos(an + l * 2.) * r, -3.9 + l * 6., sin(an + l * 2.) * r);
        size = .05 + seed.x * .07; a = sin(l * 3.1416);
      } else { // xoắn ốc
        float l = fract(seed.y + uTime * .05);
        float o = l * 14. + seed.x * .5 + floor(seed.z * 3.) * 2.09;
        float r = 1.3 + sin(l * 3.1416) * .9 + seed.z * .25;
        p = vec3(cos(o) * r, -1.8 + l * 3.6, sin(o) * r);
        size = .04 + seed.z * .05; a = sin(l * 3.1416);
      }
      vC = color; vA = a * uFade * (seed.w < 4. ? 1. : uMagic);
      vec4 mv = modelViewMatrix * vec4(p, 1.);
      gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv;
    }`, uniforms);
  return { points, uniforms };
}

// Cánh hoa ánh sáng bung ra, có vệt đuôi, rồi tan thành bụi
export function createBurst(low) {
  const N = low ? 60 : 130, TRAIL = low ? 8 : 14, LIFE = 5.5;
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.18);
  shape.bezierCurveTo(0.16, -0.08, 0.14, 0.12, 0, 0.2);
  shape.bezierCurveTo(-0.14, 0.12, -0.16, -0.08, 0, -0.18);
  const petals = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  }), N);
  petals.frustumCulled = false;
  const colors = ['#e9c377', '#f4a9c0', '#f4ead9'].map((c) => new THREE.Color(c));
  const data = Array.from({ length: N }, (_, i) => {
    petals.setColorAt(i, colors[i % 3]);
    const dir = new THREE.Vector3().randomDirection();
    dir.z = dir.z * 0.6 + 0.15;
    return { dir, reach: rnd(4.2, 1.6), delay: rnd(0.7), swirl: rnd(1.4, 0.4), size: rnd(1.5, 0.7), spin: rnd(3, -3) };
  });
  const uniforms = { uScale: { value: 1 } };
  const dust = glowPoints(N * TRAIL, `
    attribute vec4 seed; uniform float uScale; varying vec3 vC; varying float vA;
    void main(){ vC = color; vA = position.z > 90. ? 0. : .7;
      vec4 mv = modelViewMatrix * vec4(position, 1.);
      gl_PointSize = (.04 + seed.x * .07) * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`, uniforms);
  group.add(petals, dust);
  group.visible = false;

  const o = new THREE.Object3D(), v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const path = (d, t) => {
    v.copy(d.dir).multiplyScalar(d.reach * (1 - Math.exp(-0.9 * t))).applyAxisAngle(UP, d.swirl * t * 0.5);
    v.y = Math.max(-3.75, v.y - 0.13 * t * t); // cánh rơi xuống cỏ
    return v;
  };
  function update(t) {
    group.visible = t >= 0 && t < LIFE + 1.5;
    if (!group.visible) return;
    const pos = dust.geometry.attributes.position;
    const seed = dust.geometry.attributes.seed.array;
    data.forEach((d, i) => {
      const age = t - d.delay;
      o.position.copy(path(d, Math.max(age, 0)));
      o.rotation.set(age * d.spin * 0.4, age * d.spin * 0.3, i + age * d.spin);
      o.scale.setScalar(age < 0 ? 0 : d.size * Math.min(age * 3, 1) * Math.max(0, 1 - Math.max(0, age - 2.2) / 2));
      o.updateMatrix();
      petals.setMatrixAt(i, o.matrix);
      for (let k = 0; k < TRAIL; k++) {
        const j = i * TRAIL + k, a = age - k * 0.07;
        if (a < 0 || age > LIFE - seed[j * 4 + 1] * 2) { pos.setXYZ(j, 0, 0, 99); continue; }
        const q = path(d, a), s = 0.04 + Math.max(0, age - 2) * 0.22;
        pos.setXYZ(j, q.x + (seed[j * 4] - 0.5) * s, q.y + (seed[j * 4 + 1] - 0.5) * s, q.z + (seed[j * 4 + 2] - 0.5) * s);
      }
    });
    petals.instanceMatrix.needsUpdate = true;
    pos.needsUpdate = true;
  }
  return { group, uniforms, update };
}
