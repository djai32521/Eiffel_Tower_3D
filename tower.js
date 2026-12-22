/* 에펠탑 3D — Three.js 절차적 모델 (1 unit = 1 m) */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// 높이별 외곽 반폭(w)과 다리 한 변 크기(L) — 실제 비율을 단순화한 근사치
const W_KNOTS = [[0, 62.5], [57, 35], [115, 19], [160, 12.5], [200, 8.6], [240, 6.2], [276, 4.6], [300, 3.2]];
const L_KNOTS = [[0, 22], [57, 15.5], [90, 15], [115, 19]];
function interp(knots, h) {
  if (h <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) {
    const [h1, v1] = knots[i];
    if (h <= h1) {
      const [h0, v0] = knots[i - 1];
      // 이웃 기울기를 이용한 부드러운 보간(Hermite)
      const m = (k) => { const a = knots[Math.max(0, k - 1)], b = knots[Math.min(knots.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
      const t = (h - h0) / (h1 - h0), d = h1 - h0, t2 = t * t, t3 = t2 * t;
      const m0 = m(i - 1), m1 = m(i);
      const v = (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * d * m0 + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * d * m1;
      return Math.min(Math.max(v, Math.min(v0, v1)), Math.max(v0, v1));
    }
  }
  return knots[knots.length - 1][1];
}
export const halfWidth = (h) => interp(W_KNOTS, h);

export const HOTSPOTS = {
  foundation: { pos: [52, 4, 52], cam: [150, 72, 175], target: [45, 10, 45] },
  arch: { pos: [0, 36, 47], cam: [10, 30, 190], target: [0, 32, 0] },
  floor1: { pos: [30, 62, 30], cam: [120, 95, 140], target: [0, 58, 0] },
  elevator: { pos: [-36, 80, 36], cam: [-120, 90, 130], target: [-25, 70, 25] },
  floor2: { pos: [18, 120, 18], cam: [90, 150, 110], target: [0, 115, 0] },
  lattice: { pos: [10, 190, 10], cam: [70, 200, 90], target: [0, 190, 0] },
  top: { pos: [5, 282, 5], cam: [45, 300, 55], target: [0, 282, 0] },
  antenna: { pos: [0, 318, 0], cam: [30, 330, 40], target: [0, 312, 0] },
};
export const OVERVIEW = { cam: [440, 215, 560], target: [0, 122, 0] };

export function createTower(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.localClippingEnabled = true;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 1, 8000);
  camera.position.set(...OVERVIEW.cam);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...OVERVIEW.target);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 15; controls.maxDistance = 1400;

  /* ---------- 하늘 ---------- */
  const skyU = { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y * 1.6 + 0.08, 0., 1.); gl_FragColor = vec4(mix(bottom, top, pow(h, .7)), 1.); }",
  }));
  scene.add(sky);
  scene.fog = new THREE.Fog(0xcfd8e3, 600, 3200);

  const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x4d5a3a, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 360, bottom: -120, near: 10, far: 1600 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target); sun.target.position.set(0, 80, 0);

  /* ---------- 지면: 샹드마르스, 센강, 도시 ---------- */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(3200, 64), new THREE.MeshStandardMaterial({ color: 0x8c8a7d, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const lawnM = new THREE.MeshStandardMaterial({ color: 0x5f8a45, roughness: 1 });
  const pathM = new THREE.MeshStandardMaterial({ color: 0xd8c9a8, roughness: 1 });
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), pathM); plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.05; plaza.receiveShadow = true; scene.add(plaza);
  for (const sx of [-1, 1]) {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(90, 700), lawnM); lawn.rotation.x = -Math.PI / 2; lawn.position.set(sx * 60, 0.08, -460); lawn.receiveShadow = true; scene.add(lawn);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(70, 180), lawnM); side.rotation.x = -Math.PI / 2; side.position.set(sx * 140, 0.08, 0); side.receiveShadow = true; scene.add(side);
  }
  const river = new THREE.Mesh(new THREE.PlaneGeometry(4000, 150), new THREE.MeshStandardMaterial({ color: 0x3f6f8f, roughness: 0.25, metalness: 0.3 }));
  river.rotation.x = -Math.PI / 2; river.rotation.z = 0.12; river.position.set(0, 0.1, 260); scene.add(river);
  // 나무
  const treeG = new THREE.SphereGeometry(1, 7, 5), trunkM = new THREE.MeshStandardMaterial({ color: 0x3f6b32, roughness: 1, flatShading: true });
  const trees = new THREE.InstancedMesh(treeG, trunkM, 420); let ti = 0; const m4 = new THREE.Matrix4();
  for (const sx of [-1, 1]) for (const off of [12, 100]) for (let z = -110; z > -800; z -= 14) {
    if (ti >= 420) break;
    m4.compose(new THREE.Vector3(sx * (off + Math.random() * 3), 7, z), new THREE.Quaternion(), new THREE.Vector3(5 + Math.random() * 1.5, 6 + Math.random() * 2, 5)); trees.setMatrixAt(ti++, m4);
  }
  for (; ti < 420; ti++) { const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 90; m4.compose(new THREE.Vector3(Math.cos(a) * r, 7, Math.sin(a) * r * 0.9 - 20), new THREE.Quaternion(), new THREE.Vector3(5, 6.5, 5)); trees.setMatrixAt(ti, m4); }
  trees.castShadow = true; scene.add(trees);
  // 도시 블록 (가상의 파리 스카이라인)
  const cityN = 900, city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xe3dccb, roughness: 0.9 }), cityN);
  const roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x6f7c88, roughness: 0.8 }), cityN);
  for (let i = 0, k = 0; k < cityN && i < 20000; i++) {
    const x = (Math.random() - 0.5) * 3000, z = (Math.random() - 0.5) * 3000;
    if (Math.abs(x) < 230 && z > -900 && z < 200) continue; // 샹드마르스
    if (Math.abs(z - 260 - x * 0.12) < 95) continue; // 센강
    if (Math.hypot(x, z) < 260) continue;
    const w = 25 + Math.random() * 35, d = 25 + Math.random() * 35, h = 14 + Math.random() * 14, rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() < 0.5 ? 0 : 0.5) + 0.12);
    m4.compose(new THREE.Vector3(x, h / 2, z), rot, new THREE.Vector3(w, h, d)); city.setMatrixAt(k, m4);
    m4.compose(new THREE.Vector3(x, h + 2.5, z), rot, new THREE.Vector3(w * 0.9, 5, d * 0.9)); roofs.setMatrixAt(k, m4); k++;
  }
  city.receiveShadow = true; scene.add(city, roofs);

  /* ---------- 탑: 인스턴스 빔 ---------- */
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 400);
  const ironM = new THREE.MeshStandardMaterial({ color: 0x6b5442, roughness: 0.55, metalness: 0.55, clippingPlanes: [clip] });
  const deckM = new THREE.MeshStandardMaterial({ color: 0x5c4838, roughness: 0.7, metalness: 0.3, clippingPlanes: [clip] });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x9fb6c6, roughness: 0.15, metalness: 0.4, emissive: 0x000000, clippingPlanes: [clip] });
  const beams = [];
  const beam = (a, b, r) => beams.push([a, b, r]);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const tower = new THREE.Group(); scene.add(tower);

  // 다리 4개 (0 ~ 115 m)
  const legLevels = []; for (let h = 0; h <= 115; h += h < 57 ? 5.7 : 5.8) legLevels.push(Math.min(h, 115));
  if (legLevels[legLevels.length - 1] !== 115) legLevels.push(115);
  const legCorners = (sx, sz, h) => {
    const w = halfWidth(h), L = Math.min(interp(L_KNOTS, h), w);
    const i = w - L;
    return [V(sx * w, h, sz * w), V(sx * i, h, sz * w), V(sx * i, h, sz * i), V(sx * w, h, sz * i)];
  };
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    for (let k = 0; k < legLevels.length - 1; k++) {
      const A = legCorners(sx, sz, legLevels[k]), B = legCorners(sx, sz, legLevels[k + 1]);
      for (let c = 0; c < 4; c++) {
        beam(A[c], B[c], c === 0 ? 1.5 : 1.1);
        beam(A[c], A[(c + 1) % 4], 0.6);
        beam(A[c], B[(c + 1) % 4], 0.35); beam(A[(c + 1) % 4], B[c], 0.35); // X 브레이싱
      }
    }
  }
  // 몸통 (115 ~ 276 m)
  const shaftLevels = []; for (let h = 115; h < 276; h += 7) shaftLevels.push(h); shaftLevels.push(276);
  const ring = (h) => { const w = halfWidth(h); return [V(w, h, w), V(-w, h, w), V(-w, h, -w), V(w, h, -w)]; };
  for (let k = 0; k < shaftLevels.length - 1; k++) {
    const A = ring(shaftLevels[k]), B = ring(shaftLevels[k + 1]);
    for (let c = 0; c < 4; c++) {
      beam(A[c], B[c], 1.0); beam(A[c], A[(c + 1) % 4], 0.45);
      beam(A[c], B[(c + 1) % 4], 0.28); beam(A[(c + 1) % 4], B[c], 0.28);
      // 모서리 기둥의 안쪽 보조 기둥
      const inA = A[c].clone().multiplyScalar(1).setY(A[c].y), d = 0.55;
      beam(V(inA.x * d, inA.y, inA.z), V(B[c].x * d, B[c].y, B[c].z), 0.45);
    }
  }
  // 아치 (각 면): 정면(+z) 아치를 만든 뒤 90°씩 돌려 4면에 배치
  const archBeams = [];
  const apts = [];
  for (let i = 0; i <= 28; i++) {
    const th = (i / 28) * Math.PI, x = Math.cos(th) * 41, y = Math.sin(th) * 39;
    apts.push(V(x, y, halfWidth(y) - 1.5));
  }
  for (let i = 0; i < apts.length - 1; i++) archBeams.push([apts[i], apts[i + 1], 1.0]);
  for (let i = 2; i < apts.length - 2; i += 2) { const p = apts[i]; archBeams.push([p, V(p.x, 55, halfWidth(55) - 1), 0.3]); }
  for (let side = 0; side < 4; side++) {
    const rot = new THREE.Matrix4().makeRotationY((side * Math.PI) / 2);
    for (const [p, q2, r] of archBeams) beam(p.clone().applyMatrix4(rot), q2.clone().applyMatrix4(rot), r);
  }

  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), ironM, beams.length);
  const up = V(0, 1, 0), q = new THREE.Quaternion();
  beams.forEach(([a, b, r], i) => {
    const d = b.clone().sub(a), len = d.length();
    q.setFromUnitVectors(up, d.normalize());
    m4.compose(a.clone().add(b).multiplyScalar(0.5), q, V(r, len + r * 0.6, r));
    inst.setMatrixAt(i, m4);
  });
  inst.castShadow = true; tower.add(inst);

  // 전망대·플랫폼
  const box = (w, h, d, x, y, z, m = deckM) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; tower.add(o); return o; };
  const w1 = halfWidth(57) + 4;
  for (let s = 0; s < 4; s++) {
    const g = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w1 * 2, 6, 13), deckM); slab.position.set(0, 57, w1 - 6.5); slab.castShadow = true;
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(w1 * 2 + 0.5, 2.2, 0.6), new THREE.MeshStandardMaterial({ color: 0x8a6a4a, metalness: 0.6, roughness: 0.4, clippingPlanes: [clip] })); frieze.position.set(0, 55.6, w1 + 0.1);
    const pav = new THREE.Mesh(new THREE.BoxGeometry(w1 * 1.2, 5, 6), glassM); pav.position.set(0, 62.5, w1 - 7);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w1 * 2, 1.4, 0.3), deckM); rail.position.set(0, 60.7, w1);
    g.add(slab, frieze, pav, rail); g.rotation.y = (s * Math.PI) / 2; tower.add(g);
  }
  const w2 = halfWidth(115) + 3;
  box(w2 * 2, 4, w2 * 2, 0, 115, 0); box(w2 * 1.4, 5, w2 * 1.4, 0, 119.5, 0, glassM); box(w2 * 2, 1.2, w2 * 2, 0, 122.6, 0);
  box(15, 6, 15, 0, 279, 0, glassM); box(17, 1.5, 17, 0, 276, 0); box(13, 4, 13, 0, 284, 0); box(10, 1, 10, 0, 286.5, 0);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 12, 12), deckM); lantern.position.y = 293; lantern.castShadow = true; tower.add(lantern);
  const beaconM = new THREE.MeshBasicMaterial({ color: 0xfff2c0, clippingPlanes: [clip] });
  const beaconCore = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), beaconM); beaconCore.position.y = 297; tower.add(beaconCore);
  const ant = [[300, 310, 1.4], [310, 320, 0.9], [320, 330, 0.5]];
  for (const [a, b, r] of ant) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, b - a, 8), new THREE.MeshStandardMaterial({ color: 0xd9d4cc, metalness: 0.4, roughness: 0.5, clippingPlanes: [clip] })); c.position.y = (a + b) / 2; tower.add(c); }

  // 엘리베이터 (다리를 따라 비스듬히 + 중앙 수직)
  const cabM = new THREE.MeshStandardMaterial({ color: 0xc8a05a, emissive: 0x3a2a10, metalness: 0.3, roughness: 0.5, clippingPlanes: [clip] });
  const cabs = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 5), cabM); c.castShadow = true; tower.add(c); cabs.push({ c, sx, sz, ph: Math.random(), kind: "leg" }); }
  for (const dx of [-2.2, 2.2]) { const c = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5, 3.4), cabM); tower.add(c); cabs.push({ c, dx, ph: dx > 0 ? 0 : 0.5, kind: "shaft" }); }
  box(0.6, 161, 0.6, -3.8, 196, 0, ironM); box(0.6, 161, 0.6, 3.8, 196, 0, ironM);

  // 야간 반짝임 & 서치라이트
  const N = 1400, sp = new Float32Array(N * 3), sph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const [a, b] = beams[(Math.random() * beams.length) | 0], t = Math.random();
    sp[i * 3] = a.x + (b.x - a.x) * t; sp[i * 3 + 1] = a.y + (b.y - a.y) * t; sp[i * 3 + 2] = a.z + (b.z - a.z) * t; sph[i] = Math.random() * 10;
  }
  const spG = new THREE.BufferGeometry(); spG.setAttribute("position", new THREE.BufferAttribute(sp, 3)); spG.setAttribute("ph", new THREE.BufferAttribute(sph, 1));
  const spU = { time: { value: 0 }, on: { value: 0 } };
  const sparkle = new THREE.Points(spG, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: spU,
    vertexShader: "attribute float ph; uniform float time; varying float a; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); a = step(0.93, fract(sin(floor(time*7.+ph*13.)*43.7+ph)*917.3)); gl_PointSize = 900. / -mv.z; gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform float on; varying float a; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(1., .97, .85, a*on*smoothstep(.5,.0,d)); }",
  }));
  tower.add(sparkle);
  const searchM = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const search = new THREE.Group(); search.position.y = 297; tower.add(search);
  for (const r of [0, Math.PI]) { const cone = new THREE.Mesh(new THREE.ConeGeometry(30, 900, 24, 1, true), searchM); cone.rotation.z = Math.PI / 2; cone.position.x = 450; const g = new THREE.Group(); g.rotation.y = r; g.add(cone); search.add(g); }
  const nightLights = [];
  for (const [x, y, z] of [[70, 5, 70], [-70, 5, 70], [-70, 5, -70], [70, 5, -70]]) { const l = new THREE.SpotLight(0xffb85a, 0, 400, 0.5, 0.6, 1); l.position.set(x * 1.4, y, z * 1.4); l.target.position.set(0, 150, 0); scene.add(l, l.target); nightLights.push(l); }

  /* ---------- 시간대 ---------- */
  const MODES = {
    day: { top: 0x4f8fd6, bottom: 0xdbe8f3, fog: 0xd6e2ec, sun: [0xfff1dc, 2.6], sunPos: [-300, 520, 260], hemi: [0xcfe4ff, 0x4d5a3a, 1.1], exp: 1.0, night: 0 },
    sunset: { top: 0x3b3d78, bottom: 0xf3a05a, fog: 0xe0a070, sun: [0xffa060, 2.4], sunPos: [-600, 120, -200], hemi: [0xffc8a0, 0x3a2a30, 0.8], exp: 1.05, night: 0.25 },
    night: { top: 0x050a1c, bottom: 0x1b2a4a, fog: 0x101a30, sun: [0x8fa8ff, 0.25], sunPos: [200, 500, -300], hemi: [0x30406a, 0x0a0a12, 0.35], exp: 1.1, night: 1 },
  };
  let mode = "day";
  function setMode(k) {
    mode = k; const M = MODES[k];
    skyU.top.value.setHex(M.top); skyU.bottom.value.setHex(M.bottom); scene.fog.color.setHex(M.fog);
    sun.color.setHex(M.sun[0]); sun.intensity = M.sun[1]; sun.position.set(...M.sunPos);
    hemi.color.setHex(M.hemi[0]); hemi.groundColor.setHex(M.hemi[1]); hemi.intensity = M.hemi[2];
    renderer.toneMappingExposure = M.exp;
    ironM.emissive.setHex(M.night ? 0xffa033 : 0x000000); ironM.emissiveIntensity = M.night * 0.75;
    deckM.emissive.setHex(M.night ? 0xff9a2a : 0); deckM.emissiveIntensity = M.night * 0.5;
    glassM.emissive.setHex(M.night ? 0xffd08a : 0); glassM.emissiveIntensity = M.night * 0.9;
    spU.on.value = k === "night" ? 1 : 0; searchM.opacity = k === "night" ? 0.07 : 0; beaconM.color.setHex(k === "day" ? 0x9a8a70 : 0xfff2c0);
    nightLights.forEach((l) => (l.intensity = M.night * 9000));
    city.material.color.setHex(k === "night" ? 0x2a2c3a : 0xe3dccb);
  }
  setMode("day");

  /* ---------- 건설 진행 (클리핑) ---------- */
  function setBuild(h) { clip.constant = h; sparkle.visible = h > 320; }

  /* ---------- 카메라 비행 ---------- */
  let fly = null;
  function flyTo(cam, target, dur = 1.8) {
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: V(...cam), t1: V(...target), s: performance.now(), dur: dur * 1000 };
  }
  let ride = null;
  function elevatorRide(onAlt, done) {
    const path = [[0, 2], [57, 6], [115, 10], [276, 18], [276, 22]];
    ride = { s: performance.now(), path, onAlt, done };
  }

  /* ---------- 루프 ---------- */
  const clock = new THREE.Clock();
  let autoRotate = false;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container); resize();
  function frame() {
    const dt = clock.getDelta(), T = clock.elapsedTime;
    if (fly) {
      const k = Math.min(1, (performance.now() - fly.s) / fly.dur), e = ease(k);
      camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e);
      // 위로 살짝 호를 그리며 이동
      camera.position.y += Math.sin(k * Math.PI) * fly.p0.distanceTo(fly.p1) * 0.12;
      if (k >= 1) fly = null;
    }
    if (ride) {
      const t = (performance.now() - ride.s) / 1000, P = ride.path;
      let alt = P[P.length - 1][0];
      for (let i = 1; i < P.length; i++) if (t < P[i][1]) { const [a0, t0] = P[i - 1], [a1, t1] = P[i]; alt = a0 + (a1 - a0) * ease((t - t0) / (t1 - t0)); break; }
      if (t < P[0][1]) alt = 0;
      const ang = 0.75 + T * 0.1, r = halfWidth(alt) + 70;
      camera.position.set(Math.cos(ang) * r, alt + 14, Math.sin(ang) * r);
      controls.target.set(0, alt, 0);
      if (alt > 270) { controls.target.set(Math.cos(ang) * 400, 120, Math.sin(ang) * 400); }
      ride.onAlt?.(alt);
      if (t > P[P.length - 1][1]) { const d = ride.done; ride = null; d?.(); }
    }
    controls.autoRotate = autoRotate && !fly && !ride; controls.autoRotateSpeed = 0.6;
    controls.update();
    for (const e of cabs) {
      const p = (T * 0.05 + e.ph) % 1, k = p < 0.5 ? p * 2 : 2 - p * 2;
      if (e.kind === "leg") { const h = 3 + k * 108, w = halfWidth(h) - interp(L_KNOTS, Math.min(h, 115)) / 2; e.c.position.set(e.sx * w, h, e.sz * w); }
      else e.c.position.set(e.dx * 1.6, 118 + k * 155, 0);
    }
    spU.time.value = T; search.rotation.y = T * 0.6;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  const proj = new THREE.Vector3();
  function project(p) {
    proj.set(...p).project(camera);
    const r = renderer.domElement;
    return { x: (proj.x * 0.5 + 0.5) * r.clientWidth, y: (-proj.y * 0.5 + 0.5) * r.clientHeight, visible: proj.z < 1 && Math.abs(proj.x) < 1.05 && Math.abs(proj.y) < 1.05 };
  }

  return {
    renderer, camera, controls, setMode, setBuild, flyTo, elevatorRide, project,
    setAutoRotate: (v) => (autoRotate = v), stopRide: () => (ride = null),
    targetHeight: () => controls.target.y, isRiding: () => !!ride, beamCount: beams.length,
  };
}
