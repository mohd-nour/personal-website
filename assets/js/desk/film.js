/*
 * A short film about Strataform, filmed live in a studio that only exists here.
 *
 * A laptop and a phone stand side by side. The manager works on the laptop, and the owner's phone
 * follows: screens.js has the story. Both face the viewer and stand still: only what is on
 * their screens moves.
 *
 * Building takes a while, so it is a list of short steps.
 */
import * as T from '../classroom/vendor/three.js';
import { laptop, phone } from './devices.js';
import { LAPTOP, PHONE } from './screens.js';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (from, to, v) => {
  const t = clamp((v - from) / (to - from));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// The camera: where it is, what it looks at, and half the height of the picture as a tangent.
// drawings.js has the same view for the dots.
const EYE = [0.32, 1.7, 13];
const TARGET = [0.32, 1.1, 0.7];
const HALF = 0.125;
const OPEN = 1.66; // the lid

/* ---------- The film ---------- */

export function film(canvas) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26, 1, 0.1, 60);
  let renderer;
  let veil;
  let halo;
  const pages = {};

  // A soft patch of light or shade. `shape` says how strong it is, from its middle (0) to its edge (1).
  function patch(shape, colour, opacity, wide, tall) {
    const size = 128;
    const page = document.createElement('canvas');
    page.width = page.height = size;
    const g = page.getContext('2d');
    const image = g.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const [u, v] = [((i % size) + 0.5) / size * 2 - 1, (Math.floor(i / size) + 0.5) / size * 2 - 1];
      image.data.set([255, 255, 255, 255 * clamp(shape(u, v))], i * 4);
    }
    g.putImageData(image, 0, 0);
    const material = new T.MeshBasicMaterial({ map: new T.CanvasTexture(page), transparent: true, color: colour, opacity, toneMapped: false, depthWrite: false, dithering: true, side: T.DoubleSide });
    return new T.Mesh(new T.PlaneGeometry(wide, tall), material);
  }
  const round = (u, v) => {
    const near = clamp(1 - Math.hypot(u, v));
    return near * near * (3 - 2 * near);
  };
  const panel = (u, v) => (1 - Math.abs(u) ** 6) * (1 - Math.abs(v) ** 6);

  // The studio: long soft lights in a dark room. The metal shows them as bright lines.
  function studio() {
    const room = new T.Scene();
    room.background = new T.Color('#070b0a');
    const lamp = (wide, tall, x, y, z, power, tint = '#ffffff') => {
      const mesh = patch(panel, '#fff', 1, wide, tall);
      mesh.material.color.set(tint).multiplyScalar(power);
      mesh.position.set(x, y, z);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
    };
    lamp(12, 2.4, 0, 7, -5, 16); // over the back edge
    lamp(1.4, 10, -7.5, 2.5, 1.5, 15); // tall, on the left
    lamp(1.1, 8, 8, 3, -1.5, 22, '#f2fff8'); // tall, on the right and behind
    lamp(7, 4, 2, 8, 3.5, 1.9); // the ceiling
    lamp(26, 5, 0, 1, -11, 0.42, '#b4d6c8'); // the wall behind
    lamp(8, 5, 1, 3, 11, 0.5, '#e6f3ed'); // the room behind the camera
    lamp(24, 24, 0, -8, 0, 0.1, '#2a4a3f'); // the floor
    const maker = new T.PMREMGenerator(renderer);
    const map = maker.fromScene(room, 0.012).texture;
    maker.dispose();
    return map;
  }

  // A screen. It is drawn while something on it moves. Small windows get by with fewer pixels.
  function page({ size: [width, height], sharp, busy, paint }) {
    const scale = innerWidth > 800 ? sharp : sharp * 0.55;
    const sheet = document.createElement('canvas');
    sheet.width = Math.round(width * scale);
    sheet.height = Math.round(height * scale);
    const g = sheet.getContext('2d', { alpha: false });
    g.scale(scale, scale);
    const map = new T.CanvasTexture(sheet);
    map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    let shown;
    return {
      map,
      // Gives back a name for what is on the screen now.
      show(clock) {
        const moves = busy.some(([from, to]) => clock > from && clock < to);
        const moment = moves ? clock : `after ${busy.filter(([, to]) => clock >= to).length}`;
        if (moment !== shown) {
          shown = moment;
          paint(g, clock);
          map.needsUpdate = true;
        }
        return moment;
      },
    };
  }

  function* build() {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    yield;
    scene.environment = studio();
    yield;
    pages.mac = page(LAPTOP);
    yield;
    pages.phone = page(PHONE);
    yield;
    const mac = laptop(pages.mac.map);
    yield;
    const cell = phone(pages.phone.map);
    mac.open(OPEN);
    cell.all.position.set(1.36, 0.8, 2.6);
    cell.all.rotation.set(-0.05, 0, 0);
    scene.add(mac.all, cell.all);
    yield;

    // The floor: the colour of the page, with the shade of the devices on it.
    veil = patch((u, v) => 1 - smooth(0.45, 1, Math.hypot(u, v)), '#fff', 0.94, 16, 16);
    veil.rotation.x = -Math.PI / 2;
    veil.position.z = 1;
    veil.renderOrder = 1;
    const shade = patch(round, '#000', 0.5, 6, 5);
    shade.rotation.x = -Math.PI / 2;
    shade.position.set(0, 0.002, 1.1);
    shade.renderOrder = 2;
    halo = patch(round, '#4a9a7c', 0.42, 15, 9);
    halo.renderOrder = -1;
    // The screen shines on the keys.
    const spill = patch(round, '#a9c8ff', 0.1, 3, 2.2);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0, 0.156, 0.5);
    spill.renderOrder = 3;
    scene.add(veil, shade, halo, spill);
    yield;
    // The graphics card prepares its programs in the background. Then a first, tiny picture.
    let prepared = false;
    renderer.compileAsync(scene, camera).then(() => (prepared = true), () => (prepared = true));
    while (!prepared) yield;
    draw({ width: 64, height: 64, ratio: 1, x: 32, y: 32, up: 32, ground: '#12261f' }, 8);
  }

  // `x`, `y` is where the picture has its middle, and `up` is half its height, all in pixels.
  let fitted = '';
  let drawn = '';
  function draw({ width, height, ratio, x, y, up, ground }, clock) {
    const size = `${width} ${height} ${ratio}`;
    if (size !== fitted) {
      fitted = size;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    }
    camera.position.set(...EYE);
    camera.lookAt(...TARGET);
    camera.fov = (Math.atan((HALF * height) / 2 / up) * 360) / Math.PI;
    camera.aspect = width / height;
    camera.setViewOffset(width, height, width / 2 - x, height / 2 - y, width, height);

    // Most of the time nothing moves, and then nothing is drawn.
    const picture = [size, x, y, up, ground, pages.mac.show(clock), pages.phone.show(clock)].join();
    if (picture === drawn) return;
    drawn = picture;

    veil.material.color.set(ground);
    // The light on the wall stays behind the devices, wherever the camera is.
    halo.quaternion.copy(camera.quaternion);
    halo.position.set(0, 0, -5.5).applyQuaternion(camera.quaternion);
    halo.position.add(camera.up.clone().set(...TARGET));
    renderer.render(scene, camera);
  }

  const steps = build();
  return {
    step: () => steps.next().done,
    draw,
    rest() {
      if (!fitted) return;
      renderer.setSize(1, 1, false);
      fitted = drawn = '';
    },
  };
}
