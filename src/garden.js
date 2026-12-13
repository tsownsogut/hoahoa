import * as THREE from 'three';

const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

// Hậu cảnh/tiền cảnh, sương mù, và phép thuật chỉ hiện sau khi chạm hoa
export function createGarden(low, land, bloomMat, uniforms) {
  const group = new THREE.Group();
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.Float32BufferAttribute(
    [0, 0, 0, -0.1, 0.16, 0, 0, 0.45, 0, 0, 0, 0, 0, 0.45, 0, 0.1, 0.16, 0], 3));
  const star = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.05 : 0.13;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }

  // Các cành lá uốn cong: [x, z, cao, cỡ lá]
  const fronds = [];
  for (const side of [-1, 1]) {
    [[2.1, -2.5, 3, 1], [3, -5, 6, 1.6], [4.2, -8, 8, 2.2], [3.3, -1, 2.2, 1], [6, -6, 7, 2], [8.5, -9, 9, 2.6], [2.4, 2.6, 1.1, 0.9], [4.5, 1, 3.5, 1.3]]
      .forEach(([x, z, h, size]) => { for (let k = 0; k < 3; k++) fronds.push([side * (x + k * 0.35), z - k * 0.3, h * (1 - k * 0.22), size, -side * (0.5 + k * 0.4)]); });
  }
  const PER = low ? 14 : 24;
  const leaves = new THREE.InstancedMesh(leaf, land('1.', '.05'), fronds.length * PER);
  const flowers = new THREE.InstancedMesh(new THREE.ShapeGeometry(star), bloomMat, fronds.length * 2);
  const stemMat = land('.012,.04,.035', '0.');
  const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  fronds.forEach(([x, z, h, size, bend], f) => {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, -4.2, z),
      new THREE.Vector3(x, -4.2 + h, z), new THREE.Vector3(x + bend * h * 0.45, -4.2 + h * 0.8, z + 0.3));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.018 * size, 5), stemMat));
    for (let i = 0; i < PER; i++) {
      const s = 0.12 + 0.88 * (i / PER);
      o.position.copy(curve.getPointAt(s));
      o.quaternion.setFromUnitVectors(up, curve.getTangentAt(s));
      o.rotateZ((i % 2 ? 1 : -1) * rnd(1.3, 0.7));
      o.rotateY(rnd(0.8, -0.8));
      o.scale.setScalar(size * rnd(1.1, 0.6) * (1.2 - s * 0.6));
      o.updateMatrix();
      leaves.setMatrixAt(f * PER + i, o.matrix);
      leaves.setColorAt(f * PER + i, new THREE.Color(['#12352f', '#1b4a3c', '#24584a'][f % 3]));
    }
    [1, 0.7].forEach((s, k) => {
      o.position.copy(curve.getPointAt(s));
      o.rotation.set(rnd(0.4, -0.4), rnd(0.4, -0.4), rnd(6));
      o.scale.setScalar(size * rnd(1, 0.6));
      o.updateMatrix();
      flowers.setMatrixAt(f * 2 + k, o.matrix);
      flowers.setColorAt(f * 2 + k, new THREE.Color(['#7d6b9e', '#a86f88', '#a8935c'][(f + k) % 3]));
    });
  });
  group.add(leaves, flowers);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#fff'); grad.addColorStop(1, '#fff0');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  const sprite = (params) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, transparent: true, ...params }));
    group.add(s);
    return s;
  };
  const mist = [[-3, -2.8, -3], [3.5, -3.2, -6], [-5, -2, -10], [2, -3.5, 2], [6, -1.5, -13]].map(([x, y, z], i) => {
    const s = sprite({ color: '#9c9ad8', opacity: 0.16 });
    s.scale.set(9, 2.2, 1);
    s.position.set(x, y, z);
    return { s, x, i };
  });
  // Đom đóm vàng champagne: luôn bay nhẹ, nhịp sáng riêng; nhóm sát đất quanh đá và rêu
  const flies = Array.from({ length: low ? 24 : 64 }, (_, i) => {
    const size = rnd(0.2, 0.09);
    const s = sprite({ color: '#ffe3a3', ...additive });
    s.scale.setScalar(size);
    const ground = i % 3 === 0;
    return { s, size, a: rnd(6.28), r: rnd(6, 1.2), y: ground ? rnd(0.6, 0.05) : rnd(3.4, 0.6),
      k: rnd(0.22, 0.06), p: rnd(1.6, 0.5), ph: rnd(6.28), base: rnd(0.9, 0.5) };
  });

  // Hai dải sáng xoắn quanh thân hoa
  const ribbons = [0, Math.PI].map((phase) => {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => {
      const k = i / 59, a = phase + k * Math.PI * 6, r = 0.35 + k * k * 1.3;
      return new THREE.Vector3(Math.cos(a) * r, -3.8 + k * 4.4, Math.sin(a) * r);
    }));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 0.016, 5), new THREE.ShaderMaterial({
      uniforms, ...additive,
      vertexShader: 'varying float vS; void main(){ vS = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uTime, uMagic; varying float vS;
        void main(){ float a = (.2 + .8 * pow(.5 + .5 * sin(vS * 22. - uTime * 3.), 4.)) * sin(vS * 3.1416);
          gl_FragColor = vec4(1., .78, .36, a * uMagic); }`,
    }));
    group.add(mesh);
    return mesh;
  });

  // Cánh hoa nhỏ bay ngang tiền cảnh và hậu cảnh
  const N = low ? 30 : 70;
  const petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.075, 8), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, opacity: 0.8, ...additive }), N);
  petals.frustumCulled = false;
  const drift = Array.from({ length: N }, (_, i) => {
    petals.setColorAt(i, new THREE.Color(['#d9b46a', '#d992a8', '#cfc4b0'][i % 3]));
    return { x: rnd(14), y: rnd(7), z: rnd(5, -7), v: rnd(0.55, 0.2), s: rnd(1.3, 0.5) };
  });
  group.add(petals);

  function update(time, magic) {
    mist.forEach(({ s, x, i }) => { s.position.x = x + Math.sin(time * 0.07 + i) * 0.8; });
    for (const f of flies) {
      const a = f.a + time * f.k;
      const r = f.r + (1.5 - f.r) * magic * 0.45; // sau khi chạm, đom đóm tụ về quanh hoa
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(time * f.p + f.ph), 3);
      f.s.position.set(Math.cos(a) * r, -3.9 + f.y + Math.sin(time * f.k * 6 + f.a) * 0.25, Math.sin(a) * r);
      f.s.material.opacity = Math.min(1, 0.12 + f.base * pulse * 0.6 + magic * (0.3 + 0.5 * pulse));
      f.s.scale.setScalar(f.size * (1 + magic * 0.35));
    }
    ribbons.forEach((r) => {
      r.visible = magic > 0;
      r.geometry.setDrawRange(0, Math.floor(magic * 1.4 * 240) * 30);
    });
    petals.visible = magic > 0;
    drift.forEach((d, i) => {
      o.position.set(((d.x + time * d.v) % 14) - 7, 3 - ((d.y + time * d.v * 0.6) % 7), d.z + Math.sin(time * 0.6 + i) * 0.3);
      o.rotation.set(time * d.v * 3 + i, time * d.v * 2, i);
      o.scale.set(d.s * magic, d.s * magic * 0.55, 1);
      o.updateMatrix();
      petals.setMatrixAt(i, o.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}
