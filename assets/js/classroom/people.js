// The figures. Every part is built once for each colour or style, then shared by everyone who wears it.
import * as T from './vendor/three.js';
import './face.js';
import { clamp, lerp } from './util.js';

export const TONES = ['#ffdcc6', '#f4c19c', '#dfa278', '#bd7d50', '#8d5936', '#5f3b28'];
export const HAIRC = ['#211c20', '#412b23', '#7a4a2c', '#e0ae58', '#b24c28', '#b5b2b8'];
export const SCARVES = ['#2b3566', '#eadcc8', '#b8475f', '#2c9384', '#8763d6', '#2c2833'];
export const CLOTH = ['#f8f5f0', '#2b2933', '#a5a6b3', '#2c3a72', '#3f7dea', '#2ea67d', '#f8c53a', '#f4873a', '#e5484f', '#8f66dc'];
export const HAIR = ['Short', 'Long', 'Bun', 'Curly', 'Scarf', 'Cap', 'Ponytail', 'Quiff', 'None'];
export const ANSWERS = ['#f0386b', '#2d6bff', '#ffb81c', '#12a37a'];
const PANTS = ['#4b5160', '#34323e', '#6d7280', '#3d4a6b'], INK = '#2a2230', WHITE = '#fbfaf7';
export const HEAD = 1.37, R = .46; // height of the middle of the head, and its radius before it is shaped

/* ---------- materials: smooth shiny plastic, with the face printed on ---------- */
export const soft = (o = {}) => {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, ...o });
  m.onBeforeCompile = (s) => { // a little light around the edges, as on a rubber toy
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6) * .34;\n#include <opaque_fragment>');
  };
  return m;
};
const SOFT = soft(), GLOSS = new T.MeshStandardMaterial({ vertexColors: true, roughness: .12 });

/* ---------- shapes ---------- */
const col = new T.Color(), cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
export const tint = (g, c) => { g.deleteAttribute('uv'); col.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
const at = (g, x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s)));
const ball = (c, x, y, z, s, seg = 20) => tint(at(new T.SphereGeometry(1, seg, Math.round(seg * .7)), x, y, z, s), c);
export const merge = (list) => T.mergeGeometries(list.map((g) => g.index ? g.toNonIndexed() : g));
// Shapes a round head, and everything worn on it, into one of a few kinds of head.
const fit = (g, kind) => { const [w, h, jaw] = FACE.heads[kind], p = g.attributes.position, q = g.attributes.normal, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { const y = p.getY(i), j = smooth(.05, .42, -y), sx = w * (1 + jaw * j), sz = .85 * (1 + jaw * .4 * j); p.setXYZ(i, p.getX(i) * sx, y * h, p.getZ(i) * sz); v.set(q.getX(i) / sx, q.getY(i) / h, q.getZ(i) / sz).normalize(); q.setXYZ(i, v.x, v.y, v.z); } return g; };
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const bell = (x, w) => Math.exp(-x * x / (w * w));

// A ball whose radius follows a rule. Where the rule dips under the skin, nothing shows, so hair ends in a soft thick edge.
function shell(rule, w = 56, h = 38, hide = .445) {
  const g = new T.SphereGeometry(1, w, h), p = g.attributes.position, rad = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = rad[i] = rule(Math.atan2(x, z), y, x, z); p.setXYZ(i, x * r, y * r, z * r); }
  g.computeVertexNormals(); const n = g.attributes.normal; // close the seam
  for (let j = 0; j <= h; j++) { const a = j * (w + 1), b = a + w, v = new T.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  const keep = [], ix = g.index.array; for (let i = 0; i < ix.length; i += 3) if (Math.max(rad[ix[i]], rad[ix[i + 1]], rad[ix[i + 2]]) > hide) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  g.setIndex(keep); return g;
}
// How far down the hair comes at each angle: the forehead, the temples, over the ears, the neck.
const line = (a, front, ear, neck) => { const s = Math.abs(a); return s < 1.05 ? lerp(front, ear, smooth(.62, 1.05, s)) : lerp(ear, neck, smooth(1.35, 2.1, s)); };
const strands = (a, y, k = .004, n = 9) => k * Math.sin(a * n + y * 4) * (1 - Math.abs(y) ** 6);
const crop = (o) => shell((a, y) => {
  const edge = line(a, o.front(a), o.ear ?? .06, o.neck ?? -.5), e = smooth(-.05, .13, y - edge);
  return lerp(.425, R + o.thick(a, y) + strands(a, y, o.k), e);
});
const toward = (a, y, a0, y0, w) => { const q = Math.sqrt(1 - y * y) * Math.sqrt(1 - y0 * y0), d = Math.cos(a - a0) * q + y * y0; return bell(Math.acos(clamp(d, -1, 1)), w); };
const locks = (a, n, at = 0) => Math.abs(((a * n + at) % 1 + 1) % 1 - .5) * 2, tight = () => .6; // the fringe falls in a few wide pointed locks
const tie = (c, x, y, z, r, rx) => tint(at(new T.TorusGeometry(r, .03, 8, 20), x, y, z, 1, rx), c);

