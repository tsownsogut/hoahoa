import * as THREE from 'three';
import { createGarden } from './garden.js';
import { createRuins, groundY } from './ruins.js';

const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const GROUND = -3.9;

export function createEnvironment(low) {
  const group = new THREE.Group();
  // Dùng chung: ánh sáng của hoa (uGlow) và sóng phép thuật (uWave)
  const u = { uTime: { value: 0 }, uGlow: { value: 0 }, uWave: { value: -10 }, uMagic: { value: 0 } };
  const head = `uniform float uTime, uGlow, uWave; varying vec3 vW;
    float ring(){ return exp(-pow((length(vW.xz) - uWave) * 2.2, 2.)) * smoothstep(16., 1., uWave); }`;
  const material = (vertex, fragment, extra = {}) => new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide,
    vertexShader: head + vertex, fragmentShader: head + fragment, ...extra,
  });

  // Đất, cỏ và hoa dại: sáng lên theo bông hoa chính
  const land = (color, sway) => material(`
    varying vec3 vC; varying float vH;
    void main(){
      vec4 p = vec4(position, 1.);
      vC = vec3(${color});
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vC = instanceColor;
      #endif
      vH = position.y;
      p.x += sin(uTime * 1.3 + p.x * 2. + p.z) * position.y * ${sway};
      vW = (modelMatrix * p).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
    }`, `
    varying vec3 vC; varying float vH;
    void main(){
      float near = exp(-dot(vW.xz, vW.xz) * .22) * uGlow;
      vec3 c = vC * (.55 + vH) + vC * vec3(4., 2.6, .8) * near + vec3(1., .72, .35) * ring() * (.18 + vH);
      c += vC * vec3(1.5, 1.1, .5) * uGlow * exp(-dot(vW.xz, vW.xz) * .02);
      c += vec3(.2,.11,.022) * near * (.3 + vH * 2.);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`);

  const R = 4.4;
  const moundGeo = new THREE.RingGeometry(0.01, R, 64, 12).rotateX(-Math.PI / 2);
  const mp = moundGeo.attributes.position;
  const height = (x, z) => GROUND - 0.4 * ((x * x + z * z) / (R * R));
  for (let i = 0; i < mp.count; i++) mp.setY(i, height(mp.getX(i), mp.getZ(i)));
  group.add(new THREE.Mesh(moundGeo, land('.014,.05,.038', '0.')));

  const o = new THREE.Object3D();
  const scatter = (geo, mat, count, colors, place) => {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      const a = rnd(6.283), r = Math.sqrt(Math.random()) * (R - 0.2);
      o.position.set(Math.cos(a) * r, height(Math.cos(a) * r, Math.sin(a) * r), Math.sin(a) * r);
      place(o);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    }
    group.add(mesh);
  };
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.022, 0, 0, 0.022, 0, 0, 0.05, 0.42, 0], 3));
  scatter(blade, land('1.', '.3'), low ? 1400 : 3800, ['#16382c', '#1f4a38', '#2a5943'], (m) => {
    m.rotation.set(rnd(0.3, -0.3), rnd(6.28), rnd(0.3, -0.3));
    m.scale.set(1, rnd(1.2, 0.35), 1);
  });
  scatter(new THREE.CircleGeometry(0.045, 5).rotateX(-1.2), land('1.', '0.'), low ? 60 : 140, ['#8d7fb8', '#b97f98', '#b9a36a'], (m) => {
    m.position.y += rnd(0.22, 0.08);
    m.rotation.set(0, rnd(6.28), 0);
    m.scale.setScalar(rnd(1.3, 0.6));
  });

  // Mặt hồ cũ: giữ lại trong code nhưng ẩn, thay bằng đồng cỏ đêm bên dưới
  const water = new THREE.Mesh(new THREE.CircleGeometry(40, 96).rotateX(-Math.PI / 2), material(`
    void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, `
    void main(){
      float r = length(vW.xz);
      float w = sin(vW.z * 5. + sin(vW.x * 1.7 + uTime * .6) * 2. - uTime) * sin(vW.x * 2.3 + uTime * .4);
      float line = pow(max(w, 0.), 6.);
      vec3 c = mix(vec3(.012,.035,.075), vec3(.045,.07,.15), smoothstep(5., 30., r)) + line * vec3(.025,.045,.085);
      c += vec3(.35,.42,.6) * line * exp(-pow((vW.x + 7. - vW.z * .1) * .6, 2.));
      c += vec3(1.,.66,.25) * uGlow * exp(-pow(r - 4.6, 2.) * .25) * (.03 + line * .35);
      c += vec3(1.,.75,.4) * ring() * .3;
      c = mix(c, vec3(.035,.055,.12), smoothstep(18., 36., r));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`));
  water.position.y = GROUND - 0.2;
  water.visible = false;
  group.add(water);

  // Đồng cỏ đêm: phủ quanh đồi, sáng nhẹ theo ánh hoa, mờ dần vào sương lavender
  const meadowGeo = new THREE.PlaneGeometry(90, 90, 140, 140).rotateX(-Math.PI / 2);
  const meadowPos = meadowGeo.attributes.position;
  for (let i = 0; i < meadowPos.count; i++) {
    meadowPos.setY(i, groundY(meadowPos.getX(i), meadowPos.getZ(i)) - 0.03);
  }
  group.add(new THREE.Mesh(meadowGeo, material(`
    void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, `
    void main(){
      float r = length(vW.xz);
      float n = sin(vW.x * 1.3 + sin(vW.z * .7)) * sin(vW.z * 1.1 - vW.x * .4) * .5 + .5;
      vec3 c = mix(vec3(.03,.08,.06), vec3(.07,.12,.11), n);
      c += vec3(.5,.52,.85) * .035 * exp(-pow((vW.x + 6.) * .25, 2.));
      c += vec3(1.,.8,.5) * uGlow * exp(-r * r * .02) * .35;
      c += vec3(1.,.75,.4) * ring() * .3;
      c = mix(c, vec3(.2,.18,.34), smoothstep(12., 36., r));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`)));

  // Trời: xanh lam đêm ở đỉnh, lavender ở chân trời; mặt trăng lớn và có quầng sáng
  group.add(new THREE.Mesh(new THREE.SphereGeometry(48, 48, 32), material(`
    void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `
    void main(){
      vec3 d = normalize(vW);
      float h = smoothstep(.02, .3, d.y);
      vec3 c = mix(vec3(.5,.36,.7), vec3(.09,.15,.4), h);
      float m = distance(d, normalize(vec3(-.3, .07, -.94)));
      c += vec3(.93,.94,1.) * smoothstep(.072, .066, m);
      c += vec3(.6,.62,1.) * exp(-m * 6.) * .35;
      float cloud = sin(d.x * 6. + sin(d.y * 8. + uTime * .05)) * .5 + .5;
      c += vec3(.2,.18,.36) * smoothstep(.6, .95, cloud) * smoothstep(-.02, .15, d.y) * .35;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`, { side: THREE.BackSide })));
  // Hai lớp đồi xa, tông lavender-xanh để hòa với sương
  [[34, 7, '.16,.14,.3'], [28, 3.8, '.1,.09,.22']].forEach(([radius, h, color], k) => {
    const geo = new THREE.CylinderGeometry(radius, radius, 1, 240, 1, true);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const top = h * (0.6 + 0.25 * Math.sin(a * 5 + k * 2) + 0.12 * Math.sin(a * 17 + k) + 0.06 * Math.sin(a * 43));
      p.setY(i, p.getY(i) > 0 ? GROUND + top : GROUND - 0.3);
    }
    group.add(new THREE.Mesh(geo, material(`
      void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `
      void main(){
        float mist = exp(-(vW.y + 3.9) * .8);
        gl_FragColor = vec4(vec3(${color}) + vec3(.09,.08,.14) * mist, 1.);
        #include <colorspace_fragment>
      }`)));
  });

  // Hoa nhỏ trong vườn chỉ rực lên khi phép thuật thức tỉnh
  const bloomMat = material(`
    varying vec3 vC;
    void main(){ vC = instanceColor; vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.); vW = p.xyz;
      gl_Position = projectionMatrix * viewMatrix * p; }`, `
    uniform float uMagic; varying vec3 vC;
    void main(){ gl_FragColor = vec4(vC * (.35 + uMagic * 1.6) + vec3(1., .75, .4) * ring() * .5, 1.);
      #include <colorspace_fragment>
    }`);
  const garden = createGarden(low, land, bloomMat, u);
  // Cổng vòm, tường đá, đá, rêu, hoa dại và cỏ ngoài đồi
  const ruins = createRuins({ low, land });
  group.add(garden.group, ruins);

  function update(time, glow, wave, magic) {
    u.uTime.value = time;
    u.uGlow.value = glow;
    u.uWave.value = wave;
    u.uMagic.value = magic;
    garden.update(time, magic);
  }
  return { group, update };
}
