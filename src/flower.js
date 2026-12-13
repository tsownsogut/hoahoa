import * as THREE from 'three';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const col = (c) => new THREE.Color(c);

// Cánh/lá là một khối mỏng kín, được uốn lại từ BoxGeometry
function makeBlade(length, width, paint) {
  const geo = new THREE.BoxGeometry(1, 1, 1, 14, 28, 1);
  const base = geo.attributes.position.array.slice();
  const colors = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 3) paint(base[i] * 2, base[i + 1] + 0.5).toArray(colors, i);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // a0: góc ở gốc, a1: góc ở đầu (radian so với mặt phẳng ngang)
  function shape(a0, a1, cup = 0.3) {
    const N = 60, spine = [[0, 0, a0]];
    let r = 0, h = 0;
    for (let j = 1; j <= N; j++) {
      const a = lerp(a0, a1, Math.pow(j / N, 1.7));
      r += Math.cos(a) * length / N;
      h += Math.sin(a) * length / N;
      spine.push([r, h, a]);
    }
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = base[i * 3] * 2, v = base[i * 3 + 1] + 0.5, side = base[i * 3 + 2];
      const [sr, sh, a] = spine[Math.round(v * N)];
      const w = width * (Math.pow(Math.sin(Math.PI * Math.pow(v, 0.85)), 0.8) * (1 - 0.15 * v) + 0.07 * (1 - v));
      const lift = cup * w * u * u - 0.035 * Math.exp(-u * u * 30)
        + 0.025 * Math.sin(v * 17) * Math.pow(Math.abs(u), 4)
        + side * 0.028 * (1 - 0.7 * Math.abs(u)) * (1 - v * 0.6);
      p.setXYZ(i, u * w, sh + Math.cos(a) * lift, sr - Math.sin(a) * lift);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  return { geo, shape };
}

function petalPaint(u, v) {
  const c = col('#ef8f78').lerp(col('#ffd98a'), smoothstep(v, 0.08, 0.42)).lerp(col('#fff0bd'), smoothstep(v, 0.55, 1));
  c.lerp(col('#ffe9a8'), Math.pow(Math.abs(u), 3) * 0.6);
  if (v < 0.45 && Math.abs(Math.sin(u * 41 + v * 67) * Math.sin(v * 113 - u * 29)) > 0.82) c.lerp(col('#b9485c'), 0.55);
  c.multiplyScalar(1 - 0.12 * Math.exp(-u * u * 60) - 0.05 * Math.pow(Math.sin(u * 16), 8));
  return c;
}

const leafPaint = (u, v) => {
  const vein = Math.max(Math.exp(-u * u * 90), Math.pow(Math.abs(Math.sin((v * 1.6 - Math.abs(u) * 0.7) * 16)), 24) * 0.6);
  return col('#12463a').lerp(col('#23705c'), v).lerp(col('#76b89a'), vein);
};

function tube(points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return { curve, mesh: new THREE.Mesh(new THREE.TubeGeometry(curve, 40, radius, 8), material) };
}