const curls = Array.from({ length: 90 }, (_, i) => { const y = 1 - 2 * (i + .5) / 90, a = i * 2.39996, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q]; });
const curl = (x, y, z) => { let m = -1; for (const c of curls) m = Math.max(m, c[0] * x + c[1] * y + c[2] * z); return Math.sqrt(Math.max(0, 1 - (Math.acos(Math.min(1, m)) / .25) ** 2)); };

function hairOf(style, c, s) {
  const dark = '#3a2a26', L = [];
  if (style === 'Short') L.push(tint(crop({ front: (a) => .46 + .13 * smooth(0, 1, locks(a, .8, .12)) + .07 * a, ear: .0, neck: -.62, thick: (a, y) => .055 + .035 * Math.max(0, y) + .03 * smooth(.1, .5, Math.cos(a)) }), c));
  if (style === 'Quiff') L.push(tint(crop({ front: (a) => .6 + .05 * a, ear: .1, thick: (a, y) => .03 + .02 * Math.max(0, y) + .17 * toward(a, y, .25, .84, .42), k: .003 }), c));
  if (style === 'Bun' || style === 'Ponytail') L.push(tint(crop({ front: tight, ear: .02, neck: -.42, thick: (a, y) => .032 + .015 * Math.max(0, y) }), c));
  if (style === 'Bun') L.push(tint(at(shell((a, y) => .2 + .012 * Math.sin(a * 5 + y * 7), 30, 20, 0), 0, .56, -.12, [1, .86, 1]), c), tie(s, 0, .455, -.1, .1, Math.PI / 2 - .2));
  if (style === 'Ponytail') { const curve = new T.CatmullRomCurve3([[0, .3, -.42], [0, .33, -.6], [0, .12, -.72], [0, -.18, -.66], [0, -.4, -.7]].map((v) => new T.Vector3(...v))), g = new T.TubeGeometry(curve, 26, 1, 14), p = g.attributes.position, w = [.07, .13, .15, .12, .015]; for (let i = 0; i <= 26; i++) { const m = curve.getPointAt(i / 26), k = i / 26 * 4, j = Math.min(3, k | 0), r = lerp(w[j], w[j + 1], smooth(0, 1, k - j)); for (let q = 0; q <= 14; q++) { const n = i * 15 + q; p.setXYZ(n, m.x + (p.getX(n) - m.x) * r, m.y + (p.getY(n) - m.y) * r, m.z + (p.getZ(n) - m.z) * r); } } g.computeVertexNormals(); L.push(tint(g, c), tie(s, 0, .31, -.47, .075, .1)); }
  if (style === 'Long') L.push(tint(shell((a, y) => {
    const b = Math.abs(a), edge = b < 1.2 ? lerp(.47 + .12 * smooth(0, 1, locks(a, .62, .32)), -1.2, smooth(.74, .98, b)) : -1.2, e = smooth(-.05, .14, y - edge), down = smooth(.15, -.75, y) * smooth(.75, 1.4, b);
    return lerp(.425, R + .055 + .03 * Math.max(0, y) + down * (.17 + .04 * Math.cos(a)) + strands(a, y, .004, 9), e);
  }, 72, 46), c));
  if (style === 'Curly') L.push(tint(shell((a, y, x, z) => { const edge = line(a, .5, -.12, -.5), d = y - edge; return lerp(.425, R + .035 + .065 * smooth(0, .34, d) + .07 * smooth(-.3, .7, y) + .075 * curl(x, y, z) * smooth(-.02, .16, d), smooth(-.05, .07, d)); }, 88, 56), c));
  if (style === 'Scarf') {
    const g = shell((a, y) => { const x = Math.sin(a) * Math.sqrt(1 - y * y), f = Math.cos(a) > 0 ? Math.hypot(x / .74, (y + .04) / .8) : 9, e = smooth(.93, 1.1, f), low = smooth(-.45, -1, y); return lerp(.425, R + .075 + .02 * Math.max(0, y) + low * .08 + .006 * Math.sin(y * 16 + a * 3) * smooth(.2, 1, Math.abs(a)), e); });
    L.push(tint(g, s), tint(at(new T.LatheGeometry([[.27, .12], [.33, .05], [.37, -.05], [.375, -.12], [.33, -.15]].map((v) => new T.Vector2(...v)), 36), 0, -.42, .0, [1, 1, .92], .06), s));
  }
  if (style === 'Cap') {
    L.push(tint(crop({ front: () => .8, ear: .02, neck: -.45, thick: () => .035 }), dark), tint(shell((a, y) => lerp(.425, .535 + .012 * Math.max(0, y), smooth(.17, .24, y - .06 * Math.cos(a) - .06))), s), ball(s, 0, .56, 0, [.035, .025, .035], 10));
    const b = new T.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2); L.push(tint(at(b, 0, .215, .37, [.35, .05, .33], .02), s), tint(at(new T.CircleGeometry(1, 28), 0, .217, .37, [.35, .33, 1], Math.PI / 2 + .02), s));
  }
  return L.length ? merge(L) : new T.BufferGeometry();
}

