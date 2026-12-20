/* 3D-модели белковых структур для страниц тем. Собирается esbuild'ом в demo/vendor/mol3d.js
 *   cd tools && npm run build:3d
 * Модели строятся в браузере по геометрии (1 единица ≈ 2 Å): α-спираль — 3,6 остатка на виток,
 * подъём 1,5 Å на остаток; β-слой — расстояние между участками 4,8 Å; связи — по реальным парам.
 * MOL3D.mount(el, kind, ui) → { set(state), destroy() }.  kind: levels | helix | sheet | zipper | zinc | ribonuclease | synapse
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, SphereGeometry, CylinderGeometry, MeshStandardMaterial,
  HemisphereLight, DirectionalLight, Vector3, CatmullRomCurve3, TubeGeometry, Color, Quaternion, Shape, ExtrudeGeometry,
  BufferGeometry, BufferAttribute, DoubleSide, BackSide, LatheGeometry, CapsuleGeometry, TorusGeometry, Vector2,
  CanvasTexture, RepeatWrapping, SRGBColorSpace, InstancedMesh, Object3D, PointLight
} from 'three';

const UP = new Vector3(0, 1, 0);
const V = (x, y, z) => new Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Цвета темы: CSS-переменные → THREE.Color ---------- */
function palette(el) {
  const probe = document.createElement('i');
  probe.style.display = 'none';
  el.appendChild(probe);
  const get = (v, fb) => { probe.style.color = fb; probe.style.color = `var(${v}, ${fb})`; return new Color(getComputedStyle(probe).color); };
  const P = {
    primary: get('--md-primary', '#076D17'), secondary: get('--md-secondary', '#700053'), tertiary: get('--md-tertiary', '#7A49C0'),
    k1: get('--k-1', '#1F5FBF'), k2: get('--k-2', '#A35A00'), k3: get('--md-tertiary', '#7A49C0'), k4: get('--k-4', '#00696E'),
    np: get('--aa-np', '#A35A00'), an: get('--aa-an', '#B3261E'), ca: get('--aa-ca', '#1F5FBF'), un: get('--md-primary', '#076D17'),
    ink: get('--md-on-surface', '#181D17'), muted: get('--md-outline', '#717970'), hb: get('--md-secondary', '#700053'),
    sulfur: new Color('#E8B400'), zinc: new Color('#8FA3B8'), oxygen: new Color('#E0453A'), nitrogen: new Color('#3B6FE0'), hydrogen: new Color('#F2F2F2')
  };
  probe.remove();
  return P;
}

/* ---------- Сцена: рендерер, камера, вращение, видимость ---------- */
function stage(host, { tilt = -0.25 } = {}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const cv = renderer.domElement;
  cv.className = 'm3-canvas';
  cv.setAttribute('aria-hidden', 'true');
  host.appendChild(cv);
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 400);
  scene.add(new HemisphereLight(0xffffff, 0x8899aa, 1.6));
  const key = new DirectionalLight(0xffffff, 2.2); key.position.set(4, 8, 10); scene.add(key);
  const rim = new DirectionalLight(0xffffff, 0.7); rim.position.set(-8, -3, -6); scene.add(rim);
  const root = new Group(); root.rotation.x = tilt; scene.add(root);

  let dist = 20, distTo = 20, W = 1, H = 1;
  // радиус сцены → дистанция камеры, чтобы модель целиком помещалась и на узком экране
  // rH — полуширина (с учётом вращения вокруг оси Y), rV — полувысота модели
  let fitArgs = [10, 10];
  const fit = (rH, rV, now) => {
    if (rV === undefined || typeof rV === 'boolean') { now = rV; rV = rH; }
    fitArgs = [rH, rV];
    const vf = camera.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * camera.aspect);
    distTo = Math.max(rH / Math.tan(hf), rV / Math.tan(vf)) * 1.08 + rH * 0.6;
    if (now) dist = distTo;
  };

  const resize = () => {
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); fit(fitArgs[0], fitArgs[1], true);
  };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  // вращение: мышь — в любую сторону, палец — только по горизонтали (вертикальный жест прокручивает страницу)
  let drag = null, idle = 0, spin = 0.25;
  cv.style.touchAction = 'pan-y';
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, t: e.pointerType }; cv.setPointerCapture(e.pointerId); idle = 0; });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    root.rotation.y += (e.clientX - drag.x) * 0.012;
    if (drag.t === 'mouse') root.rotation.x = clamp(root.rotation.x + (e.clientY - drag.y) * 0.01, -1.2, 1.2);
    drag.x = e.clientX; drag.y = e.clientY; idle = 0;
  });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  let raf = 0, last = 0, visible = false, ticks = [];
  const frame = now => {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    idle += dt;
    if (!drag && idle > 2.5 && !reduced()) root.rotation.y += dt * spin;
    dist = lerp(dist, distTo, clamp(dt * 5));
    camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0);
    ticks.forEach(f => f(dt, now / 1000));
    renderer.render(scene, camera);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
  const io = new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); kick(); }, { rootMargin: '80px' });
  io.observe(host);
  const onVis = () => kick();
  document.addEventListener('visibilitychange', onVis);

  return {
    scene, root, camera, fit, kick,
    tick(f) { ticks.push(f); },
    setSpin(s) { spin = s; },
    nudge() { idle = 0; },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis);
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
      renderer.dispose(); renderer.forceContextLoss(); cv.remove();
    }
  };
}

/* ---------- Примитивы ---------- */
const GEO = {};
const sphereGeo = () => (GEO.s ||= new SphereGeometry(1, 28, 18));
const cylGeo = () => (GEO.c ||= new CylinderGeometry(1, 1, 1, 14, 1));
const mat = (c, o = {}) => new MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.05, ...o });
function ball(parent, p, r, m) { const s = new Mesh(sphereGeo(), m); s.position.copy(p); s.scale.setScalar(r); parent.add(s); return s; }
const _d = new Vector3(), _q = new Quaternion();
function placeStick(s, a, b, r) {
  _d.subVectors(b, a); const L = _d.length() || 1e-4;
  s.position.addVectors(a, b).multiplyScalar(0.5);
  s.quaternion.copy(_q.setFromUnitVectors(UP, _d.multiplyScalar(1 / L)));
  s.scale.set(r, L, r);
}
function stick(parent, a, b, r, m) { const s = new Mesh(cylGeo(), m); placeStick(s, a, b, r); parent.add(s); return s; }
/* пунктир (водородные и координационные связи): короткие цилиндры */
function dashes(parent, m, n = 5) {
  const g = new Group(); parent.add(g);
  const parts = Array.from({ length: n }, () => { const s = new Mesh(cylGeo(), m); g.add(s); return s; });
  const a2 = new Vector3(), b2 = new Vector3();
  g.userData.set = (a, b, r = 0.07) => {
    parts.forEach((s, i) => { a2.lerpVectors(a, b, (i + 0.18) / n); b2.lerpVectors(a, b, (i + 0.72) / n); placeStick(s, a2, b2, r); });
  };
  return g;
}
function tube(points, r, m, seg) {
  const curve = new CatmullRomCurve3(points, false, 'centripetal');
  return new Mesh(new TubeGeometry(curve, seg || points.length * 8, r, 10, false), m);
}
function setTube(mesh, points, r) {
  const curve = new CatmullRomCurve3(points, false, 'centripetal');
  const p = mesh.geometry.parameters;
  mesh.geometry.dispose();
  mesh.geometry = new TubeGeometry(curve, p.tubularSegments, r, p.radialSegments, false);
}
/* β-тяж: плоская «гофрированная» лента со стрелкой на конце (pts — по остаткам, n — нормаль к слою) */
function strand(points, width, thick, m, n = V(0, 1, 0)) {
  const pos = [], idx = [];
  const side = new Vector3(), dir = new Vector3(), up = n.clone().normalize();
  const L = points.length;
  const ring = (p, w, h) => {
    const base = pos.length / 3;
    const a = p.clone().addScaledVector(side, w / 2), b = p.clone().addScaledVector(side, -w / 2);
    [a.clone().addScaledVector(up, h / 2), b.clone().addScaledVector(up, h / 2), b.clone().addScaledVector(up, -h / 2), a.clone().addScaledVector(up, -h / 2)]
      .forEach(v => pos.push(v.x, v.y, v.z));
    return base;
  };
  const head = Math.max(1, L - 2), rings = [];
  for (let i = 0; i < L; i++) {
    dir.subVectors(points[Math.min(i + 1, L - 1)], points[Math.max(i - 1, 0)]).normalize();
    side.crossVectors(dir, up).normalize();
    if (i < head) rings.push(ring(points[i], width, thick));
    else if (i === head) { rings.push(ring(points[i], width, thick)); rings.push(ring(points[i], width * 1.9, thick)); }
    else rings.push(ring(points[i], 0.05, thick));
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1];
    for (let q = 0; q < 4; q++) { const q2 = (q + 1) % 4; idx.push(a + q, b + q, b + q2, a + q, b + q2, a + q2); }
  }
  const f = rings[0]; idx.push(f, f + 2, f + 1, f, f + 3, f + 2);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new Mesh(g, m);
}