export function createFlower() {
  const root = new THREE.Group();   // đung đưa quanh gốc
  root.position.y = -3.9;
  const plant = new THREE.Group();
  plant.position.y = 3.9;
  root.add(plant);

  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.45, clearcoat: 0.3, sheen: 0.6, sheenColor: col('#ffd1de'),
    emissive: col('#ffffff'), emissiveIntensity: 0.3,
  });
  // Ánh phát sáng lấy theo màu cánh để giữ chi tiết
  petalMat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;');
  };

  const head = new THREE.Group();
  head.rotation.x = 0.95; // hướng mặt hoa về phía người xem
  plant.add(head);

  const petals = Array.from({ length: 6 }, (_, i) => {
    const outer = i % 2 === 0;
    const blade = makeBlade(outer ? 1.85 : 1.7, outer ? 0.45 : 0.59, petalPaint);
    const mesh = new THREE.Mesh(blade.geo, petalMat);
    mesh.rotation.y = (i / 6) * Math.PI * 2 + (outer ? 0 : 0.05);
    mesh.position.y = outer ? 0 : 0.025;
    head.add(mesh);
    return { blade, order: [0, 3, 1, 4, 2, 5][i], a0: outer ? 0.72 : 0.9, a1: [-0.75, 0.05, -0.35, -0.95, -0.1, -0.5][i], last: -1 };
  });

  const stamens = new THREE.Group();
  const filament = new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#c98a30', emissiveIntensity: 0.5 });
  const anther = new THREE.MeshStandardMaterial({ color: '#ffb23e', emissive: '#ff9a1f', emissiveIntensity: 1.3 });
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3, long = i === 6;
    const r = long ? 0.18 : 0.34 + (i % 3) * 0.08, h = long ? 1.5 : 0.95 + (i % 2) * 0.18;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const t = tube([[0, 0, 0], [x * 0.3, h * 0.55, z * 0.3], [x * 0.8, h * 0.9, z * 0.8], [x * 1.3, h, z * 1.3]], 0.012, filament);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(long ? 0.06 : 0.045, 10, 8), anther);
    tip.position.copy(t.curve.getPoint(1));
    tip.scale.y = 1.6;
    stamens.add(t.mesh, tip);
  }
  head.add(stamens);

  const green = new THREE.MeshStandardMaterial({ color: '#1f5a42', roughness: 0.6 });
  const stem = tube([[0.1, -3.9, 0], [0.34, -2.8, 0.05], [0.28, -1.6, -0.05], [-0.02, -0.6, -0.04], [0, -0.02, 0]], 0.075, green);
  plant.add(stem.mesh);
  const cupBase = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 12), green);
  cupBase.rotation.x = Math.PI;
  cupBase.position.y = -0.2;
  head.add(cupBase);

  const leafMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.5 });
  const leaves = [];
  const addLeaf = (at, yaw, len, wid, a0, a1) => {
    const blade = makeBlade(len, wid, leafPaint);
    blade.shape(a0, a1, 0.45);
    const mesh = new THREE.Mesh(blade.geo, leafMat);
    mesh.position.copy(at);
    mesh.rotation.y = yaw;
    plant.add(mesh);
    leaves.push({ mesh, at: Math.max(0, (at.y + 3.9) / 3.9 - 0.08), phase: leaves.length * 1.7 });
  };
  for (let i = 0; i < 11; i++) { // cụm lá ở gốc
    addLeaf(stem.curve.getPoint(0.01 + (i % 4) * 0.03), i * 2.4, 1.3 + (i % 3) * 0.28, 0.3 + (i % 2) * 0.07, 0.55 + (i % 4) * 0.2, -0.55 + (i % 3) * 0.2);
  }
  [[0.34, 1.2, 0.7], [0.48, -2, 0.55], [0.66, 2.8, 0.4]].forEach(([t, yaw, len]) =>
    addLeaf(stem.curve.getPoint(t), yaw, len, len * 0.17, 0.9, -0.2));

  const hit = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 12), new THREE.MeshBasicMaterial({ visible: false }));
  plant.add(hit);

  // bloom: 0..1; glow: độ sáng thêm
  function update(t, bloom, glow, grow) {
    // Thân mọc dần, nụ đi theo ngọn, lá bung khi thân mọc tới
    const g = stem.mesh.geometry;
    g.setDrawRange(0, Math.floor(grow * 40) * 48);
    head.position.copy(stem.curve.getPointAt(clamp(Math.floor(grow * 40) / 40, 0, 1)));
    head.scale.setScalar(smoothstep(grow, 0.15, 1));
    head.visible = grow > 0.15;
    for (const p of petals) {
      // 0.3 = nụ khép nhẹ lúc chờ
      const k = 0.3 + 0.7 * smoothstep(clamp((bloom - p.order * 0.07) / 0.6, 0, 1), 0, 1);
      if (Math.abs(k - p.last) > 0.001) {
        p.blade.shape(lerp(1.5, p.a0, k), lerp(1.95, p.a1, k), lerp(0.75, 0.3, k));
        p.last = k;
      }
    }
    stamens.scale.setScalar(0.35 + 0.65 * bloom);
    petalMat.emissiveIntensity = 0.06 + 0.16 * bloom + 0.04 * Math.sin(t * 1.4) + glow;
    root.rotation.z = Math.sin(t * 0.7) * 0.022;
    root.rotation.x = Math.sin(t * 0.53) * 0.012;
    head.rotation.z = Math.sin(t * 0.9) * 0.03;
    leaves.forEach((l) => { l.mesh.rotation.z = Math.sin(t * 0.9 + l.phase) * 0.035;
      const open = smoothstep(grow, l.at, l.at + 0.45);
      l.mesh.visible = open > 0;
      l.mesh.scale.setScalar(Math.max(open, 0.001)); });
  }
  return { group: root, hit, update };
}
