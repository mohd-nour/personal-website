// The lecture hall. It has one seat for each name on the list, and as many rows as those seats need.
import * as T from './vendor/three.js';
import { clamp, lerp, rng, Spring } from './util.js';
import { tint, merge, soft } from './people.js';

// Each class picks a colour, and the hall is painted in it.
export const HUES = [
  { name: 'Sky', wall: '#bfe4fb', seat: '#2f9be6', step: '#8ccdf5' },
  { name: 'Sun', wall: '#ffe9a8', seat: '#f7a91e', step: '#ffd56b' },
  { name: 'Coral', wall: '#ffd2c6', seat: '#f2674f', step: '#ffa794' },
  { name: 'Mint', wall: '#c2eed9', seat: '#2bb583', step: '#8bdcb9' },
  { name: 'Violet', wall: '#ddd5fd', seat: '#8a70ea', step: '#b9a9f7' },
  { name: 'Rose', wall: '#ffd6e6', seat: '#ee6aa0', step: '#ffabca' },
];
const OAK = '#faf3e6', OAK2 = '#ecdfc8', INK = '#59606b', CREAM = '#ffffff';
export const RISE = .98, DEEP = 1.85, GAP = 1.17, AISLE = 1.5; const DESK = .6; // rows: how much higher, how much further back; seats: how far apart
const V = (x, y, z) => new T.Vector3(x, y, z), FLAT = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), CLAY = soft({ roughness: .5 }), SIDE = new T.MeshBasicMaterial({ vertexColors: true }), GLOW = new T.MeshBasicMaterial({ color: '#fffaf0', toneMapped: false });
const mesh = (g, m, x = 0, y = 0, z = 0, shadow = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; return o; };
const box = (c, w, h, d, r, x, y, z) => { const g = tint(new T.RoundedBoxGeometry(w, h, d, 3, r), c); g.translate(x, y, z); return g; };

/* ---------- light ---------- */
export function daylight(ren) { // what shiny things reflect: soft ceiling panels in a pale room
  const s = new T.Scene(), g = new T.PMREMGenerator(ren); s.background = new T.Color('#8f8c99');
  const lamp = (w, h, x, y, z, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k * .98), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(7, 7, -7, 6, 6, 5.5); lamp(6, 8, 9, 3, 4, 2.6); lamp(14, 14, 0, 11, 0, 2.2); lamp(30, 30, 0, -9, 0, .75); lamp(7, 4, 2, 5, -10, 2);
  const t = g.fromScene(s, .035).texture; g.dispose(); return t;
}
export function lights(scene, env, size = 2048) {
  scene.environment = env; scene.environmentIntensity = .9;
  const key = new T.DirectionalLight('#fff4e6', 2), fill = new T.DirectionalLight('#dfe6ff', .4); fill.position.set(9, 6, 8); scene.add(key, key.target, fill); key.castShadow = true; key.shadow.mapSize.set(size, size); key.shadow.radius = 4; key.shadow.bias = -.0005; key.shadow.normalBias = .04;
  return (x, rows) => { // the light grows with the hall
    const top = rows * RISE, back = rows * DEEP, r = Math.max(x + 3, back * .62 + 3); key.target.position.set(0, top * .5, -back * .5); key.position.copy(key.target.position).add(V(-9, 17, 17)); Object.assign(key.shadow.camera, { left: -r, right: r, top: r * .9, bottom: -r * .9, near: 1, far: 60 }); key.shadow.camera.updateProjectionMatrix();
  };
}

/* ---------- the plan: seats and rows ---------- */
// Chooses rows so that everyone is as large as possible in a space "wide" times as wide as it is tall.
export function plan(n, wide = 1.5) {
  n = Math.max(1, n); let best = null;
  for (let rows = 1; rows <= 14; rows++) { const cols = Math.ceil(n / rows); if (cols > 1 && n < rows * 2) break; const w = Math.max(cols, 3) * GAP + AISLE * 2 + .3, h = crowd(rows).tall + 1.6, k = Math.min(wide / w, 1 / h) * (rows === 1 && n > 5 ? .7 : 1); if (!best || k > best.k) best = { k, rows, cols }; }
  const { rows, cols } = best, X = Math.max(cols, 3) * GAP / 2 + .12, bend = .15 / X, seats = [], few = Math.floor(n / rows), extra = n - few * rows;
  for (let r = 0; r < rows; r++) { // the rows at the back are the longer ones
    const m = few + (r >= rows - extra ? 1 : 0), row = Array.from({ length: m }, (_, i) => { const x = (i - (m - 1) / 2) * GAP; return { r, x, y: r * RISE, z: bend * x * x - r * DEEP, face: -2 * bend * x }; }); seats.push(...row.sort((a, b) => Math.abs(a.x) - Math.abs(b.x))); }
  return { n, rows, cols, X, bend, seats, key: [n, rows, cols].join() };
}
const TILT = .2; export const slopeOf = TILT;
export function crowd(rows) { const y = (rows - 1) * RISE + 1.85, z = (rows - 1) * DEEP; return { y, z, tall: y * Math.cos(TILT) + z * Math.sin(TILT) }; }

