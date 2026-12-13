import * as THREE from 'three';

const { lerp, smoothstep } = THREE.MathUtils;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const GROUND = -3.9, R = 4.4;

// Độ cao mặt đất: khớp với đồi trong environment.js, rồi thoải dần thành đồng cỏ
export function groundY(x, z) {
  const r = Math.hypot(x, z);
  if (r < R) return GROUND - 0.4 * (r * r) / (R * R);
  return lerp(GROUND - 0.4, GROUND - 0.1, smoothstep(r, R, R + 1.2));
}

// Điểm ngẫu nhiên đều trong vành khuyên [rMin, rMax] quanh trục y
const ringPoint = (o, rMin, rMax) => {
  const a = rnd(Math.PI * 2);
  const r = Math.sqrt(rnd(1) * (rMax * rMax - rMin * rMin) + rMin * rMin);
  o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
};

function scatter(group, geo, mat, count, place, colors) {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    place(o, i);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (colors) mesh.setColorAt(i, c.set(colors[i % colors.length]));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (colors) mesh.instanceColor.needsUpdate = true;
  group.add(mesh);
  return mesh;
}

// Khối đá có mép vỡ ở phần trên (chỉ làm lệch các đỉnh trên cùng)
function brokenBlock(w, h, d, jag) {
  const g = new THREE.BoxGeometry(w, h, d, 2, 6, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > h * 0.4) {
      p.setY(i, p.getY(i) - rnd(jag * h));
      p.setX(i, p.getX(i) + rnd(jag * 0.4, -jag * 0.4));
      p.setZ(i, p.getZ(i) + rnd(jag * 0.4, -jag * 0.4));
    }
  }
  g.computeVertexNormals();
  return g;
}

// Đá tự nhiên: icosahedron méo, méo theo vị trí để các đỉnh dùng chung khớp nhau
function rockGeo() {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.84 + 0.14 * Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.2 - v.x * 2.2)
      + 0.06 * Math.sin(v.y * 9.7 + v.z * 6.1);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const STONE = ['#5a5f78', '#6e7288', '#4b5066', '#80839a'];
const MOSS = ['#3f6b36', '#58873f', '#2e5530', '#6a9a4a'];
const LEAF = ['#2e6b48', '#3f8a5a', '#245a3f', '#4f9a62'];
const GRASS = ['#16382c', '#1f4a38', '#2a5943', '#24503d'];
const FLOWER = ['#b99ae8', '#f2c2dd', '#f4f0ff', '#c99ad8'];

// Cổng vòm: hai trụ đá, vòm bán nguyệt (hoặc vòm đã vỡ một đoạn), dây leo bám trước mặt
function archway(parent, mats, { x, z, rot, width, height, broken = false, seed = 0 }) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(brokenBlock(1.1, height, 1.1, 0.22), mats.stone);
    pillar.position.set((s * width) / 2, height / 2, 0);
    g.add(pillar);
  }
  const arc = new THREE.Mesh(
    new THREE.TorusGeometry(width / 2, 0.42, 8, 28, broken ? Math.PI * 0.72 : Math.PI), mats.stone);
  arc.position.y = height;
  g.add(arc);

  const leafPos = [];
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const y = (i / 12) * height * 0.92;
      pts.push(new THREE.Vector3((s * width) / 2 + Math.sin(y * 1.6 + s + seed) * 0.2, y + 0.1, 0.6));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.035, 5), mats.stem));
    for (let i = 0; i < 22; i++) {
      const p = curve.getPointAt(rnd(1)).add(new THREE.Vector3(rnd(0.22, -0.22), rnd(0.05), rnd(0.12)));
      leafPos.push(p);
    }
  }
  scatter(g, mats.leafGeo, mats.leaf, leafPos.length, (o, i) => {
    o.position.copy(leafPos[i]);
    o.rotation.set(rnd(0.4, -0.4), rnd(6.28), rnd(0.4, -0.4));
    o.scale.setScalar(rnd(1.2, 0.7));
  }, LEAF);

  g.position.set(x, groundY(x, z) - 0.2, z);
  g.rotation.y = rot;
  parent.add(g);
}