const wrap = (x, y, lift = .004) => Math.sqrt(Math.max(0, R * R - x * x - y * y)) + lift; // puts a flat shape on the face
const NOSES = [[.034, .03, .034, -.055], [.026, .062, .036, -.045], [.052, .03, .032, -.06], [.022, .036, .056, -.05], [.017, .014, .016, -.07]]; // wide, tall, deep, height
const headOf = (c, nose) => { const [w, h, d, y] = NOSES[nose], g = new T.SphereGeometry(1, 16, 12); return merge([tint(new T.SphereGeometry(R, 40, 28), c), tint(at(g, 0, y, .452, [w, h, d]), '#' + new T.Color(c).lerp(new T.Color('#c8442c'), .13).getHexString()), ...[-1, 1].map((s) => ball(c, s * .452, -.03, -.02, [.05, .085, .06], 14))]); };

// Every part of every face is on one sheet, and people pick their parts from it.
const CELL = 256, ROWS = ['eyes', 'brows', 'mouths', 'joys'];
const PRINT = (() => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = CELL * 8; c.height = CELL * 4; g.lineCap = g.lineJoin = 'round';
  ROWS.forEach((row, y) => FACE[row].forEach((list, x) => { g.setTransform(CELL / 108, 0, 0, CELL / 108, (x + .5) * CELL, (y + .5) * CELL); for (const [d, color, w] of list) { const p = new Path2D(d), paint = color === 'c' ? '#fff' : color; if (w) { g.strokeStyle = paint; g.lineWidth = w; g.stroke(p); } else { g.fillStyle = paint; g.fill(p); } } }));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return new T.MeshStandardMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, envMapIntensity: .75 });
})();
function print(row, i, [x0, y0, size], side, color) { // one part, laid on the curve of the face
  const n = 8, k = size * 1.08, pos = [], uv = [], cols = [], ix = [], c = new T.Color(color);
  for (let v = 0; v <= n; v++) for (let u = 0; u <= n; u++) { const x = side * x0 + (u / n - .5) * k, y = y0 + (.5 - v / n) * k; pos.push(x, y, wrap(x, y, .006)); uv.push((i + (side < 0 ? 1 - u / n : u / n)) / 8, 1 - (ROWS.indexOf(row) + v / n) / 4); cols.push(c.r, c.g, c.b); if (u < n && v < n) { const a = v * (n + 1) + u; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
  const g = new T.BufferGeometry(); for (const [name, list, size] of [['position', pos, 3], ['uv', uv, 2], ['color', cols, 3]]) g.setAttribute(name, new T.Float32BufferAttribute(list, size)); g.setIndex(ix); g.computeVertexNormals(); return g.toNonIndexed();
}
const both = (row, i, spot, color) => [-1, 1].map((s) => print(row, i, spot, s, color));
export const browColor = (l) => l.hair === 4 || l.hair === 5 ? '#3a2a26' : l.hc === 3 ? '#b07d33' : HAIRC[l.hc];
function glassesOf(kind) {
  const c = kind === 1 ? '#2a2230' : '#6d3a22', L = [];
  for (const s of [-1, 1]) {
    const ring = kind === 1 ? new T.TorusGeometry(.108, .0145, 10, 36) : (() => { const g = new T.TorusGeometry(.12, .0165, 10, 48), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), k = 1 / (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** .2; p.setXY(i, x * k * .95, y * k * .78); } g.computeVertexNormals(); return g; })();
    L.push(tint(at(ring, s * .158, .012, .447, 1, 0, s * .2), c), tint(at(new T.CapsuleGeometry(.011, .4, 4, 8), s * .372, .02, .2, 1, Math.PI / 2, 0, s * .42), c));
  }
  L.push(tint(at(new T.TorusGeometry(.055, .012, 8, 16, Math.PI), 0, .02, .476), c)); return merge(L);
}

const BODY = [[.02, .345], [.2, .346], [.258, .36], [.266, .405], [.25, .52], [.224, .66], [.202, .79], [.178, .89], [.135, .955], [.08, .985], [.02, .99]];
const lathe = (grow = 0, from = 0, len = Math.PI * 2) => at(new T.LatheGeometry(new T.CatmullRomCurve3(BODY.map(([x, y]) => new T.Vector3(x + grow, y, 0))).getPoints(34).map((v) => new T.Vector2(Math.max(.001, v.x), v.y)), 44, from, len), 0, 0, 0, [1, 1, .8]);
const shade = (c, k) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
const chest = (g, c, color, lo, hi) => { g = g.toNonIndexed(); tint(g, c); const p = g.attributes.position, k = g.attributes.color, w = new T.Color(color); for (let i = 0; i < p.count; i += 3) { const y = (Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2)) + Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2))) / 2; if (y > lo && y < hi) for (let j = 0; j < 3; j++) w.toArray(k.array, (i + j) * 3); } return g; };
function bodyOf(wear, c) { // plain clothes in one colour: a T-shirt, a hoodie, a sweater with a stripe, an open jacket
  const deep = shade(c, .8), under = c === CLOTH[0] ? CLOTH[4] : WHITE, collar = (color, r, t, y) => tint(at(new T.TorusGeometry(r, t, 10, 30), 0, y, .008, [1, .84, 1], Math.PI / 2 + .1), color);
  if (wear === 1) return merge([tint(lathe(.008), c), collar(c, .15, .05, .93), collar(deep, .115, .022, .962)]);
  if (wear === 2) return merge([chest(lathe(), c, under === WHITE ? WHITE : CLOTH[3], .56, .68), collar(c, .12, .022, .95)]);
  if (wear === 3) return merge([tint(lathe(-.004), under), tint(lathe(.018, .34, Math.PI * 2 - .68), c), tint(at(new T.TorusGeometry(.135, .028, 10, 30, Math.PI * 1.35), 0, .945, 0, [1, .84, 1], Math.PI / 2 + .1, 0, Math.PI * .825), c)]);
  return merge([tint(lathe(), c), collar(deep, .12, .015, .952)]);
}
function armOf(wear, c, skin) { // thin arms with round hands
  const hand = ball(skin, 0, -.475, .004, .078, 18), top = ball(c, 0, -.004, 0, .062, 18);
  if (wear === 0) return merge([hand, tint(at(new T.CapsuleGeometry(.037, .32, 5, 14), 0, -.25, 0), skin), tint(at(new T.CylinderGeometry(.062, .068, .17, 20, 1), 0, -.085, 0), c), top]);
  return merge([hand, tint(at(new T.CylinderGeometry(.06, .05, .42, 18, 1), 0, -.21, 0), c), top]);
}
const legOf = (c) => merge([tint(at(new T.CylinderGeometry(.07, .054, .36, 16, 1), 0, -.17, 0), c), ball('#3d3a45', 0, -.365, .035, [.072, .046, .118], 18)]);