/* ---------- carpentry ---------- */
const col = new T.Color();
// Runs an outline from one side of the hall to the other, following the curve of the row. outline: [z, y, colour of the face that starts here]
function run(outline, x0, x1, bend, segs = 28) {
  const pos = [], cols = [], put = (c, ...vs) => { col.set(c); for (const v of vs) { pos.push(...v); cols.push(col.r, col.g, col.b); } }, at = (x, [z, y]) => [x, y, z + bend * x * x], n = outline.length;
  for (let s = 0; s < segs; s++) { const a = lerp(x0, x1, s / segs), b = lerp(x0, x1, (s + 1) / segs); for (let i = 0; i < n; i++) { const p = outline[i], q = outline[(i + 1) % n]; if (!p[2]) continue; put(p[2], at(a, p), at(b, p), at(b, q), at(a, p), at(b, q), at(a, q)); } }
  for (const [x, flip] of [[x0, 0], [x1, 1]]) for (let i = 1; i < n - 1; i++) { const t = [at(x, outline[0]), at(x, outline[i]), at(x, outline[i + 1])]; put(outline.cap ?? OAK2, ...(flip ? t.reverse() : t)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
}
const outline = (list, cap) => Object.assign(list, { cap });
const chair = (hue, x, z, face) => [box(hue.seat, .8, .74, .16, .075, 0, .74, -.42), box(hue.seat, .76, .13, .62, .06, 0, .31, -.1), box(INK, .1, .3, .1, .02, 0, .14, -.15)].map((g) => g.rotateY(face).translate(x, 0, z));

function row(p, r, hue) {
  const g = new T.Group(), X = p.X, w = X + .1, y0 = r ? -RISE : 0, parts = [], back = -1.02, front = .83, lip = '#ffffff';
  if (r) { // the step this row stands on, and its stairs at both ends
    parts.push(run(outline([[front, y0, OAK], [front, -.09, lip], [front + .05, -.07, lip], [front + .05, -.02, lip], [front + .02, 0, hue.step], [back, 0, hue.step], [back, y0, null]], OAK), -w, w, p.bend));
    for (const s of [-1, 1]) { const N = 4; for (let i = 0; i < N; i++) { const h = RISE * (i + 1) / N, d = DEEP / N, z = front + p.bend * w * w - d * i - d / 2; parts.push(box(i === N - 1 ? OAK : hue.step, AISLE + .04, h, d + .02, .02, s * (w + AISLE / 2), y0 + h / 2, z), box(lip, AISLE + .04, .05, .09, .02, s * (w + AISLE / 2), y0 + h - .02, z + d / 2)); } }
  } else for (const s of [-1, 1]) parts.push(box(hue.step, AISLE, .012, 3, .005, s * (w + AISLE / 2), .006, 1));
  // the long desk
  parts.push(run(outline([[.74, .02, OAK], [.74, DESK - .07, OAK2], [.68, DESK - .07, OAK], [.68, .02, OAK2]], OAK2), -X, X, p.bend), run(outline([[.8, DESK - .07, lip], [.82, DESK - .03, lip], [.8, DESK, OAK], [.16, DESK, lip], [.16, DESK - .07, OAK2]], lip), -X - .05, X + .05, p.bend));
  const slats = Math.round(X * 2 / .34); for (let i = 0; i <= slats; i++) { const x = lerp(-X + .06, X - .06, i / slats); parts.push(tint(new T.CylinderGeometry(.045, .045, DESK - .12, 8, 1).translate(x, DESK / 2 - .04, .745 + p.bend * x * x), OAK2)); }
  for (const s of p.seats) if (s.r === r) parts.push(...chair(hue, s.x, s.z + r * DEEP, s.face));
  g.add(mesh(merge(parts), FLAT)); g.position.set(0, r * RISE, -r * DEEP); return g;
}

const shaded = (g, c, x0, y0, z0, w, up, down) => { // lamplight on a wall
  const p = g.attributes.position, k = g.attributes.color, base = new T.Color(c), lit = base.clone().lerp(new T.Color('#fff'), up), dim = base.clone().multiplyScalar(down), o = new T.Color();
  for (let i = 0; i < p.count; i++) { const d = clamp(Math.hypot((p.getX(i) - x0) / w, (p.getY(i) - y0) / w, (p.getZ(i) - z0) / w)); o.copy(lit).lerp(base, clamp(d * 1.8)).lerp(dim, clamp(d * 1.8 - .8)); o.toArray(k.array, i * 3); } return g;
};
const wallOf = (w, h) => tint(new T.PlaneGeometry(w, h, 40, 20), '#fff');

// Builds the whole room. grow() sets how many rows can be seen, and move() slides the rest into place.
export function hall(p, hueIndex, first) {
  const g = new T.Group(), hue = HUES[hueIndex] ?? HUES[0], half = p.X + .1 + AISLE, long = p.rows * DEEP + 46, high = p.rows * RISE + 16, rows = Array.from({ length: p.rows }, (_, r) => row(p, r, hue)), end = new T.Group(), dark = '#' + new T.Color(hue.wall).lerp(new T.Color('#fff'), .12).multiplyScalar(.93).getHexString();
  g.add(...rows, end);
  const ground = tint(new T.PlaneGeometry(half * 2 + .4, 40, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 18), '#f4eee3'), planks = []; for (let i = -Math.ceil(half / .8); i <= half / .8; i++) planks.push(tint(new T.PlaneGeometry(.022, 40).rotateX(-Math.PI / 2).translate(i * .8, .004, 18), '#e4dccd')); g.add(mesh(merge([ground, ...planks]), FLAT, 0, 0, 0, false));
  for (const s of [-1, 1]) { // side walls, with panelling that follows the stairs
    const w = wallOf(long, high); w.rotateY(-s * Math.PI / 2).translate(s * half, high / 2, 22 - long / 2); g.add(mesh(shaded(w, dark, s * half, 5, -2, 20, .12, .94), SIDE, 0, 0, 0, false));
    const pan = new T.BufferGeometry(), t = (r) => [r * RISE, -r * DEEP + .8], pts = [], a = t(0), b = t(p.rows + 1), x = s * (half - .05), quad = (A, B, C, D) => s > 0 ? pts.push(...A, ...C, ...B, ...A, ...D, ...C) : pts.push(...A, ...B, ...C, ...A, ...C, ...D);
    quad([x, -.1, 22], [x, -.1, a[1]], [x, 1.15, a[1]], [x, 1.15, 22]); quad([x, a[0] - .1, a[1]], [x, b[0] - .1, b[1]], [x, b[0] + 1.15, b[1]], [x, a[0] + 1.15, a[1]]); pan.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); pan.computeVertexNormals(); g.add(mesh(tint(pan, '#f1e7d5'), SIDE, 0, 0, 0, false));
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), rail = tint(new T.CapsuleGeometry(.05, L, 4, 10).rotateX(-Math.atan2(a[1] - b[1], b[0])).translate(s * (half - .16), (a[0] + b[0]) / 2 + 1.25, (a[1] + b[1]) / 2), CREAM); g.add(mesh(rail, CLAY, 0, 0, 0, false));
  }
  { // the back wall, which moves away as rows are added: slats, doors, a clock
    const w = wallOf(half * 2 + .2, high + 6); w.translate(0, high / 2 - 2, 0); const parts = [], top = 2.5, door = half > 4.6; end.add(mesh(shaded(w, hue.wall, 0, 4.2, 0, Math.max(9, half * 1.5), .16, .9), FLAT, 0, 0, 0, false));
    const n = Math.round((half - (door ? AISLE + .25 : 0)) * 2 / .3), x1 = half - (door ? AISLE + .25 : 0); parts.push(box(OAK2, x1 * 2, top, .06, .01, 0, top / 2, .03)); for (let i = 0; i < n; i++) parts.push(box(i % 2 ? OAK : '#fffaf0', .2, top, .12, .03, lerp(-x1, x1, (i + .5) / n), top / 2, .1)); parts.push(box(CREAM, x1 * 2 + .1, .1, .2, .03, 0, top + .04, .1));
    if (door) for (const s of [-1, 1]) { const x = s * (half - AISLE / 2 - .1); parts.push(box(CREAM, 1.5, 2.72, .14, .05, x, 1.36, .05), box(hue.seat, 1.26, 2.56, .16, .04, x, 1.28, .09), box('#d9d3e2', .06, .5, .1, .03, x - s * .46, 1.2, .2)); const pane = tint(new T.CylinderGeometry(.27, .27, .06, 32).rotateX(Math.PI / 2).translate(x, 1.86, .17), '#fff2cf'); parts.push(pane, tint(new T.TorusGeometry(.28, .04, 10, 32).translate(x, 1.86, .19), CREAM)); }
    parts.push(box(hue.step, half * 2, .4, 1.1, .02, 0, -.2, .5)); end.add(mesh(merge(parts), FLAT));
    const clock = new T.Group(); clock.add(mesh(merge([tint(new T.CylinderGeometry(.62, .62, .12, 48).rotateX(Math.PI / 2), INK), tint(new T.CylinderGeometry(.54, .54, .14, 48).rotateX(Math.PI / 2), '#fffdf8'), ...Array.from({ length: 12 }, (_, i) => box(INK, .03, i % 3 ? .07 : .12, .02, .008, 0, .44, .08).rotateZ(-i * Math.PI / 6)), tint(new T.CylinderGeometry(.05, .05, .2, 20).rotateX(Math.PI / 2), INK)]), CLAY)); const hand = (l, w) => { const h = new T.Group(); h.add(mesh(box(INK, w, l, .02, .008, 0, l / 2 - .06, .1), CLAY, 0, 0, 0, false)); clock.add(h); return h; }, H = hand(.34, .055), M = hand(.47, .035); clock.position.set(0, 3.65, .06); end.add(clock); end.userData.clock = clock; end.userData.time = () => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; M.rotation.z = -m * Math.PI / 30; H.rotation.z = -(d.getHours() % 12 + m / 60) * Math.PI / 6; };
  }
  // lamps hang in front of the back wall, above the last row
  const lamps = [], globe = new T.SphereGeometry(.34, 28, 20), count = Math.max(2, Math.round(p.X / 2.3)) * 2, low = (i) => Math.min(i, count - 1 - i) % 2 * .75; // an even number, so none hangs over the clock
    for (let i = 0; i < count; i++) lamps.push(tint(new T.CylinderGeometry(.013, .013, 14, 6).translate(0, 7.3, 0), INK).translate((i - (count - 1) / 2) * p.X * 2 / count, 4.5 + low(i), 1.5), tint(new T.CylinderGeometry(.09, .13, .12, 20), OAK2).translate((i - (count - 1) / 2) * p.X * 2 / count, 4.86 + low(i), 1.5)); for (let i = 0; i < count; i++) end.add(mesh(globe, GLOW, (i - (count - 1) / 2) * p.X * 2 / count, 4.5 + low(i), 1.5, false)); end.add(mesh(merge(lamps), CLAY, 0, 0, 0, false));

  const seen = new Spring(first, 26, 9), lift = rows.map((_, r) => new Spring(r < first ? 1 : 0, 60, 12)); let want = first;
  const place = () => { const v = seen.v; rows.forEach((o, r) => { const k = lift[r].v; o.visible = k > .01; o.position.y = r * RISE - (1 - k) * (r * RISE + 1.6); }); end.position.set(0, (v - 1) * RISE, -(v - 1) * DEEP - 1.75); };
  place(); end.userData.time();
  return { group: g, plan: p, get rows() { return want; }, seen,
    grow(n) { want = clamp(n, 1, p.rows); seen.to = want; lift.forEach((s, r) => s.to = r < want ? 1 : 0); },
    settle() { seen.set(want); lift.forEach((s) => s.set(s.to)); place(); }, move(dt) { seen.step(dt); lift.forEach((s) => s.step(dt)); place(); }, tell: end.userData.time, clock: end.userData.clock,
    raised: (r) => lift[r].v,
    dispose() { g.traverse((o) => o.geometry && o.geometry !== globe && o.geometry.dispose()); globe.dispose(); } };
}
