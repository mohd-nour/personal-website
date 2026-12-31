/*
 * A laptop and a phone, built from their real measurements.
 *
 * One unit is 100 millimetres. Everything is made here from outlines, so there are no model
 * files to load. The laptop stands with the middle of its hinge at the origin, and the phone
 * has its origin in the middle of its glass.
 */
import * as T from '../classroom/vendor/three.js';

/* ---------- Shapes ---------- */

// A rounded rectangle whose corners flow into the sides, with the way each point faces.
function outline(width, height, radius, steps = 12) {
  const points = [];
  const bend = 2.5; // 2 would be a plain circle
  const reach = Math.min(radius * 1.18, width / 2, height / 2);
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 0], [1, -1, 1]]) {
    for (let i = 0; i <= steps; i++) {
      const angle = ((from ? steps - i : i) / steps) * (Math.PI / 2);
      const [a, b] = [Math.cos(angle), Math.sin(angle)];
      const [x, y] = [a ** (2 / bend), b ** (2 / bend)];
      let [nx, ny] = [x ** (bend - 1), y ** (bend - 1)];
      const long = Math.hypot(nx, ny) || 1;
      points.push([sx * (width / 2 - reach + reach * x), sy * (height / 2 - reach + reach * y), (sx * nx) / long, (sy * ny) / long]);
    }
  }
  return points;
}

const geometry = (positions, normals, uvs, index) => {
  const made = new T.BufferGeometry();
  made.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  made.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  made.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  made.setIndex(index);
  return made;
};

// A flat sheet that looks towards z.
export function sheet(width, height, radius, z = 0, steps = 12) {
  const points = outline(width, height, radius, steps);
  const [positions, normals, uvs, index] = [[0, 0, z], [0, 0, 1], [0.5, 0.5], []];
  points.forEach(([x, y], i) => {
    positions.push(x, y, z);
    normals.push(0, 0, 1);
    uvs.push(x / width + 0.5, y / height + 0.5);
    index.push(0, i + 1, ((i + 1) % points.length) + 1);
  });
  return geometry(positions, normals, uvs, index);
}

// A plate between z = 0 and z = `thick`. `front` and `back` say how far its edges are rounded.
export function plate(width, height, radius, thick, front = 0.01, back = front, steps = 12, round = 5) {
  const rings = [];
  for (let i = 0; i <= round; i++) {
    const angle = (i / round) * (Math.PI / 2);
    rings.push([back * (1 - Math.sin(angle)), back * (1 - Math.cos(angle)), Math.sin(angle), -Math.cos(angle)]);
  }
  for (let i = round; i >= 0; i--) {
    const angle = (i / round) * (Math.PI / 2);
    rings.push([front * (1 - Math.sin(angle)), thick - front * (1 - Math.cos(angle)), Math.sin(angle), Math.cos(angle)]);
  }
  const [positions, normals, uvs, index] = [[], [], [], []];
  const around = (steps + 1) * 4;
  for (const [inset, z, out, up] of rings) {
    for (const [x, y, nx, ny] of outline(width - inset * 2, height - inset * 2, Math.max(radius - inset, 0.0005), steps)) {
      positions.push(x, y, z);
      normals.push(nx * out, ny * out, up);
      uvs.push(x / width + 0.5, y / height + 0.5);
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < around; i++) {
      const [a, b] = [ring * around + i, ring * around + ((i + 1) % around)];
      index.push(a, b, b + around, a, b + around, a + around);
    }
  }
  for (const [ring, z, way] of [[0, 0, -1], [rings.length - 1, thick, 1]]) {
    const middle = positions.length / 3;
    positions.push(0, 0, z);
    normals.push(0, 0, way);
    uvs.push(0.5, 0.5);
    for (let i = 0; i < around; i++) {
      const at = (ring * around + i) * 3;
      positions.push(positions[at], positions[at + 1], z);
      normals.push(0, 0, way);
      uvs.push(positions[at] / width + 0.5, positions[at + 1] / height + 0.5);
    }
    for (let i = 0; i < around; i++) {
      const [a, b] = [middle + 1 + i, middle + 1 + ((i + 1) % around)];
      index.push(middle, ...(way > 0 ? [a, b] : [b, a]));
    }
  }
  return geometry(positions, normals, uvs, index);
}