/* ---------- Геометрия вторичной структуры ---------- */
// α-спираль по оси Y: радиус 2,3 Å, 100° на остаток, подъём 1,5 Å
const HELIX = { r: 1.15, step: 100 * Math.PI / 180, rise: 0.75 };
const helixPt = (i, phase = 0, r = HELIX.r) => V(r * Math.cos(i * HELIX.step + phase), i * HELIX.rise, r * Math.sin(i * HELIX.step + phase));

/* =====================================================================
   1. Уровни структуры: первичная → вторичная → третичная → четвертичная
   ===================================================================== */
function levels(host, ui, C) {
  const S = stage(host, { tilt: -0.3 });
  const N = 32, COPIES = 4;
  const clsSeq = ['np', 'un', 'an', 'ca', 'un', 'np', 'np', 'ca', 'un', 'an', 'np', 'un', 'ca', 'np', 'an', 'un']; // классы остатков по кругу
  const resColor = i => C[clsSeq[i % clsSeq.length]];
  const protColors = [C.primary, C.k1, C.k2, C.tertiary];

  // позиции для каждого уровня (копия 0 — «наша» цепь)
  const prim = Array.from({ length: N }, (_, i) => V((i - (N - 1) / 2) * 1.0, (i % 2 ? 0.28 : -0.28), 0));
  const sec = Array.from({ length: N }, (_, i) => helixPt(i - (N - 1) / 2, 0));
  // третичная: пучок из трёх α-спиралей, соединённых петлями
  const axes = [[-1.9, -1.1, 1], [1.9, -1.1, -1], [0, 2.2, 1]];
  const segs = [[0, 9], [12, 21], [24, 31]];
  const ter = new Array(N);
  segs.forEach(([a, b], k) => {
    const [ax, az, dir] = axes[k], n = b - a + 1;
    for (let i = a; i <= b; i++) {
      const j = i - a, y = (j - (n - 1) / 2) * HELIX.rise * dir;
      const p = helixPt(0, j * HELIX.step + k, 0.95); ter[i] = V(ax + p.x, y, az + p.z);
    }
  });
  [[9, 12], [21, 24]].forEach(([a, b]) => {
    for (let i = a + 1; i < b; i++) {
      const t = (i - a) / (b - a), m = ter[a].clone().lerp(ter[b], t);
      m.y += (ter[a].y > 0 ? 1 : -1) * 1.4 * Math.sin(Math.PI * t); ter[i] = m;
    }
  });
  const quatOff = k => { const a = k * Math.PI / 2 + Math.PI / 4; return { o: V(Math.cos(a) * 5.4, (k % 2 ? 0.7 : -0.7), Math.sin(a) * 5.4), rot: -a }; };
  const place = (p, k) => { const { o, rot } = quatOff(k); const c = Math.cos(rot), s = Math.sin(rot); return V(p.x * c - p.z * s + o.x, p.y + o.y, p.x * s + p.z * c + o.z); };
  const LV = [prim, sec, ter, ter.map(p => place(p, 0))];
  const RH = [N * 0.5 + 0.6, 2.2, 4.6, 9.6], RV = [1.2, N * HELIX.rise / 2 + 1.2, 4.4, 5.6];

  const g = new Group(); S.root.add(g);
  const copies = [];
  for (let k = 0; k < COPIES; k++) {
    const cg = new Group(); g.add(cg);
    const bmat = mat(C.muted.clone()), beads = [];
    for (let i = 0; i < N; i++) beads.push(ball(cg, V(), 0.42, mat(k ? protColors[k] : resColor(i))));
    const base = k ? ter.map(p => place(p, k)) : null;
    const bb = tube(k ? base : prim, 0.16, bmat, N * 6); cg.add(bb);
    if (k) { beads.forEach((b, i) => b.position.copy(base[i])); cg.visible = false; }
    copies.push({ cg, beads, bb, pos: Array.from({ length: N }, () => V()) });
  }
  // водородные связи α-спирали (i → i+4)
  const hbMat = mat(C.hb, { transparent: true, opacity: 0 });
  const hbs = [];
  for (let i = 0; i + 4 < N; i += 1) hbs.push([i, dashes(g, hbMat, 4)]);

  let from = 0, to = 0, t = 1, cur = LV[0].map(p => p.clone()), fromPos = cur.map(p => p.clone());
  function apply(k) {
    const P = copies[0].pos;
    for (let i = 0; i < N; i++) P[i].lerpVectors(fromPos[i], LV[to][i], k);
    copies[0].beads.forEach((b, i) => b.position.copy(P[i]));
    setTube(copies[0].bb, P, 0.16);
    // остальные протомеры появляются только на четвёртом уровне
    const show = to === 3 ? k : from === 3 ? 1 - k : 0;
    for (let c = 1; c < COPIES; c++) {
      const cp = copies[c]; cp.cg.visible = show > 0.01;
      if (!cp.cg.visible) continue;
      const s = ease(clamp(show * 1.3 - (c - 1) * 0.15));
      cp.cg.scale.setScalar(Math.max(0.001, s));
    }
    // цвет цепи 0: по классам остатков → цвет протомера на четвёртом уровне
    const q = to === 3 ? k : from === 3 ? 1 - k : 0;
    copies[0].beads.forEach((b, i) => b.material.color.copy(resColor(i)).lerp(protColors[0], q));
    // водородные связи видны на втором уровне
    const hv = to === 1 ? k : from === 1 ? 1 - k : 0;
    hbMat.opacity = hv; hbs.forEach(([i, d]) => { d.visible = hv > 0.02; if (d.visible) { const a = P[i].clone().lerp(P[i + 4], 0.18), b = P[i + 4].clone().lerp(P[i], 0.18); d.userData.set(a, b, 0.05); } });
    S.fit(lerp(RH[from], RH[to], k), lerp(RV[from], RV[to], k));
  }
  function go(lv) {
    if (lv === to && t >= 1) return;
    fromPos = copies[0].pos.map(p => p.clone()); from = to; to = lv; t = reduced() ? 1 : 0;
    apply(reduced() ? 1 : 0); S.nudge(); S.kick();
  }
  S.tick(dt => { if (t < 1) { t = Math.min(1, t + dt / 1.3); apply(ease(t)); } });
  fromPos = prim.map(p => p.clone()); apply(1); S.fit(RH[0], RV[0], true);
  return { set: go, destroy: S.destroy };
}

/* =====================================================================
   2. α-спираль: остов, C=O и N–H, водородные связи n → n+4, радикалы
   ===================================================================== */
