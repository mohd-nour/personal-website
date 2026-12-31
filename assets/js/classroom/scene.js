/*
 * The 3D class behind the photo of QR Classroom.
 *
 * The hall, the people and their faces are the app's own files, unchanged. This one decides
 * who comes in when, and draws any moment of the story: the same clock always gives the
 * same picture. Building takes a while, so it is a list of short steps.
 */
import * as T from './vendor/three.js';
import { hall, plan, crowd, lights, daylight, HUES, RISE, DEEP, AISLE, slopeOf } from './hall.js';
import { person, ANSWERS } from './people.js';
import { clamp, lerp, blinkAt, rng } from './util.js';

const smooth = (from, to, v) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
// Rises quickly, goes a little too far and settles, like the app's springs.
const spring = (t) => (t <= 0 ? 0 : 1 - Math.exp(-9 * t) * Math.cos(11 * t));
const HOP = 0.42;
const CARDS = { A: ANSWERS[0], B: ANSWERS[1], C: ANSWERS[3], '?': '#7b8594' };

export function classroom(people, times) {
  const canvas = document.createElement('canvas');
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(24, 1, 1, 120);
  const spare = new T.Vector3();
  let renderer;
  let room;
  let sun;
  let cards;
  let confetti;
  const students = [];

  /* ---------- Building ---------- */

  function card(letter) {
    const page = document.createElement('canvas');
    page.width = 216;
    page.height = 208;
    const g = page.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 216, 208);
    g.fillStyle = CARDS[letter];
    g.beginPath();
    g.roundRect(13, 13, 190, 182, 22);
    g.fill();
    g.fillStyle = '#fff';
    g.font = "700 160px 'Host Grotesk', system-ui, sans-serif";
    g.textAlign = 'center';
    g.fillText(letter, 108, 160);
    const map = new T.CanvasTexture(page);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return new T.MeshStandardMaterial({ map, roughness: 0.5 });
  }

  function makeConfetti() {
    const random = rng(77);
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(0.13, 0.19), new T.MeshBasicMaterial({ side: T.DoubleSide }), 150);
    const colours = ['#ffffff', ...ANSWERS, '#8f66dc'].map((colour) => new T.Color(colour));
    const { X } = room.plan;
    const top = crowd(room.plan.rows);
    const pieces = Array.from({ length: mesh.count }, (_, i) => {
      mesh.setColorAt(i, colours[i % colours.length]);
      return {
        x: (random() - 0.5) * (X * 2 + 2),
        y: top.y + 1.4 + random() * 3.4,
        z: 1.6 - random() * (top.z + 1),
        falls: 1.5 + random() * 0.9,
        drifts: (random() - 0.5) * 0.9,
        turns: random() * 6,
      };
    });
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, pieces };
  }

  function* build() {
    renderer = new T.WebGLRenderer({ canvas, antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.toneMapping = T.NeutralToneMapping;
    yield;
    scene.background = new T.Color(HUES[0].wall);
    sun = lights(scene, daylight(renderer), 1024);
    yield;
    room = hall(plan(people.length, 1.27), 0, 3);
    room.grow(room.plan.rows);
    room.settle();
    sun(room.plan.X, room.plan.rows);
    room.clock.visible = false; // the photo would cut it in half
    scene.add(room.group);
    yield;
    cards = Object.fromEntries(Object.keys(CARDS).map((letter) => [letter, card(letter)]));
    confetti = makeConfetti();
    // From the back row to the front, and from left to right.
    const seats = [...room.plan.seats].sort((a, b) => b.r - a.r || a.x - b.x);
    for (const [i, about] of people.entries()) {
      if (about.away) continue;
      const student = Object.assign(person({ ...about.look }, i), { about, seat: seats[i], seed: i * 1.7, tall: 0.95 + ((i * 37) % 13) / 110 });
      student.mood(true);
      student.mood(false);
      scene.add(student.root);
      students.push(student);
      yield;
    }
  }

  /* ---------- Where people are, and what they do ---------- */

  // The way to a seat, as in the app: across the floor, up the stairs, then along the row.
  const START = 6.5;
  const climbOf = (seat) => seat.r * Math.hypot(DEEP, RISE);
  const aisle = () => room.plan.X + 0.1 + AISLE / 2;
  const lengthOf = (seat) => START + climbOf(seat) + Math.abs(aisle() - Math.abs(seat.x));
  function along(seat, d) {
    const { bend } = room.plan;
    const side = seat.x > 0.01 ? 1 : -1;
    const x = side * aisle();
    const z = bend * x * x + 0.5;
    const climb = climbOf(seat);
    if (d < START) return { x, y: 0, z: z + START - d, turn: Math.PI };
    if (d < START + climb) {
      const row = ((d - START) / climb) * seat.r;
      return { x, y: row * RISE, z: z - row * DEEP - clamp(row * 2) * 0.6, turn: Math.PI };
    }
    const across = side * (aisle() - (d - START - climb));
    return { x: across, y: seat.r * RISE, z: bend * across * across - seat.r * DEEP - 0.78, turn: (side * -Math.PI) / 2 + (side > 0 ? 2 * Math.PI : 0) };
  }

  function place(student, clock) {
    const { root, seat, about } = student;
    const { seated = -9 } = about;
    const speed = 6.6 + seat.r * 0.55;
    const since = clock - seated;
    const d = lengthOf(seat) + (since + HOP) * speed;
    student.since = since;
    student.walking = since < -HOP;
    student.jump = 0;
    root.visible = d > 0;
    student.sit(since >= 0);
    if (since >= 0) {
      root.position.set(seat.x, seat.y, seat.z);
      root.rotation.y = seat.face;
    } else if (student.walking) {
      const at = along(seat, d);
      root.position.set(at.x, at.y, at.z);
      root.rotation.y = (along(seat, d - 0.3).turn + at.turn + along(seat, d + 0.3).turn) / 3;
      student.step = Math.sin(d * 3.4);
    } else {
      const share = 1 + since / HOP;
      const at = along(seat, lengthOf(seat));
      root.position.set(lerp(at.x, seat.x, share), seat.y + Math.sin(share * Math.PI) * 1.05, lerp(at.z, seat.z, share));
      root.rotation.y = lerp(at.turn > Math.PI ? at.turn - 2 * Math.PI : at.turn, seat.face, smooth(0, 1, share));
    }
  }

  function pose(student, clock, time) {
    const { about, seed, body, head, armL, armR, legL, legR, since, walking } = student;
    const { TURN, CHEER, FLASH } = times;
    const step = walking ? student.step : 0;
    const right = about.answer === 'C';
    // The winners throw their arms up and hop; for the photo everyone smiles and some wave.
    const party = right ? smooth(CHEER, CHEER + 0.18, clock) * (1 - smooth(FLASH - 0.75, FLASH - 0.45, clock)) : 0;
    const beat = (clock - CHEER - (seed % 1) * 0.3) / 0.55;
    const hop = right && beat > 0 && beat < 4 ? Math.sin((beat % 1) * Math.PI) * 0.42 : 0;
    const wave = about.waves ? smooth(FLASH - 0.7, FLASH - 0.4, clock) : 0;
    const up = clamp(spring(clock - about.votes) * (1 - smooth(CHEER - 0.05, CHEER + 0.15, clock)), 0, 1.15);
    const landing = since >= 0 ? 0.24 * Math.exp(-7 * since) * Math.cos(17 * since) : 0;
    const rest = since >= 0 ? smooth(0, 0.25, since) * (1 - clamp(hop * 3)) : 0;
    const hold = clamp(up);
    const low = rest * (1 - Math.max(party, wave));
    const tall = (1 - landing) * student.tall * (1 + Math.sin(time * 2 + seed) * 0.007);

    body.position.y = hop + hold * 0.15 + Math.abs(step) * 0.08;
    body.scale.set(1 + landing, tall, 1 + landing);
    body.rotation.x = walking ? 0.1 : 0;
    legL.rotation.x = step * 0.85;
    legR.rotation.x = -step * 0.85;
    armL.position.z = armR.position.z = hold * 0.17;
    armL.rotation.set(lerp(-step * 0.8 - 0.95 * rest * (1 - party), -1.2, hold), 0, lerp(lerp(-0.2, 0.12, rest) - party * 2.45, -0.1, hold));
    armR.rotation.set(
      lerp(step * 0.8 - 0.95 * low, -1.2, hold),
      0,
      lerp(lerp(0.2, -0.12, low) + Math.max(party * 2.35, wave * (2.2 + Math.sin(time * 12) * 0.3)), 0.1, hold),
    );
    const looks = Math.sin(time * 0.5 + seed * 2) * 0.22 * (1 - Math.max(party, smooth(FLASH - 0.8, FLASH - 0.4, clock)));
    head.rotation.set(up * -0.04, walking ? 0 : looks, walking ? step * 0.05 : Math.sin(time * 0.7 + seed) * 0.04 + wave * 0.09);

    const flip = clamp((clock - TURN - (seed % 1) * 0.25) / 0.34);
    student.card.visible = up > 0.06;
    student.card.material = cards[flip > 0.5 ? about.answer : '?'];
    student.card.position.set(0, lerp(0.45, 0.74, up), 0.54);
    student.card.scale.setScalar(clamp(up * 1.2, 0.01, 1));
    student.card.scale.x *= Math.max(0.02, Math.abs(Math.cos(flip * Math.PI)));
    student.card.rotation.set(-0.16, 0, Math.sin(time * 1.8 + seed) * 0.03);

    const posing = clock > FLASH - 0.8;
    const glad = posing || party > 0.3 || (since > -HOP && since < 0.9) || Math.sin(time * 0.21 + seed * 3) > 0.45;
    student.mood(glad, posing ? 0 : blinkAt(time, seed));
  }

  const matrix = new T.Matrix4();
  const turn = new T.Quaternion();
  const angles = new T.Euler();
  const one = new T.Vector3(1, 1, 1);
  const float = (piece, t) =>
    spare.set(piece.x + piece.drifts * t + Math.sin(t * 3 + piece.turns) * 0.15, piece.y - piece.falls * t, piece.z);

  // Nobody wants confetti on their face in the photo, so those pieces stay away.
  function clearFaces() {
    const faces = students.map(({ seat }) => ({ ...spot(seat, 1.4), size: spot(seat, 1.4).y - spot(seat, 1.9).y }));
    const wide = camera.aspect;
    confetti.pieces = confetti.pieces.filter((piece) => {
      const { x, y } = seen(float(piece, times.FLASH - times.CHEER));
      return faces.every((face) => Math.hypot((x - face.x) * wide, y - face.y) > face.size * 1.15);
    });
    confetti.mesh.count = confetti.pieces.length;
  }

  function fall(clock) {
    const { mesh, pieces } = confetti;
    const t = clock - times.CHEER;
    mesh.visible = t > 0;
    if (!mesh.visible) return;
    pieces.forEach((piece, i) => {
      float(piece, t);
      angles.set(piece.turns + t * 4, piece.turns * 0.7 + t * 2.8, 0);
      mesh.setMatrixAt(i, matrix.compose(spare, turn.setFromEuler(angles), one));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- The camera and the picture ---------- */

  function look(width, height) {
    camera.aspect = width / height;
    const { X, bend, rows } = room.plan;
    const group = crowd(rows);
    const units = Math.max((X * 2 + 0.25) / camera.aspect, group.tall + 0.5);
    const far = units / 2 / Math.tan((12 * Math.PI) / 180) + bend * X * X + 0.8;
    camera.position.set(0, group.y / 2 + far * Math.sin(slopeOf), far * Math.cos(slopeOf) - group.z * 0.25);
    camera.lookAt(0, group.y / 2 + 0.12, -group.z / 2);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // Draws one moment, and returns the canvas it is on.
  function draw(width, height, clock, time) {
    if (canvas.width !== width || canvas.height !== height) {
      renderer.setSize(width, height, false);
      look(width, height);
    }
    for (const student of students) {
      place(student, clock);
      if (student.root.visible) pose(student, clock, time);
    }
    fall(clock);
    renderer.render(scene, camera);
    return canvas;
  }

  // Where a point `height` above someone's seat is in the picture, from 0 to 1.
  const spot = (seat, height) => seen(spare.set(seat.x, seat.y + height, seat.z));
  function seen(point) {
    point.project(camera);
    return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
  }

  return {
    canvas,
    build,
    // Shaders compile in the background where the browser can do that. Then everything is
    // drawn once, out of sight, because the first time is slow.
    async compile(width, height) {
      renderer.setSize(width, height, false);
      look(width, height);
      clearFaces();
      confetti.mesh.visible = true;
      students.forEach(({ card }, i) => {
        card.visible = true;
        card.material = Object.values(cards)[i % 4];
      });
      await renderer.compileAsync(scene, camera);
      renderer.render(scene, camera);
    },
    draw,
    spot,
    students,
  };
}
