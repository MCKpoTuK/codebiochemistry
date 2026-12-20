/* 3D-модели белковых структур для страниц тем. Собирается esbuild'ом в demo/vendor/mol3d.js
 *   cd tools && npm run build:3d
 * Модели строятся в браузере по геометрии (1 единица ≈ 2 Å): α-спираль — 3,6 остатка на виток,
 * подъём 1,5 Å на остаток; β-слой — расстояние между участками 4,8 Å; связи — по реальным парам.
 * MOL3D.mount(el, kind, ui) → { set(state), destroy() }.  kind: levels | helix | sheet | zipper | zinc | ribonuclease
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, SphereGeometry, CylinderGeometry, MeshStandardMaterial,
  HemisphereLight, DirectionalLight, Vector3, CatmullRomCurve3, TubeGeometry, Color, Quaternion, Shape, ExtrudeGeometry,
  BufferGeometry, BufferAttribute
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

const SCENES = { levels, helix, sheet, zipper, zinc, ribonuclease };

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