function helix(host, ui, C) {
  const S = stage(host, { tilt: -0.15 });
  const N = 16, g = new Group(); S.root.add(g);
  const ca = Array.from({ length: N }, (_, i) => helixPt(i - (N - 1) / 2));
  g.add(tube(ca, 0.2, mat(C.muted), N * 10));
  const mCa = mat(C.ink), mO = mat(C.oxygen), mN = mat(C.nitrogen), mH = mat(C.hydrogen), mR = mat(C.primary), mB = mat(C.muted);
  const radicals = new Group(); g.add(radicals);
  const hbMat = mat(C.hb, { emissive: C.hb.clone(), emissiveIntensity: 0.2 });
  const O = [], Hh = [];
  ca.forEach((p, i) => {
    ball(g, p, 0.3, mCa);
    const out = V(p.x, 0, p.z).normalize();
    const o = p.clone().addScaledVector(out, 0.35).add(V(0, 0.62, 0)); stick(g, p, o, 0.08, mB); ball(g, o, 0.24, mO); O.push(o);
    const n = p.clone().addScaledVector(out, 0.3).add(V(0, -0.5, 0)), h = n.clone().add(V(0, -0.32, 0));
    stick(g, p, n, 0.08, mB); ball(g, n, 0.22, mN); stick(g, n, h, 0.06, mB); ball(g, h, 0.15, mH); Hh.push(h);
    const r = p.clone().addScaledVector(out, 1.25); stick(radicals, p, r, 0.1, mB); ball(radicals, r, 0.38, mR);
  });
  const hb = [];
  for (let i = 0; i + 4 < N; i++) { const d = dashes(g, hbMat, 5); d.userData.set(O[i], Hh[i + 4], 0.055); hb.push(d); }
  S.fit(2.8, N * HELIX.rise / 2 + 1.2, true);
  let pulse = true;
  S.tick((dt, t) => { hbMat.emissiveIntensity = pulse && !reduced() ? 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3)) : 0.25; });
  return {
    // s = { hb: bool, radicals: bool }
    set(s) { radicals.visible = s.radicals !== false; hb.forEach(d => (d.visible = s.hb !== false)); pulse = s.hb !== false; S.nudge(); S.kick(); },
    destroy: S.destroy
  };
}

/* =====================================================================
   3. β-структура: антипараллельная / параллельная, водородные связи между тяжами
   ===================================================================== */
function sheet(host, ui, C) {
  const S = stage(host, { tilt: 0.55 });
  const K = 4, R = 7, sp = 2.4, step = 1.7;
  let g = null, mode = 'anti';
  const colors = [C.k1, C.k3, C.k4, C.k2];
  function build() {
    if (g) { S.root.remove(g); g.traverse(o => { if (o.geometry && o.geometry !== GEO.s && o.geometry !== GEO.c) o.geometry.dispose(); }); }
    g = new Group(); S.root.add(g);
    const hbMat = mat(C.hb), rMat = mat(C.muted), loopMat = mat(C.muted);
    const pts = [];
    for (let k = 0; k < K; k++) {
      const z = (k - (K - 1) / 2) * sp, rev = mode === 'anti' && k % 2 === 1;
      const p = Array.from({ length: R }, (_, i) => V((i - (R - 1) / 2) * step, (i % 2 ? 0.32 : -0.32), z));
      if (rev) p.reverse();
      pts.push(p);
      g.add(strand(p, 1.0, 0.22, mat(colors[k])));
      // радикалы — поочерёдно над и под слоем
      p.forEach((q, i) => { const up = (q.y > 0 ? 1 : -1); const r = q.clone().add(V(0, up * 1.1, 0)); stick(g, q, r, 0.08, rMat); ball(g, r, 0.3, rMat); });
    }
    // водородные связи между соседними тяжами (в каждой второй позиции)
    for (let k = 0; k + 1 < K; k++) {
      for (let i = 0; i < R - 1; i += 2) {
        const xa = (i - (R - 1) / 2) * step;
        const a = V(xa, 0, (k - (K - 1) / 2) * sp + 0.55), b = V(xa, 0, (k + 1 - (K - 1) / 2) * sp - 0.55);
        dashes(g, hbMat, 4).userData.set(a, b, 0.06);
      }
    }
    // β-изгибы (шпильки) — только у антипараллельного слоя одной цепи
    if (mode === 'anti') {
      for (let k = 0; k + 1 < K; k++) {
        const a = pts[k][R - 1], b = pts[k + 1][0];
        const m = a.clone().lerp(b, 0.5); m.x += (a.x > 0 ? 1.4 : -1.4);
        g.add(tube([a, a.clone().lerp(m, 0.6).setY(0), m, b.clone().lerp(m, 0.6).setY(0), b], 0.16, loopMat, 40));
      }
    }
    S.fit(Math.hypot(R * step / 2 + 1.5, K * sp / 2 + 0.6), true);
  }
  build();
  return { set(m) { mode = m; build(); S.nudge(); S.kick(); }, destroy: S.destroy };
}

/* =====================================================================
   4. «Лейциновая застёжка-молния»: две α-спирали сцеплены радикалами лейцина
   ===================================================================== */
function zipper(host, ui, C) {
  const S = stage(host, { tilt: -0.1 });
  const N = 26, g = new Group(); S.root.add(g);
  const sides = [-1, 1], ms = [mat(C.k1), mat(C.tertiary)], leuMat = mat(C.np), rMat = mat(C.muted);
  const H = sides.map((s, k) => {
    const grp = new Group(); g.add(grp);
    // лейцин в каждом седьмом остатке, радикал направлен к партнёру
    const phase = s < 0 ? 0 : Math.PI;
    const ca = Array.from({ length: N }, (_, i) => helixPt(i - (N - 1) / 2, phase));
    const bb = tube(ca, 0.22, ms[k], N * 8); grp.add(bb);
    const leus = [];
    ca.forEach((p, i) => {
      const out = V(p.x, 0, p.z).normalize();
      const isLeu = i % 7 === 3;
      if (isLeu) {
        // повернём направление к партнёру (по оси X)
        const dir = V(-s, 0, 0);
        const r = p.clone().addScaledVector(dir, 1.25);
        stick(grp, p, r, 0.12, leuMat); leus.push(ball(grp, r, 0.62, leuMat));
      } else {
        const r = p.clone().addScaledVector(out, 0.9); stick(grp, p, r, 0.08, rMat); ball(grp, r, 0.26, rMat);
      }
      ball(grp, p, 0.26, ms[k]);
    });
    return { grp, s };
  });
  let target = 1, p = 0;
  const sepClosed = 1.95, sepOpen = 5.2;
  function apply() {
    // застёгивается снизу вверх
    H.forEach(({ grp, s }) => {
      grp.position.x = s * lerp(sepOpen, sepClosed, ease(clamp(p)));
      grp.rotation.z = s * 0.12 * (1 - ease(clamp(p)));
    });
    S.fit(lerp(7.6, 4.4, ease(clamp(p))), N * HELIX.rise / 2 + 1.4);
  }
  S.tick(dt => { const d = target - p; if (Math.abs(d) > 1e-3) { p += Math.sign(d) * Math.min(Math.abs(d), dt / 1.6); apply(); } });
  if (reduced()) p = 1;
  apply(); S.fit(7.6, N * HELIX.rise / 2 + 1.4, true);
  return { set(on) { target = on ? 1 : 0; S.nudge(); S.kick(); }, destroy: S.destroy };
}

/* =====================================================================
   5. «Цинковый палец»: β-шпилька + α-спираль, Zn²⁺ держат 2 Цис и 2 Гис; спираль входит в бороздку ДНК
   ===================================================================== */