/* ---------- a person ---------- */
export const pantsOf = (l) => PANTS[(l.coat * 3 + l.wear) % 4];
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const CARD = new T.RoundedBoxGeometry(.54, .52, .045, 4, .02);

// Something on the desk in front of them. Each student always brings the same things.
const things = (n) => once('things' + n, () => { const c = [CLOTH[8], CLOTH[4], CLOTH[6], CLOTH[5]][n % 4], L = []; if (n % 3 !== 2) L.push(tint(at(new T.RoundedBoxGeometry(.3, .035, .22, 2, .012), .02, .62, .6, 1, 0, .12 - n * .05), c), tint(at(new T.RoundedBoxGeometry(.28, .02, .2, 2, .006), .024, .642, .6, 1, 0, .12 - n * .05), '#fffdf8')); if (n % 3 !== 0) L.push(tint(at(new T.CylinderGeometry(.068, .052, .16, 22), .5, .68, .5), n % 2 ? '#fffdf8' : c), tint(at(new T.CylinderGeometry(.074, .074, .025, 22), .5, .765, .5), INK)); if (n % 3 === 0) L.push(tint(at(new T.CylinderGeometry(.014, .014, .24, 8), .24, .625, .62, 1, Math.PI / 2, 0, .5), '#ffb81c')); return merge(L); });