function wall(parent, mats, { x, z, rot, w, h }) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(brokenBlock(w, h, 0.8, 0.45), mats.stone);
  m.position.y = h / 2;
  g.add(m);
  g.position.set(x, groundY(x, z) - 0.1, z);
  g.rotation.y = rot;
  parent.add(g);
}

// Ánh trăng chiếu lên đá từ phía sau-trên
export function createRuins({ low, land }) {
  const group = new THREE.Group();

  const moon = new THREE.DirectionalLight('#c9c7ff', 0.9);
  moon.position.set(-3, 6, -4);
  group.add(moon);

  const mats = {
    stone: new THREE.MeshStandardMaterial({ color: '#6b6e86', roughness: 0.95, flatShading: true }),
    stem: new THREE.MeshStandardMaterial({ color: '#1e3d2e', roughness: 0.8 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, side: THREE.DoubleSide }),
    leafGeo: new THREE.CircleGeometry(0.14, 5),
  };

  // Cổng vòm (một cái ở xa để tạo chiều sâu)
  [
    { x: -5.4, z: -6.8, rot: 0.22, width: 3.4, height: 6.0, seed: 0 },
    { x: 6.4, z: -8.6, rot: -0.2, width: 3.6, height: 7.0, broken: true, seed: 1.3 },
    { x: -1.8, z: -17, rot: 0, width: 2.8, height: 5.0, broken: true, seed: 2.1 },
  ].forEach((a) => archway(group, mats, a));

  // Tường đá đổ nát
  [
    { x: -11, z: -3, rot: 0.5, w: 5, h: 3.2 },
    { x: 10.5, z: -2.5, rot: -0.7, w: 4, h: 2.4 },
    { x: -3, z: -12, rot: 0.1, w: 3, h: 2 },
  ].forEach((w) => wall(group, mats, w));

  // Đá tự nhiên quanh gốc hoa, không che thân hoa (bán kính tối thiểu 2.2)
  const rockMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true });
  scatter(group, rockGeo(), rockMat, low ? 24 : 44, (o) => {
    ringPoint(o, 2.2, 9);
    const s = rnd(0.9, 0.35);
    o.position.y = groundY(o.position.x, o.position.z) - s * 0.2;
    o.rotation.set(rnd(0.3, -0.3), rnd(6.28), rnd(0.3, -0.3));
    o.scale.set(s, s * rnd(0.7, 0.45), s);
  }, STONE);

  // Rêu xanh phủ các cụm đá và mặt đất
  const mossMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });
  scatter(group, new THREE.SphereGeometry(1, 8, 6), mossMat, low ? 50 : 90, (o) => {
    ringPoint(o, 2, 8);
    o.position.y = groundY(o.position.x, o.position.z) - 0.02;
    o.scale.set(rnd(0.9, 0.4), rnd(0.25, 0.12), rnd(0.9, 0.4));
  }, MOSS);

  // Hoa dại nhỏ: tím, trắng, hồng nhạt
  const flowerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#7a64a8', emissiveIntensity: 0.5, roughness: 0.5 });
  scatter(group, new THREE.IcosahedronGeometry(0.07, 0), flowerMat, low ? 40 : 90, (o) => {
    ringPoint(o, 1.8, 9);
    o.position.y = groundY(o.position.x, o.position.z) + 0.05;
    o.scale.setScalar(rnd(1.2, 0.7));
  }, FLOWER);

  // Cỏ ngoài đồi: lan ra đồng cỏ quanh vườn, dùng shader đất có sáng theo hoa
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.022, 0, 0, 0.022, 0, 0, 0.05, 0.42, 0], 3));
  scatter(group, blade, land('1.', '.3'), low ? 1500 : 3200, (o) => {
    ringPoint(o, 2.5, 19);
    o.position.y = groundY(o.position.x, o.position.z) - 0.02;
    o.rotation.set(rnd(0.3, -0.3), rnd(6.28), rnd(0.3, -0.3));
    o.scale.set(1, rnd(1.2, 0.45), 1);
  }, GRASS);

  return group;
}