function zinc(host, ui, C) {
  const S = stage(host, { tilt: -0.2 });
  const g = new Group(); S.root.add(g);
  const fin = new Group(); g.add(fin);
  // β-шпилька слева, α-спираль справа, Zn — между ними
  const hairA = [V(-2.6, -3.2, 0.4), V(-2.3, -1.7, 0.1), V(-2.6, -0.2, 0.4), V(-2.3, 1.3, 0.1)];
  const hairB = [V(-0.9, 1.3, 0.3), V(-1.2, -0.2, 0.0), V(-0.9, -1.7, 0.3), V(-1.2, -3.2, 0.0)];
  fin.add(strand(hairA, 0.9, 0.2, mat(C.k1), V(0, 0, 1)));
  fin.add(strand(hairB, 0.9, 0.2, mat(C.k1), V(0, 0, 1)));
  fin.add(tube([hairA[3], V(-1.75, 2.6, 0.2), hairB[0]], 0.16, mat(C.muted), 30));
  const hx = Array.from({ length: 12 }, (_, i) => { const p = helixPt(i - 5.5, 0.6, 0.9); return V(p.z + 1.7, p.y + 0.2, p.x); });
  fin.add(tube(hx, 0.24, mat(C.tertiary), 100));
  hx.forEach(p => ball(fin, p, 0.22, mat(C.tertiary)));
  fin.add(tube([hairB[3], V(-0.2, -4.0, 0.3), hx[0]], 0.16, mat(C.muted), 30));
  const zn = ball(fin, V(-0.35, -0.6, -1.3), 0.62, mat(C.zinc, { metalness: 0.6, roughness: 0.25, emissive: C.zinc.clone(), emissiveIntensity: 0.1 }));
  const lig = [
    [hairA[1], C.sulfur], [hairA[2], C.sulfur],        // 2 цистеина: атомы серы
    [hx[3], C.nitrogen], [hx[7], C.nitrogen]          // 2 гистидина: атомы азота кольца
  ];
  const coord = mat(C.muted);
  lig.forEach(([p, c]) => {
    const atom = p.clone().lerp(zn.position, 0.55);
    stick(fin, p, atom, 0.1, mat(C.muted)); ball(fin, atom, 0.34, mat(c));
    dashes(fin, coord, 3).userData.set(atom, zn.position, 0.06);
  });
  // ДНК: две сахарофосфатные цепи и пары оснований
  const dna = new Group(); g.add(dna);
  const L = 22, rD = 2.0, pitch = 6.8;
  const strandPts = off => Array.from({ length: L }, (_, i) => { const y = (i - (L - 1) / 2) * pitch / 10, a = i * 2 * Math.PI / 10 + off; return V(rD * Math.cos(a), y, rD * Math.sin(a)); });
  const s1 = strandPts(0), s2 = strandPts(Math.PI * 0.75);
  dna.add(tube(s1, 0.22, mat(C.k2), 160)); dna.add(tube(s2, 0.22, mat(C.k2), 160));
  const bpm = [mat(C.k4), mat(C.k1)];
  s1.forEach((p, i) => { const m = p.clone().lerp(s2[i], 0.5); stick(dna, p, m, 0.12, bpm[i % 2]); stick(dna, m, s2[i], 0.12, bpm[(i + 1) % 2]); });
  let bind = 1, cur = 0;
  function apply() {
    const k = ease(clamp(cur));
    fin.position.set(lerp(-4.8, -2.3, k), 0, 0);
    dna.position.set(lerp(5.2, 3.1, k), 0, 0);
  }
  S.tick((dt, t) => {
    const d = bind - cur; if (Math.abs(d) > 1e-3) { cur += Math.sign(d) * Math.min(Math.abs(d), dt / 1.4); apply(); }
    zn.material.emissiveIntensity = reduced() ? 0.15 : 0.12 + 0.25 * (0.5 + 0.5 * Math.sin(t * 2.4));
  });
  if (reduced()) cur = 1;
  apply(); S.fit(7.2, true);
  return { set(on) { bind = on ? 1 : 0; S.nudge(); S.kick(); }, destroy: S.destroy };
}

/* =====================================================================
   6. Рибонуклеаза: денатурация (мочевина + β-меркаптоэтанол) и ренатурация, 4 дисульфидные связи
   ===================================================================== */
function ribonuclease(host, ui, C) {
  const S = stage(host, { tilt: -0.2 });
  const N = 44, g = new Group(); S.root.add(g);
  // нативная укладка: точки вдоль трилистника, разнесённые на 3,8 Å по длине цепи
  const knot = t => V(Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -Math.sin(3 * t) * 1.2);
  const dense = []; for (let i = 0; i <= 2000; i++) dense.push(knot(i / 2000 * Math.PI * 2 * 0.97));
  let len = 0; const acc = [0]; for (let i = 1; i < dense.length; i++) { len += dense[i].distanceTo(dense[i - 1]); acc.push(len); }
  const scale = (N - 1) * 1.9 / len;
  const nat = []; for (let i = 0, j = 0; i < N; i++) { const target = i / (N - 1) * len; while (j < acc.length - 1 && acc[j] < target) j++; nat.push(dense[j].clone().multiplyScalar(scale)); }
  const c0 = nat.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / N); nat.forEach(p => p.sub(c0));
  const rNat = Math.max(...nat.map(p => Math.hypot(p.x, p.z))) + 0.7, hNat = Math.max(...nat.map(p => Math.abs(p.y))) + 0.7;
  const unf = Array.from({ length: N }, (_, i) => V((i - (N - 1) / 2) * 0.62, 1.6 * Math.sin(i * 0.55), 1.4 * Math.cos(i * 0.42)));
  // 4 пары цистеинов: ближайшие в пространстве, но далёкие по цепи
  const pairs = [], used = new Set(), cand = [];
  for (let i = 0; i < N; i++) for (let j = i + 6; j < N; j++) cand.push([nat[i].distanceTo(nat[j]), i, j]);
  cand.sort((a, b) => a[0] - b[0]);
  for (const [, i, j] of cand) { if (pairs.length === 4) break; if ([i, j, i - 1, i + 1, j - 1, j + 1].some(x => used.has(x))) continue; pairs.push([i, j]); used.add(i); used.add(j); }
  const cys = new Set(pairs.flat());
  const beadMat = mat(C.primary), cysMat = mat(C.sulfur), ssMat = mat(C.sulfur, { transparent: true, opacity: 1 });
  const beads = Array.from({ length: N }, (_, i) => ball(g, V(), cys.has(i) ? 0.48 : 0.38, cys.has(i) ? cysMat : beadMat));
  const bb = tube(Array.from({ length: N }, () => V()), 0.17, mat(C.muted), N * 6); g.add(bb);
  const ss = pairs.map(() => { const s = new Mesh(cylGeo(), ssMat); g.add(s); return s; });
  // молекулы мочевины и β-меркаптоэтанола вокруг белка
  const agents = new Group(); g.add(agents);
  const agMat = mat(C.k1, { transparent: true, opacity: 0 });
  const seeds = Array.from({ length: 46 }, (_, i) => ({ p: V(Math.sin(i * 12.9) * 9, Math.sin(i * 78.2) * 5, Math.cos(i * 37.1) * 5), ph: i }));
  const agBalls = seeds.map(s => ball(agents, s.p, 0.2, agMat));
  let state = 0, cur = 0, agent = 0, agentTo = 0; // 0 — нативная, 1 — развёрнута
  const P = nat.map(p => p.clone());
  function apply() {
    const k = ease(clamp(cur));
    for (let i = 0; i < N; i++) { P[i].lerpVectors(nat[i], unf[i], k); beads[i].position.copy(P[i]); }
    setTube(bb, P, 0.17);
    ssMat.opacity = clamp(1 - k * 2.5);
    pairs.forEach(([i, j], n) => { ss[n].visible = ssMat.opacity > 0.02; placeStick(ss[n], P[i], P[j], 0.14); });
    S.fit(lerp(rNat, N * 0.31 + 0.8, k), lerp(hNat, 2.6, k));
  }
  S.tick((dt, t) => {
    const d = state - cur; if (Math.abs(d) > 1e-3) { cur += Math.sign(d) * Math.min(Math.abs(d), dt / (state ? 1.5 : 2.6)); apply(); }
    const da = agentTo - agent; if (Math.abs(da) > 1e-3) agent += Math.sign(da) * Math.min(Math.abs(da), dt / 0.8);
    agMat.opacity = agent * 0.85; agents.visible = agent > 0.01;
    if (agents.visible && !reduced()) agBalls.forEach((b, i) => { const s = seeds[i]; b.position.set(s.p.x + Math.sin(t * 0.7 + s.ph) * 0.6, s.p.y + Math.cos(t * 0.9 + s.ph) * 0.6, s.p.z + Math.sin(t * 0.5 + s.ph * 2) * 0.6); });
  });
  apply(); S.fit(rNat, hNat, true);
  return {
    set(s) { if (s === 'den') { state = 1; agentTo = 1; } else { state = 0; agentTo = 0; } if (reduced()) { cur = state; agent = agentTo; apply(); } S.nudge(); S.kick(); },
    destroy: S.destroy
  };
}

/* =====================================================================
   7. Нервно-мышечный синапс в разрезе (по образцу учебной иллюстрации):
      аксон → пресинаптическое окончание (митохондрии, нейрофиламенты, пузырьки с ацетилхолином,
      Ca²⁺-каналы, экзоцитоз) → щель (ацетилхолин, ацетилхолинэстераза) → мышечное волокно
      (складки сарколеммы, Н-холинорецепторы, Na⁺-каналы, миофибриллы, Т-трубочки).
      Режим atropine — гладкомышечная клетка с М-холинорецепторами (7 спиралей + G-белок).
   Время цикла задаёт виджет: set({ mode: 'norm'|'atropine'|'ditilin', t: 0…8, labels: true|false })
   ===================================================================== */