export function person(look, id = 0) {
  const root = new T.Group(), body = new T.Group(), head = new T.Group(), empty = new T.BufferGeometry(); root.add(body); head.position.set(0, HEAD, .015);
  const limb = (x, y) => { const p = new T.Group(); p.position.set(x, y, 0); p.add(mesh(empty, SOFT)); body.add(p); return p; };
  const p = { root, body, head, look, skull: mesh(empty, SOFT), torso: mesh(empty, SOFT), eyes: mesh(empty, PRINT), mouth: mesh(empty, PRINT), hair: mesh(empty, SOFT), specs: mesh(empty, GLOSS), legL: limb(-.1, .41), legR: limb(.1, .41), armL: limb(-.192, .885), armR: limb(.192, .885), card: mesh(CARD, SOFT) };
  p.eyes.castShadow = p.mouth.castShadow = false; p.card.visible = false; head.add(p.skull, p.eyes, p.mouth, p.hair, p.specs); body.add(p.torso, head, p.card);
  p.wear = (l) => {
    Object.assign(look, l); const c = CLOTH[look.coat], skin = TONES[look.tone], h = HAIR[look.hair], hc = HAIRC[look.hc], sc = SCARVES[look.hc], k = look.head;
    p.skull.geometry = once(`head${skin}${k}${look.nose}`, () => fit(headOf(skin, look.nose), k)); p.hair.geometry = once(`${h}${look.hc}${k}`, () => { const g = hairOf(h, hc, sc); return g.attributes.position ? fit(g, k) : g; }); p.specs.visible = !!look.glasses; if (look.glasses) p.specs.geometry = once(`specs${look.glasses}${k}`, () => fit(glassesOf(look.glasses), k));
    p.eyes.geometry = once(`eyes${look.eyes}${k}`, () => fit(merge(both('eyes', look.eyes, FACE.spots.eyes, '#fff')), k));
    p.torso.geometry = once(`body${look.wear}${c}`, () => bodyOf(look.wear, c)); p.armL.children[0].geometry = p.armR.children[0].geometry = once(`arm${look.wear}${c}${skin}`, () => armOf(look.wear, c, skin)); const legs = pantsOf(look); p.legL.children[0].geometry = p.legR.children[0].geometry = once('leg' + legs, () => legOf(legs));
  };
  p.mood = (joy, blink = 0) => { const brow = browColor(look), k = look.head; p.mouth.geometry = once(`mouth${joy ? 1 : 0}${look.mouth}${look.brow}${brow}${k}`, () => fit(merge([...both('brows', look.brow, FACE.spots.brow, brow), print(joy ? 'joys' : 'mouths', look.mouth, FACE.spots.mouth, 1, '#fff')]), k)); p.eyes.scale.y = 1 - blink * .9; };
  p.things = mesh(things(id % 12), SOFT); p.things.visible = false; root.add(p.things);
  // Sits down: hands on the desk, legs out of sight.
  p.sit = (on) => { p.things.visible = on; p.legL.visible = p.legR.visible = !on; };
  p.wear(look); p.mood(false); p.armL.rotation.z = -.2; p.armR.rotation.z = .2; return p;
}