const put = (group, shape, material, x = 0, y = 0, z = 0) => {
  const mesh = new T.Mesh(shape, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
};

const drawn = (width, height, paint, colour = true) => {
  const page = document.createElement('canvas');
  page.width = width;
  page.height = height;
  paint(page.getContext('2d'));
  const map = new T.CanvasTexture(page);
  if (colour) map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 16;
  return map;
};

// A lit screen behind glass. The browser copies a canvas to the graphics card at once only if it
// may leave the colours as they are, so they are made linear here.
export function lit(map) {
  const material = new T.MeshPhysicalMaterial({ color: '#000', emissive: '#fff', emissiveMap: map, roughness: 0.06, specularIntensity: 0.2, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `vec3 shown = texture2D(emissiveMap, vEmissiveMapUv).rgb;
      totalEmissiveRadiance *= mix(pow((shown + 0.055) / 1.055, vec3(2.4)), shown / 12.92, vec3(lessThanEqual(shown, vec3(0.04045))));`,
    );
  };
  return material;
}

/* ---------- The laptop ---------- */

const KEYS = [
  [['esc', 1.55], 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', ['', 1]],
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', ['delete', 1.55]],
  [['tab', 1.55], 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
  [['caps lock', 1.83], 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", ['return', 1.83]],
  [['shift', 2.38], 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', ['shift', 2.38]],
  [['fn', 1], ['control', 1], ['option', 1], ['command', 1.27], ['', 5.36], ['command', 1.27], ['option', 1], ['', 1], ['', 1], ['', 1]],
];

export function laptop(screen) {
  const [WIDE, DEEP, THICK, LID] = [3.126, 2.212, 0.112, 2.17];
  const metal = new T.MeshPhysicalMaterial({ color: '#77797d', metalness: 1, roughness: 0.38 });
  const pad = new T.MeshPhysicalMaterial({ color: '#6e7074', metalness: 1, roughness: 0.3 });
  const black = new T.MeshPhysicalMaterial({ color: '#050506', roughness: 0.55 });
  const glass = new T.MeshPhysicalMaterial({ color: '#020203', roughness: 0.05, envMapIntensity: 0.7 });
  const key = new T.MeshPhysicalMaterial({ color: '#0b0b0d', roughness: 0.42 });
  const all = new T.Group();

  // The base lies on the floor. Its outline is drawn flat, then laid down.
  const base = new T.Group();
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, 0.018, DEEP / 2);
  all.add(base);
  put(base, plate(WIDE, DEEP, 0.15, THICK, 0.007, 0.05, 14, 7), metal);
  for (const x of [-1.3, 1.3]) for (const y of [-0.86, 0.86]) put(base, new T.CylinderGeometry(0.09, 0.085, 0.02, 32).rotateX(Math.PI / 2), black, x, y, -0.008);

  const top = THICK + 0.0008;
  const [WELL, TALL] = [2.71, 1.12];
  const wellY = DEEP / 2 - 0.24 - TALL / 2;
  put(base, sheet(WELL, TALL, 0.035), black, 0, wellY, top);
  const [gap, unit] = [0.029, 0.1615];
  const caps = [];
  const words = [];
  let y = TALL / 2 - 0.02;
  KEYS.forEach((row, r) => {
    const height = 0.1545;
    const total = row.reduce((sum, each) => sum + (Array.isArray(each) ? each[1] : 1), 0);
    const share = (WELL - 0.04 - gap * (row.length - 1)) / total;
    let x = -WELL / 2 + 0.02;
    row.forEach((each, i) => {
      const [word, size] = Array.isArray(each) ? each : [each, 1];
      const width = size * share;
      const arrow = r === 5 && i > 6;
      const middle = x + width / 2;
      const cap = (h, cy) => caps.push(plate(width, h, 0.022, 0.017, 0.006, 0.001, 4, 3).translate(middle, wellY + cy, top + 0.001));
      if (arrow && i === 8) {
        cap(height / 2 - 0.006, y - height / 4 + 0.003);
        cap(height / 2 - 0.006, y - (height * 3) / 4 - 0.003);
      } else if (arrow) cap(height / 2 - 0.006, y - (height * 3) / 4 - 0.003);
      else cap(height, y - height / 2);
      words.push([word, middle, y - height / 2, width, arrow ? i - 6 : 0]);
      x += width + gap;
    });
    y -= height + gap;
  });
  put(base, T.mergeGeometries(caps), key);

  // The letters shine through the keys.
  const legends = drawn(2710, 1120, (g) => {
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [word, x, cy, width, arrow] of words) {
      const [px, py] = [(x + WELL / 2) * 1000, (TALL / 2 - cy) * 1000];
      if (arrow) {
        const marks = { 1: [[-1, 0, 38]], 2: [[0, -1, -40], [0, 1, 40]], 3: [[1, 0, 38]] }[arrow];
        for (const [dx, dy, off] of marks) {
          g.beginPath();
          for (const turn of [0, 1, 2]) {
            const angle = Math.atan2(dy, dx) + (turn * Math.PI * 2) / 3;
            g.lineTo(px + Math.cos(angle) * 11, py + off + Math.sin(angle) * 11);
          }
          g.fill();
        }
      } else if (word.length > 2) {
        g.font = '500 27px Geist, system-ui, sans-serif';
        const left = px < 1355;
        g.textAlign = left ? 'left' : 'right';
        g.fillText(word, px + (left ? -1 : 1) * (width * 500 - 24), py + 42);
        g.textAlign = 'center';
      } else {
        g.font = `400 ${word.length > 1 ? 30 : 58}px Geist, system-ui, sans-serif`;
        g.fillText(word, px, py + (word.length > 1 ? 34 : 3));
      }
    }
  });
  const letters = new T.MeshBasicMaterial({ map: legends, transparent: true, color: '#aeb4b1', depthWrite: false });
  put(base, sheet(WELL, TALL, 0.001), letters, 0, wellY, top + 0.0186);

  // Speakers on both sides of the keys.
  const holes = drawn(256, 2048, (g) => {
    g.fillStyle = '#000';
    for (let row = 0; row * 14 < 2048; row++) for (let i = 0; i < 18; i++) {
      g.beginPath();
      g.arc(i * 14 + 7 + (row % 2) * 7, row * 14 + 7, 3.4, 0, 7);
      g.fill();
    }
  });
  const speaker = new T.MeshBasicMaterial({ map: holes, transparent: true, opacity: 0.85, depthWrite: false });
  for (const side of [-1, 1]) put(base, sheet(0.125, 1.0, 0.01), speaker, side * 1.455, wellY, top);

  // The trackpad, in a hairline of shadow.
  put(base, sheet(1.33, 0.79, 0.05), black, 0, -DEEP / 2 + 0.45, top);
  put(base, sheet(1.322, 0.782, 0.047), pad, 0, -DEEP / 2 + 0.45, top + 0.0006);
  // The scoop that a finger opens the lid with.
  put(base, plate(0.5, 0.05, 0.024, 0.004, 0.001), black, 0, -DEEP / 2 + 0.012, THICK - 0.0032);
  // Ports.
  for (const [side, z, long] of [[-1, 0.7, 0.16], [-1, 0.42, 0.09], [-1, 0.25, 0.09], [1, 0.62, 0.15], [1, 0.35, 0.09]]) {
    const port = put(base, sheet(long, 0.03, 0.015), black, side * (WIDE / 2 + 0.0008), z, 0.066);
    port.rotation.set(Math.PI / 2, side * Math.PI / 2, 0);
  }

  // The lid turns around the hinge. At 0 it is shut.
  const lid = new T.Group();
  lid.position.set(0, 0.018 + THICK + 0.004, 0.035);
  all.add(lid);
  const panel = new T.Group(); // looks towards z, with its lower edge on the hinge
  lid.add(panel);
  put(panel, plate(WIDE, LID, 0.15, 0.042, 0.004, 0.02, 14, 6), metal, 0, LID / 2, -0.042);
  put(panel, sheet(WIDE - 0.02, LID - 0.02, 0.142), glass, 0, LID / 2, 0.0008);
  const [shineWide, shineTall] = [WIDE - 0.1, (WIDE - 0.1) / 1.54];
  put(panel, sheet(shineWide, shineTall, 0.095), lit(screen), 0, LID - 0.05 - shineTall / 2, 0.0016);
  put(base, new T.CylinderGeometry(0.036, 0.036, 2.62, 28).rotateZ(Math.PI / 2), black, 0, DEEP / 2 - 0.03, THICK - 0.012);

  return {
    all,
    open(angle) {
      lid.rotation.x = Math.PI / 2 - angle;
    },
  };
}

/* ---------- The phone ---------- */

export function phone(screen) {
  const [WIDE, TALL, THICK] = [0.719, 1.5, 0.0875];
  const band = new T.MeshPhysicalMaterial({ color: '#b9bdb6', metalness: 1, roughness: 0.27 });
  const glass = new T.MeshPhysicalMaterial({ color: '#010101', roughness: 0.04 });
  const line = new T.MeshPhysicalMaterial({ color: '#4d544f', metalness: 0.4, roughness: 0.5 });
  const all = new T.Group();
  const body = new T.Group();
  body.position.z = -THICK;
  all.add(body);
  put(body, plate(WIDE, TALL, 0.128, THICK, 0.016, 0.016, 18, 7), band);
  put(body, plate(WIDE - 0.022, TALL - 0.022, 0.118, 0.0035, 0.003, 0.0005, 18, 4), glass, 0, 0, THICK - 0.001);
  put(body, sheet(WIDE - 0.056, TALL - 0.056, 0.102, 0, 18), lit(screen), 0, 0, THICK + 0.0032);
  // Buttons, and the breaks in the band for the antennas.
  for (const [side, y, long] of [[-1, 0.47, 0.08], [-1, 0.31, 0.13], [-1, 0.14, 0.13], [1, 0.24, 0.2]]) {
    const button = put(body, plate(long, 0.032, 0.015, 0.006, 0.002), band, side * (WIDE / 2 - 0.001), y, THICK / 2);
    button.rotation.set(Math.PI / 2, side * Math.PI / 2, 0, 'YXZ');
    button.rotation.set(0, side * Math.PI / 2, Math.PI / 2, 'YXZ');
  }
  for (const side of [-1, 1]) for (const y of [-0.58, 0.58]) {
    const gap = put(body, sheet(0.012, THICK - 0.03, 0.001), line, side * (WIDE / 2 + 0.0004), y, THICK / 2);
    gap.rotation.set(0, side * Math.PI / 2, 0);
  }
  return { all };
}