const SYN = {
  ca: new Color('#A98BFF'), ach: new Color('#FFC24A'), na: new Color('#8FD3FF'), ache: new Color('#9BDB5A'),
  rec: new Color('#8E6BD8'), recB: new Color('#6E56B0'), nach: new Color('#3FC6B8'), drug: new Color('#FF4D63'),
  axon: new Color('#9DB4E8'), mem: new Color('#C9B8FF'), mito: new Color('#C4675A'), fil: new Color('#B0705A'),
  muscle: new Color('#D8847A'), smooth: new Color('#D99A8E'), ttub: new Color('#E2B65A'), gprot: new Color('#E79B4B')
};
function stripeTex(base, band, rep) {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64;
  const x = cv.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 4, 64);
  x.fillStyle = band; x.fillRect(0, 0, 4, 20); x.globalAlpha = 0.5; x.fillRect(0, 40, 4, 5);
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1, rep); t.colorSpace = SRGBColorSpace;
  return t;
}
function synapse(host, ui, C) {
  const S = stage(host, { tilt: 0.12 });
  S.setSpin(0);
  S.root.rotation.y = -0.42;
  S.scene.add(new PointLight(0xffd68a, 0, 14, 1.6));
  const glowL = S.scene.children[S.scene.children.length - 1];
  const g = new Group(); g.position.y = -0.9; S.root.add(g);
  const rnd = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const glass = (c, o, e = 0) => new MeshStandardMaterial({ color: c, roughness: 0.25, metalness: 0, transparent: true, opacity: o, depthWrite: false, side: DoubleSide, emissive: c.clone(), emissiveIntensity: e });
  const shiny = (c, e = 0, o = {}) => mat(c, { emissive: c.clone(), emissiveIntensity: e, ...o });
  const dummy = new Object3D();

  /* ---------- мышечное волокно: цилиндр вдоль X, вырез спереди-снизу ---------- */
  const R = 3.1, CY = -1.05 - R, HALF = 8.2;
  const grooveX = [-5.2, -2.6, 0, 2.6, 5.2];
  const groove = (x, z) => {
    if (Math.abs(x) > 6.2 || Math.abs(z) > 2.2) return 0;
    const env = clamp((6.2 - Math.abs(x)) / 1.2) * clamp((2.2 - Math.abs(z)) / 0.9);
    return env * 0.95 * Math.max(0, Math.cos((x / 2.6) * Math.PI)) ** 14;
  };
  const surfY = (x, z) => CY + Math.sqrt(Math.max(0, R * R - z * z)) - groove(x, z);
  const fg = new CylinderGeometry(R, R, HALF * 2, 180, 260, true, 0, Math.PI * 1.5);
  { const pa = fg.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const gx = pa.getX(i), gy = pa.getY(i), gz = pa.getZ(i);
      const wx = -gy, wy = gx, wz = gz;                         // после поворота на 90° вокруг Z
      if (wy > 0) { const d = groove(wx, wz), k = (R - d) / R; pa.setX(i, gx * k); pa.setZ(i, gz * k); }
    }
    fg.computeVertexNormals(); }
  const fibTex = stripeTex('#f2c1b8', '#c4675f', 64);
  const fibMat = mat(SYN.muscle, { map: fibTex, side: DoubleSide, roughness: 0.55, emissive: SYN.muscle.clone(), emissiveIntensity: 0 });
  const fiber = new Mesh(fg, fibMat); fiber.rotation.z = Math.PI / 2; fiber.position.y = CY; g.add(fiber);
  // внутренняя поверхность разреза чуть темнее: второй слой
  const inner = new Mesh(new CylinderGeometry(R - 0.12, R - 0.12, HALF * 2, 90, 1, true, 0, Math.PI * 1.5), mat(SYN.muscle.clone().multiplyScalar(0.55), { side: BackSide }));
  inner.rotation.z = Math.PI / 2; inner.position.y = CY; g.add(inner);
  // миофибриллы
  const myo = new Group(); g.add(myo);
  const myoMat = mat(new Color('#ffffff'), { map: stripeTex('#e9aaa1', '#a8484a', 56), roughness: 0.6 });
  for (let a = 0; a < 3; a++) for (let k = 0; k < [1, 6, 11][a]; k++) {
    const rr = [0, 1.05, 2.05][a], ang = k / [1, 6, 11][a] * Math.PI * 2 + a * 0.3;
    const m = new Mesh(new CylinderGeometry(0.48, 0.48, HALF * 2 - 0.4, 18), myoMat);
    m.rotation.z = Math.PI / 2; m.position.set(0, CY + Math.sin(ang) * rr, Math.cos(ang) * rr); myo.add(m);
  }
  // Т-трубочки и саркоплазматический ретикулум
  const tt = new Group(); g.add(tt);
  const ttMat = shiny(SYN.ttub, 0.15);
  [-6.4, -3.9, 3.9, 6.4].forEach(x => {
    const ring = new Mesh(new TorusGeometry(R - 0.3, 0.09, 8, 90, Math.PI * 1.5), ttMat);
    ring.rotation.y = -Math.PI / 2; ring.position.set(x, CY, 0); tt.add(ring);
    tt.add(tube([V(x, CY + R - 0.4, 0.8), V(x + 0.9, CY + 1.2, 1.9), V(x + 1.6, CY - 0.6, 2.4), V(x + 2.2, CY - 2.2, 1.6)], 0.07, ttMat, 40));
  });

  /* ---------- пресинаптическое окончание (тело вращения с вырезом) + аксон ---------- */
  const prof = [[0.01, 1.25], [2.6, 1.25], [3.6, 1.35], [4.3, 1.85], [4.65, 2.7], [4.55, 3.7], [3.95, 4.6], [2.9, 5.35], [1.9, 5.9], [1.45, 6.5]].map(([r, y]) => new Vector2(r, y));
  const OPEN = 0.3 * Math.PI;
  const bout = new Mesh(new LatheGeometry(prof, 120, OPEN, Math.PI * 2 - 2 * OPEN), glass(SYN.axon, 0.26, 0.05));
  bout.renderOrder = 3; g.add(bout);
  const bIn = new Mesh(new LatheGeometry(prof.map(p => new Vector2(Math.max(0.01, p.x - 0.16), p.y + (p.y < 1.3 ? 0.14 : 0))), 120, OPEN, Math.PI * 2 - 2 * OPEN), glass(SYN.mem, 0.16));
  bIn.renderOrder = 2; g.add(bIn);
  // срез мембраны по краям выреза: двойная линия (бислой)
  const memMat = shiny(SYN.mem, 0.25);
  [OPEN, -OPEN].forEach(ph => [0, 0.16].forEach(dr => {
    g.add(tube(prof.map(p => V(Math.max(0.01, p.x - dr) * Math.sin(ph), p.y + (p.y < 1.3 ? dr : 0), Math.max(0.01, p.x - dr) * Math.cos(ph))), 0.05, memMat, 80));
  }));
  // аксон уходит вверх-влево
  const axPts = [V(0, 6.3, 0), V(-0.4, 7.6, 0), V(-1.8, 8.9, 0), V(-4.2, 9.8, 0), V(-7.5, 10.3, 0)];
  const axon = tube(axPts, 1.45, glass(SYN.axon, 0.22, 0.05), 60); axon.renderOrder = 3; g.add(axon);
  // нейрофиламенты / микротрубочки
  const filMat = shiny(SYN.fil, 0.1);
  for (let k = 0; k < 6; k++) {
    const o = (k - 2.5) * 0.32, z = (rnd(k, 4) - 0.5) * 1.2;
    g.add(tube([V(-7 + o * 0.3, 10.1 + o, z), V(-3.6, 9.6 + o, z), V(-1.2 + o, 8.2, z * 0.8), V(-0.6 + o * 1.5, 6.3, z * 0.6), V(-1.6 + o * 2.2, 4.6, z * 0.6 - 1)], 0.05, filMat, 50));
  }
  // митохондрии
  const mitoMat = shiny(SYN.mito, 0.08), crMat = shiny(SYN.mito.clone().multiplyScalar(1.35), 0.1);
  [[V(-2.6, 4.2, -1.6), 0.6, 0.3], [V(2.4, 3.6, -2.4), -0.5, -0.4]].forEach(([p, rz, ry]) => {
    const m = new Group(); m.position.copy(p); m.rotation.set(0, ry, rz); g.add(m);
    const body = new Mesh(new CapsuleGeometry(0.5, 1.3, 8, 18), mitoMat); body.rotation.z = Math.PI / 2; m.add(body);
    for (let k = -2; k <= 2; k++) { const c = new Mesh(new TorusGeometry(0.42, 0.045, 6, 24), crMat); c.rotation.y = Math.PI / 2; c.position.x = k * 0.3; m.add(c); }
  });
  // синаптические пузырьки с гранулами ацетилхолина
  const vesMat = glass(SYN.mem, 0.3, 0.08);
  const vesP = [];
  for (let i = 0; vesP.length < 12 && i < 400; i++) {
    const y = 1.8 + rnd(i, 2) * 3.1, r = 4.2 - (y - 2.5) ** 2 * 0.28;
    const a = Math.PI * 0.35 + rnd(i) * Math.PI * 1.3, rr = (0.25 + rnd(i, 3) * 0.6) * r;
    const p = V(Math.sin(a) * rr, y, Math.cos(a) * rr);
    if (Math.hypot(p.x, p.z) < 1.4 && y < 3.4) continue;
    if (vesP.some(q => q.distanceTo(p) < 1.45)) continue;
    if (p.distanceTo(V(-2.6, 4.2, -1.6)) < 1.5 || p.distanceTo(V(2.4, 3.6, -2.4)) < 1.5) continue;
    vesP.push(p);
  }
  const achGlow = shiny(SYN.ach, 0.55);
  const GR = 9, granules = new InstancedMesh(sphereGeo(), achGlow, vesP.length * GR); g.add(granules);
  vesP.forEach((p, i) => {
    const s = ball(g, p, 0.62, vesMat); s.renderOrder = 4;
    for (let k = 0; k < GR; k++) {
      const u = rnd(i * 31 + k, 5) * 2 - 1, th = rnd(i * 17 + k, 6) * Math.PI * 2, rr = 0.36 * Math.cbrt(rnd(i + k * 7, 8));
      dummy.position.set(p.x + Math.sqrt(1 - u * u) * Math.cos(th) * rr, p.y + u * rr, p.z + Math.sqrt(1 - u * u) * Math.sin(th) * rr);
      dummy.scale.setScalar(0.11); dummy.updateMatrix(); granules.setMatrixAt(i * GR + k, dummy.matrix);
    }
  });
  // два «рабочих» пузырька у активных зон: подходят и сливаются с мембраной (экзоцитоз)
  const DOCK = [V(-0.9, 1.25, 0.9), V(1.2, 1.25, -0.4)];
  const work = DOCK.map((d, i) => {
    const v = new Group(); g.add(v);
    const s = ball(v, V(), 0.62, glass(SYN.mem, 0.34, 0.1)); s.renderOrder = 4;
    const dots = Array.from({ length: 8 }, (_, k) => ball(v, V(Math.cos(k * 0.8 + i) * 0.33, (k % 3 - 1) * 0.22, Math.sin(k * 0.8 + i) * 0.33), 0.11, achGlow));
    return { v, s, dots, top: d.clone().add(V(0, 1.7, 0)), dock: d.clone().add(V(0, 0.5, 0)), d: i * 0.25 };
  });
  // Ca²⁺-каналы в боковой мембране окончания и ионы Ca²⁺
  const caMat = shiny(SYN.ca, 0.3), caIonMat = shiny(SYN.ca, 0.7);
  const CH = [1.15, -1.25, 2.6].map(ph => {
    const y = 2.45, r = 4.55, p = V(r * Math.sin(ph), y, r * Math.cos(ph)), n = V(Math.sin(ph), 0.35, Math.cos(ph)).normalize();
    const c = new Group(); c.position.copy(p); c.quaternion.setFromUnitVectors(V(1, 0, 0), n); g.add(c);
    [-0.2, 0.2].forEach(o => { const l = new Mesh(new CapsuleGeometry(0.17, 0.55, 6, 12), caMat); l.rotation.z = Math.PI / 2; l.position.set(0, o, 0); c.add(l); });
    return { p, n };
  });
  const caIons = CH.flatMap((c, i) => [0, 1, 2].map(j => ({ m: ball(g, V(), 0.17, caIonMat), from: c.p.clone().addScaledVector(c.n, 1.6 + j * 0.5).add(V(0, (j - 1) * 0.45, 0)), to: c.p.clone().addScaledVector(c.n, -1.1 - j * 0.3), d: i * 0.14 + j * 0.12 })));

  /* ---------- постсинаптическая мембрана: рецепторы, каналы, фермент ---------- */
  const RP = [[-3.9, 0.8], [-1.3, -0.7], [1.3, 0.9], [3.9, -0.6], [-1.1, 1.5], [1.5, -1.6]].map(([x, z]) => {
    const y = surfY(x, z); return { p: V(x, y, z), n: V(0, y - CY, z).normalize() };
  });
  const place = (obj, p, n, lift = 0) => { obj.position.copy(p).addScaledVector(n, lift); obj.quaternion.setFromUnitVectors(UP, n); };
  // Н-холинорецептор: 5 субъединиц (α, β, δ, α, γ) вокруг поры
  const subA = shiny(SYN.rec, 0.12), subB = shiny(SYN.recB, 0.08);
  const poreMat = new MeshStandardMaterial({ color: SYN.na, emissive: SYN.na.clone(), emissiveIntensity: 0.9, transparent: true, opacity: 0, depthWrite: false });
  const naMat = shiny(SYN.na, 0.6);
  const nRec = RP.map(({ p, n }) => {
    const r = new Group(); place(r, p, n); g.add(r);
    const subs = [0, 1, 2, 3, 4].map(k => { const s = new Mesh(new CapsuleGeometry(0.25, 1.15, 6, 14), k === 0 || k === 3 ? subA : subB); r.add(s); return { s, a: k / 5 * Math.PI * 2 }; });
    const pore = new Mesh(new CylinderGeometry(0.13, 0.13, 1.9, 10, 1, true), poreMat); pore.position.y = 0.35; r.add(pore);
    const na = [0, 1, 2].map(() => ball(g, V(), 0.15, naMat));
    return { r, subs, na, p, n, siteL: [0, 3].map(k => { const a = k / 5 * Math.PI * 2; return V(Math.cos(a) * 0.6, 1.35, Math.sin(a) * 0.6); }) };
  });
  const setOpen = (rec, k) => rec.subs.forEach(({ s, a }) => {
    const Rr = 0.36 + 0.14 * k;
    s.position.set(Math.cos(a) * Rr, 0.45, Math.sin(a) * Rr);
    s.rotation.set(Math.sin(a) * 0.14 * k, 0, -Math.cos(a) * 0.14 * k);
  });
  // М-холинорецептор: 7 трансмембранных спиралей + G-белок под мембраной
  const mHel = shiny(SYN.rec, 0.1), gMat = shiny(SYN.gprot, 0.1), drugMat = shiny(SYN.drug, 0.35);
  const mRec = RP.map(({ p, n }) => {
    const r = new Group(); place(r, p, n); g.add(r);
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2, h = new Mesh(new CapsuleGeometry(0.14, 1.2, 5, 10), mHel);
      h.position.set(Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5); h.rotation.set(0, -a, (k % 2 ? 1 : -1) * 0.25); r.add(h);
    }
    [[0, -1.25, 0, 0.36], [0.42, -1.4, 0.2, 0.27], [-0.38, -1.35, -0.2, 0.28]].forEach(([x, y, z, s]) => ball(r, V(x, y, z), s, gMat));
    const atr = ball(r, V(0, 0.95, 0), 1, drugMat); atr.scale.set(0.34, 0.24, 0.34);
    return { r, atr, siteL: [V(-0.35, 1.05, 0), V(0.35, 1.05, 0)] };
  });
  // потенциалзависимые Na⁺-каналы в глубине складок
  const nachMat = shiny(SYN.nach, 0.15);
  const NCH = [[-2.6, 0.4], [0, -0.3], [2.6, 0.5], [-5.2, -0.2], [5.2, 0.2]].map(([x, z]) => {
    const y = surfY(x, z), n = V(0, 1, 0), c = new Group(); place(c, V(x, y, z), n, -0.1); g.add(c);
    [-0.2, 0.2].forEach(o => { const l = new Mesh(new CapsuleGeometry(0.17, 0.75, 6, 12), nachMat); l.position.set(o, 0, 0); c.add(l); });
    return { c, p: V(x, y, z), na: ball(g, V(), 0.14, naMat) };
  });
  // ацетилхолинэстераза, закреплённая на базальной мембране в щели
  const aeMat = shiny(SYN.ache, 0.1);
  const AE = [[-2.6, 1.2], [0, 1.6], [2.6, -1.2], [-5.0, 0.4], [5.0, -0.4], [0.1, -1.7]].map(([x, z]) => {
    const p = V(x, surfY(x, z) + 0.75, z), e = new Group(); e.position.copy(p); g.add(e);
    [[0, 0, 0, 0.34], [0.3, 0.12, 0.08, 0.24], [-0.26, 0.1, -0.14, 0.25], [0.04, 0.22, -0.26, 0.2]].forEach(([a, b, c, s]) => ball(e, V(a, b, c), s, aeMat));
    stick(e, V(0, -0.15, 0), V(0, -0.8, 0), 0.04, mat(C.muted));
    return p;
  });

  /* ---------- медиатор ---------- */
  // облако ацетилхолина (экзоцитоз → диффузия → гидролиз)
  const CLOUD = 90, cloud = new InstancedMesh(sphereGeo(), achGlow, CLOUD); g.add(cloud);
  const cl = Array.from({ length: CLOUD }, (_, i) => {
    const src = DOCK[i % 2], a = rnd(i, 9) * Math.PI * 2, rr = 0.6 + Math.sqrt(rnd(i, 10)) * 5.2;
    const x = src.x + Math.cos(a) * rr * 0.9, z = src.z + Math.sin(a) * rr * 0.55;
    const yTop = 1.1, yBot = surfY(clamp(x, -8, 8), clamp(z, -2.9, 2.9)) + 0.25;
    return { src, to: V(x, lerp(yBot, yTop, rnd(i, 11)), z), d: rnd(i, 12) * 0.5, w: rnd(i, 13) * 6, s: 0.07 + rnd(i, 14) * 0.06 };
  });
  // «меченые» молекулы ацетилхолина, которые садятся на рецепторы
  const achBig = shiny(SYN.ach, 0.8);
  const mol = () => { const m = new Group(); ball(m, V(-0.12, 0, 0), 0.17, achBig); ball(m, V(0.14, 0, 0), 0.13, achBig); g.add(m); return m; };
  const ACH = Array.from({ length: 12 }, (_, i) => ({ m: mol(), i, ae: AE[i % AE.length], wob: rnd(i, 7) * 6 }));
  // дитилин: «гантель» из двух остатков ацетилхолина, связывает оба α-центра
  const DIT = nRec.map((rec, i) => {
    const d = new Group(); g.add(d);
    const a = rec.r.localToWorld(rec.siteL[0].clone()), b = rec.r.localToWorld(rec.siteL[1].clone());
    return { d, a, b, i };
  });
  g.updateMatrixWorld(true);
  const toG = v => g.worldToLocal(v.clone());
  nRec.forEach(r => { r.r.updateMatrixWorld(true); r.sites = r.siteL.map(s => toG(r.r.localToWorld(s.clone()))); r.top = toG(r.r.localToWorld(V(0, 1.6, 0))); r.bot = toG(r.r.localToWorld(V(0, -1.4, 0))); });
  mRec.forEach(r => { r.r.updateMatrixWorld(true); r.sites = r.siteL.map(s => toG(r.r.localToWorld(s.clone()).add(V(0, 0.35, 0)))); });
  DIT.forEach(o => {
    const [a, b] = nRec[o.i].sites, hl = a.distanceTo(b) / 2;
    ball(o.d, V(-hl, 0, 0), 0.24, drugMat); ball(o.d, V(hl, 0, 0), 0.24, drugMat); stick(o.d, V(-hl, 0, 0), V(hl, 0, 0), 0.08, drugMat);
    o.mid = a.clone().add(b).multiplyScalar(0.5).add(V(0, 0.12, 0));
    o.d.quaternion.setFromUnitVectors(V(1, 0, 0), b.clone().sub(a).normalize());
    o.from = V(o.i % 2 ? 11 : -11, 2.5 + o.i * 0.3, (o.i % 3 - 1) * 4);
  });

  /* ---------- подписи-выноски (HTML поверх холста) ---------- */
  const layer = document.createElement('div'); layer.className = 'syn-labs'; host.appendChild(layer);
  const LB = [
    { t: 'Аксон двигательного нейрона', p: V(-5.5, 10.2, 1.2), k: 1, alt: { atropine: 'Аксон (парасимпатическое волокно)' } },
    { t: 'Пресинаптическое окончание', p: V(-3.9, 3.0, 2.1), k: 1 },
    { t: 'Синаптические пузырьки', p: vesP[0] || V(0, 4, 0), k: 2 },
    { t: 'Митохондрия', p: V(-2.6, 4.2, -1.6), k: 3 },
    { t: 'Ca²⁺-каналы', p: CH[0].p, k: 2 },
    { t: 'Экзоцитоз', p: DOCK[0].clone().add(V(0, 0.4, 0)), k: 2 },
    { t: 'Синаптическая щель', p: V(6.6, -0.2, 0.6), k: 2 },
    { t: 'Ацетилхолинэстераза', p: AE[3], k: 3 },
    { t: 'Н-холинорецепторы', p: RP[3].p.clone().add(V(0, 1.9, 0)), k: 1, alt: { atropine: 'М-холинорецепторы + атропин', ditilin: 'Дитилин на Н-холинорецепторах' } },
    { t: 'Na⁺-каналы', p: NCH[4].p, k: 3, alt: { atropine: '' } },
    { t: 'Складки сарколеммы', p: V(-3.9, surfY(-3.9, 1.9), 1.9), k: 2, alt: { atropine: '' } },
    { t: 'Миофибриллы', p: V(-5.5, CY - 1.0, 1.6), k: 2, alt: { atropine: '' } },
    { t: 'Т-трубочки', p: V(6.4, CY - 1.5, 2.6), k: 3, alt: { atropine: '' } },
    { t: 'Мышечное волокно', p: V(7.6, CY + 2.4, -0.8), k: 1, alt: { atropine: 'Гладкомышечная клетка' } }
  ].map(l => { const e = document.createElement('span'); e.className = 'syn-lab'; e.innerHTML = '<i></i><b></b>'; layer.appendChild(e); return { ...l, e, b: e.querySelector('b'), txt: '' }; });
  const pv = V();
  function labels(m, on) {
    layer.hidden = !on; if (!on) return;
    const W = host.clientWidth, H = host.clientHeight, maxK = W < 420 ? 1 : W < 620 ? 2 : 3;
    const boxes = [];
    LB.slice().sort((a, b) => a.k - b.k).forEach(l => {
      const txt = l.alt && m in l.alt ? l.alt[m] : l.t;
      if (txt !== l.txt) { l.b.textContent = txt; l.txt = txt; l.w = 0; }
      pv.copy(l.p).applyMatrix4(g.matrixWorld).project(S.camera);
      const show = txt && l.k <= maxK && pv.z < 1 && Math.abs(pv.x) < 1.05 && Math.abs(pv.y) < 1.05;
      l.e.hidden = !show; if (!show) return;
      const x = (pv.x + 1) / 2 * W, y = (1 - pv.y) / 2 * H;
      const w = l.w || (l.w = l.e.offsetWidth);
      // текст — в сторону ближнего края, но только если помещается; иначе в другую сторону
      let left = x < W / 2;
      if (left && x - w < 2) left = false; else if (!left && x + w > W - 2) left = x - w >= 2 || x > W - x;
      // подписи не должны наезжать друг на друга: менее важная скрывается
      const hgt = l.h || (l.h = l.e.offsetHeight || 14), bx = left ? [x - w, x] : [x, x + w], by = [y - hgt * 0.6, y + hgt * 0.6];
      if (boxes.some(q => bx[0] < q[1] + 4 && bx[1] > q[0] - 4 && by[0] < q[3] + 2 && by[1] > q[2] - 2)) { l.e.hidden = true; return; }
      boxes.push([bx[0], bx[1], by[0], by[1]]);
      l.e.classList.toggle('l', left);
      l.e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
  }

  /* ---------- анимация цикла ---------- */
  let mode = 'norm', time = 3.4, showLab = true;
  const tmp = V(), tmp2 = V();
  function draw(t) {
    const m = mode, isN = m !== 'atropine', nerve = m !== 'ditilin';
    // постсинаптическая клетка: поперечнополосатое волокно или гладкомышечная клетка
    fibMat.map = isN ? fibTex : null; fibMat.color.copy(isN ? new Color('#ffffff') : SYN.smooth); fibMat.needsUpdate = fibMat.userData.isN !== isN; fibMat.userData.isN = isN;
    myo.visible = isN; tt.visible = isN;
    nRec.forEach(r => { r.r.visible = isN; r.na.forEach(n => (n.visible = false)); });
    mRec.forEach(r => { r.r.visible = !isN; r.atr.visible = m === 'atropine'; });
    NCH.forEach(c => { c.c.visible = isN; c.na.visible = false; });
    // нервный импульс: Ca²⁺ входит в окончание
    bout.material.emissiveIntensity = 0.05 + (nerve && t > 0.05 && t < 1.3 ? 0.45 * Math.sin(seg(t, 0.05, 1.3) * Math.PI) : 0);
    caIons.forEach(c => {
      const k = ease(seg(t, 0.1 + c.d, 0.95 + c.d));
      c.m.visible = nerve && t < 2.1;
      c.m.position.lerpVectors(c.from, c.to, k);
      c.m.scale.setScalar(0.17 * (1 - seg(t, 1.7, 2.1)) + 1e-3);
    });
    // экзоцитоз
    work.forEach(w => {
      const v = ease(seg(t, 0.8 + w.d, 1.6 + w.d)), fuse = seg(t, 1.6 + w.d, 2.0 + w.d), back = seg(t, 6.5, 7.4);
      w.v.visible = nerve && (t < 2.0 + w.d || t > 6.5);
      if (t < 6.5) w.v.position.lerpVectors(w.top, w.dock, v).add(V(0, -fuse * 0.55, 0)); else w.v.position.copy(w.top);
      w.v.scale.set(1 + fuse * 0.6, 1 - fuse * 0.8, 1 + fuse * 0.6);
      if (t > 6.5) w.v.scale.setScalar(Math.max(0.01, back));
      w.dots.forEach(d => (d.visible = t < 1.7 + w.d || t > 6.5));
    });
    glowL.intensity = nerve ? 18 * seg(t, 1.6, 2.0) * (1 - seg(t, 3.2, 4.6)) : 0;
    glowL.position.copy(V(0.2, 0.4, 0.3)).applyMatrix4(g.matrixWorld);
    // облако медиатора
    cloud.visible = nerve && t > 1.65 && t < 6.2;
    if (cloud.visible) cl.forEach((c, i) => {
      const k = ease(seg(t, 1.65 + c.d, 3.4 + c.d)), fade = 1 - seg(t, 4.6 + c.d, 5.8 + c.d);
      dummy.position.lerpVectors(c.src, c.to, k);
      dummy.position.x += Math.sin(t * 1.7 + c.w) * 0.25 * k; dummy.position.z += Math.cos(t * 1.3 + c.w) * 0.25 * k; dummy.position.y += Math.sin(t * 2.1 + c.w) * 0.12;
      dummy.scale.setScalar(c.s * fade + 1e-4); dummy.updateMatrix(); cloud.setMatrixAt(i, dummy.matrix);
    });
    cloud.instanceMatrix.needsUpdate = true;
    // молекулы ацетилхолина на рецепторах
    const sites = isN ? nRec.flatMap(r => r.sites) : mRec.flatMap(r => r.sites);
    ACH.forEach(a => {
      const { i } = a, bound = m === 'norm' && i < sites.length;
      const site = sites[i % sites.length], src = DOCK[i % 2];
      const k = ease(seg(t, 1.7 + i * 0.05, 2.9 + i * 0.05));
      if (bound) tmp.copy(site);
      else tmp.copy(site).add(tmp2.set(Math.cos(i * 2.1) * 0.8, 0.6 + (i % 3) * 0.2, Math.sin(i * 2.1) * 0.8));   // место занято — рядом
      a.m.position.lerpVectors(src, tmp, k);
      const jig = (1 - k) * 0.6 + (bound && t > 2.9 && t < 4.6 ? 0 : 0.18);
      a.m.position.x += Math.sin(t * 2.3 + a.wob) * jig; a.m.position.z += Math.cos(t * 1.9 + a.wob * 1.3) * jig; a.m.position.y += Math.sin(t * 3.1 + a.wob) * jig * 0.3;
      const go = ease(seg(t, 4.6 + (bound ? 0.3 : 0) + i * 0.02, 5.4 + (bound ? 0.3 : 0) + i * 0.02));
      if (go > 0) a.m.position.lerp(a.ae, go);
      const cut = seg(t, 5.3 + (bound ? 0.3 : 0), 5.9 + (bound ? 0.3 : 0));
      a.m.visible = nerve && t > 1.7 && cut < 1;
      a.m.children[0].position.x = -0.12 - cut * 0.45; a.m.children[1].position.x = 0.14 + cut * 0.45;   // гидролиз: ацетат + холин
      a.m.rotation.y = t * 0.8 + i;
    });
    // открытие каналов рецепторов, вход Na⁺, деполяризация
    const open = m === 'norm' ? clamp(seg(t, 2.8, 3.1) - seg(t, 5.2, 5.6)) : m === 'ditilin' ? seg(t, 1.5, 1.9) : 0;
    poreMat.opacity = open * 0.4;
    nRec.forEach((r, ri) => {
      setOpen(r, ease(open));
      if (open > 0.6) r.na.forEach((n, j) => {
        const ph = (t * 0.85 + j / 3 + ri * 0.17) % 1;
        n.visible = true; n.position.lerpVectors(r.top, r.bot, ph); n.scale.setScalar(0.15 * clamp(Math.min(ph, 1 - ph) * 6));
      });
    });
    const spread = m === 'norm' ? clamp(seg(t, 3.2, 3.6) - seg(t, 5.0, 5.4)) : 0;   // ПД: открываются Na⁺-каналы в складках
    NCH.forEach((c, j) => { if (spread > 0.5) { const ph = (t * 0.9 + j * 0.3) % 1; c.na.visible = true; c.na.position.set(c.p.x, c.p.y + 1.2 - ph * 2.4, c.p.z); c.na.scale.setScalar(0.14 * clamp(Math.min(ph, 1 - ph) * 6)); } });
    fibMat.emissive.copy(m === 'ditilin' ? SYN.ttub : SYN.muscle);
    fibMat.emissiveIntensity = m === 'norm' ? open * 0.25 + spread * 0.1 : m === 'ditilin' ? open * (0.14 + 0.06 * Math.sin(t * 3)) : 0;
    // дитилин
    DIT.forEach(d => { d.d.visible = m === 'ditilin'; d.d.position.lerpVectors(d.from, d.mid, ease(seg(t, 0.2 + d.i * 0.15, 1.5 + d.i * 0.08))); });
    // ацетилхолинэстераза: работает (норма, атропин) или бессильна (дитилин)
    const busy = t > 4.6 && t < 6.2;
    aeMat.emissive.copy(m === 'ditilin' ? SYN.drug : SYN.ache);
    aeMat.emissiveIntensity = busy ? 0.3 + 0.25 * Math.sin(t * 9) : 0.1;
    labels(m, showLab);
  }
  S.tick(() => draw(time));
  S.fit(8.2, 8.6, true);
  g.updateMatrixWorld(true); draw(time);
  return {
    set(s) { if (s && typeof s === 'object') { if (s.mode) mode = s.mode; if (typeof s.t === 'number') time = s.t; if (typeof s.labels === 'boolean') showLab = s.labels; } S.kick(); },
    destroy() { layer.remove(); fibTex.dispose(); S.destroy(); }
  };
}

const SCENES = { levels, helix, sheet, zipper, zinc, ribonuclease, synapse };

function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

function mount(host, kind, ui) {
  if (!webgl() || !SCENES[kind]) return null;
  let api = SCENES[kind](host, ui, palette(host)), lastState = null;
  const rebuild = () => { api.destroy(); api = SCENES[kind](host, ui, palette(host)); if (lastState !== null) api.set(lastState); };
  // смена темы (кнопка или системная) — пересобрать сцену с новыми цветами
  const mo = new MutationObserver(rebuild);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const mq = matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', rebuild);
  return {
    set(s) { lastState = s; api.set(s); },
    destroy() { mo.disconnect(); mq.removeEventListener('change', rebuild); api.destroy(); }
  };
}

window.MOL3D = { mount, webgl };
