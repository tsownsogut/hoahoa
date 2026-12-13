import * as THREE from 'three';

const { lerp, clamp } = THREE.MathUtils;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const PALETTE = ['#fbf6e8', '#f6e0a0', '#c9b8f2', '#f5b8d0'];

// Một cánh: x ≥ 0, gốc tại thân để dễ xoay quanh trục thân
function wingGeo(upper) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (upper) {
    s.bezierCurveTo(0.16, 0.26, 0.46, 0.28, 0.4, 0.02);
    s.bezierCurveTo(0.34, -0.12, 0.14, -0.1, 0, 0);
  } else {
    s.bezierCurveTo(0.22, -0.06, 0.3, -0.34, 0.12, -0.38);
    s.bezierCurveTo(0.03, -0.28, 0.02, -0.12, 0, 0);
  }
  return new THREE.ShapeGeometry(s, 8);
}

// Bướm: phần lớn bay lượn ở hậu cảnh trước khi chạm; sau khi chạm (magic tăng) chúng bay gần hoa
export function createButterflies(low) {
  const group = new THREE.Group();
  const N = low ? 4 : 7;
  const upper = wingGeo(true), lower = wingGeo(false);
  const bodyGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.36, 5);
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#3b2d4d', roughness: 0.7 });

  const list = Array.from({ length: N }, (_, i) => {
    const color = PALETTE[i % PALETTE.length];
    const mat = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 0.15, roughness: 0.55,
      side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false,
    });
    const body = new THREE.Group();
    const wings = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      pivot.scale.x = side; // cánh trái là bản phản chiếu của cánh phải
      pivot.add(new THREE.Mesh(upper, mat), new THREE.Mesh(lower, mat));
      body.add(pivot);
      return { pivot, side };
    });
    body.add(new THREE.Mesh(bodyGeo, bodyMat));
    const scale = rnd(1.1, 0.8);
    body.scale.setScalar(scale);
    group.add(body);
    return {
      body, wings, mat,
      far: { x: (i % 2 ? 1 : -1) * rnd(8, 3), y: rnd(3, -0.5), z: rnd(-3, -11) },
      rad: rnd(3.2, 2), fa: rnd(0.35, 0.18), fb: rnd(0.5, 0.25), fc: rnd(0.4, 0.2),
      speed: rnd(0.35, 0.18), flap: rnd(7, 4.5), ph: rnd(6.28),
      near: { ang: rnd(6.28), r: rnd(3.2, 2.4), y: rnd(1.2, -0.6) },
    };
  });

  function update(time, magic) {
    const m = clamp(magic, 0, 1);
    for (const b of list) {
      const t = time * b.speed + b.ph;
      // Quỹ đạo xa: lượn lờ quanh vườn
      const fx = b.far.x + Math.cos(t * b.fa) * b.rad;
      const fy = b.far.y + Math.sin(t * b.fb) * 0.8;
      const fz = b.far.z + Math.sin(t * b.fc) * 1.6;
      // Quỹ đạo gần: bay vòng quanh bông hoa, cách cánh hoa đủ xa
      const na = b.near.ang + t * 0.9;
      const nx = Math.cos(na) * b.near.r;
      const ny = 0.4 + b.near.y + Math.sin(na * 1.7) * 0.4;
      const nz = 0.6 + Math.sin(na) * b.near.r * 0.5;
      b.body.position.set(lerp(fx, nx, m), lerp(fy, ny, m), lerp(fz, nz, m));
      b.body.rotation.z = Math.sin(t * 0.7 + b.ph) * 0.12; // nghiêng nhẹ khi lượn
      // Cánh đập không đều, hai bên đối xứng
      const flap = Math.sin(time * b.flap + b.ph) * 0.85 + 0.25 * Math.sin(time * b.flap * 2.1);
      for (const w of b.wings) w.pivot.rotation.y = w.side * flap;
      b.mat.emissiveIntensity = 0.15 + 0.3 * m;
    }
  }
  return { group, update };
}
