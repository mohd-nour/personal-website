/*
 * The pictures.
 *
 * Every picture is a list of dots. A dot has a position (x to the right, y up,
 * both roughly -1 to 1) and a size (its radius, on the same scale).
 *
 * A picture that moves also has a move(dot, time, out, view) function, which
 * writes the dot's current x, y and size into `out`.
 */
const { PICTURES, RUNG_HEIGHTS, STRAND_HEIGHTS, DISC, SHAPES, HALL_PLAN, HALL_CODE, clamp, mix, smooth, random } = (() => {
  const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (from, to, v) => {
    const t = clamp((v - from) / (to - from));
    return t * t * (3 - 2 * t);
  };

  // Seeded, so every visitor sees the same building and the same code.
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* Home: a halftone portrait. Brighter parts of the photo get bigger dots. */
  function portrait() {
    const { columns, rows } = PORTRAIT;
    const brightness = Uint8Array.from(atob(PORTRAIT.brightness), (c) => c.charCodeAt(0));
    const step = 2 / columns;
    const dots = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const value = brightness[row * columns + column] / 255;
        if (!value) continue;
        const shift = row % 2 ? 0.5 : 0;
        dots.push({
          x: (column + shift) * step - 1,
          y: 1.06 - row * step,
          size: step * (0.1 + 0.44 * value),
        });
      }
    }
    return { dots };
  }

  /* Career: a ladder. Every second rung is a step and reaches out to its label. */
  const RUNG_HEIGHTS = [-0.72, -0.26, 0.2, 0.66];

  function ladder() {
    const dots = [];
    for (let y = -1.18; y < 1.32; y += 0.0172) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          dots.push({ x: side * (0.17 + k * 0.0165), y: y + (k % 2) * 0.0086, base: 0.0062 });
        }
      }
    }
    for (let i = -1; i < 8; i++) {
      const y = RUNG_HEIGHTS[0] + i * 0.23;
      const isStep = RUNG_HEIGHTS.some((height) => Math.abs(height - y) < 0.01);
      const lines = isStep ? 6 : 3;
      const end = isStep ? 0.4 : 0.16;
      for (let k = 0; k < lines; k++) {
        for (let x = -0.16; x < end; x += 0.0165) {
          dots.push({
            x: x + (k % 2) * 0.0082,
            y: y + (k - (lines - 1) / 2) * 0.015,
            base: isStep ? 0.0068 : 0.005,
          });
        }
      }
    }
    // The current step also reaches left, to its details.
    RUNG_HEIGHTS.forEach((y, step) => {
      for (let k = 0; k < 6; k++) {
        for (let x = -0.4; x < -0.25; x += 0.0165) {
          dots.push({ x: x + (k % 2) * 0.0082, y: y + (k - 2.5) * 0.015, base: 0.0068, step });
        }
      }
    });
    return {
      dots,
      // Lit up to the step you have reached, with a pulse climbing the lit part.
      move(dot, time, out, view) {
        const reached = mix(RUNG_HEIGHTS[0], RUNG_HEIGHTS[3], view.climb / 3) + 0.05;
        const lit = smooth(reached + 0.07, reached - 0.02, dot.y);
        const ends = view.narrow
          ? smooth(-0.98, -0.78, dot.y) * smooth(0.92, 0.74, dot.y)
          : smooth(-1.16, -0.86, dot.y) * smooth(1.3, 0.8, dot.y);
        const travel = ((((dot.y + 1.2 - time * 0.3) % 2.6) + 2.6) % 2.6) - 1.3;
        const pulse = Math.exp(-travel * travel * 60) * lit;
        out.x = dot.x;
        out.y = dot.y;
        out.size = dot.base * mix(0.42, 1.06, lit) * (1 + pulse * 0.45) * ends;
        if (dot.step !== undefined) {
          const since = view.climb - dot.step;
          const last = dot.step === RUNG_HEIGHTS.length - 1;
          out.size *= view.narrow ? 0 : smooth(-0.2, 0, since) * (last ? 1 : smooth(0.95, 0.75, since));
        }
      },
    };
  }

  /* Skills: one cable that splits into six strands, one for each group. */
  const STRAND_HEIGHTS = [0.725, 0.435, 0.145, -0.145, -0.435, -0.725];

  function strands() {
    const lines = 7;
    const perLine = 56;
    const dots = [];
    for (let strand = 0; strand < 6; strand++) {
      for (let line = 0; line < lines; line++) {
        for (let i = 0; i < perLine; i++) {
          dots.push({
            start: (i + (line % 2) * 0.5) / perLine,
            strand,
            across: line / (lines - 1) - 0.5,
          });
        }
      }
    }
    return {
      dots,
      move(dot, time, out) {
        const speed = 0.011 + 0.0022 * ((dot.strand * 3) % 5);
        const along = (dot.start + time * speed) % 1;
        const x = along * 0.95 - 0.55;
        const apart = smooth(-0.38, 0.27, x);
        const together = (2.5 - dot.strand) * 0.104 + dot.across * 0.088;
        const split = STRAND_HEIGHTS[dot.strand] + dot.across * 0.112;
        const sway = Math.sin(x * 7 + dot.strand * 1.7 + time * 0.4) * 0.01;
        out.x = x;
        out.y = mix(together, split, apart) + sway * Math.sin(apart * Math.PI);
        out.size = mix(0.005, 0.0078, apart) * smooth(0, 0.12, along) * smooth(1, 0.95, along);
      },
    };
  }

  /*
   * Strataform: a laptop and a phone, as the film in desk.js shows them. Every dot looks along
   * a ray from the camera of that film, and is as bright as what the ray meets first.
   * One unit of the scene is 100 millimetres.
   */
  function desk() {
    const sum = (p, q, share = 1) => p.map((value, i) => value + q[i] * share);
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const unit = (p) => p.map((value) => value / Math.hypot(...p));
    const [eye, target, half] = [[0.32, 1.7, 13], [0.32, 1.1, 0.7], 0.125];
    const ahead = unit(sum(target, eye, -1));
    const right = unit(cross(ahead, [0, 1, 0]));
    const above = cross(right, ahead);

    // Where a ray meets a flat surface, measured across and down from its corner.
    const surface = (origin, across, down) => {
      const facing = cross(across, down);
      return (ray) => {
        const far = dot(sum(origin, eye, -1), facing) / dot(ray, facing);
        const spot = sum(sum(eye, ray, far), origin, -1);
        return [dot(spot, across), dot(spot, down)];
      };
    };
    const inside = ([x, y], left, top, right_, bottom) => x > left && x < right_ && y > top && y < bottom;

    const [wide, deep, thick, tall, angle] = [3.126, 2.212, 0.13, 2.17, 1.66];
    const [rise, back] = [Math.sin(angle), Math.cos(angle)];
    const X = [1, 0, 0];
    const lid = surface([-wide / 2, thick + rise * tall, back * tall], X, [0, -rise, -back]);
    const deck = surface([-wide / 2, thick, 0], X, [0, 0, 1]);
    const front = surface([-wide / 2, thick, deep], X, [0, -1, 0]);
    const side = surface([-wide / 2, thick, 0], [0, 0, 1], [0, -1, 0]);
    const glass = surface([1, 1.55, 2.6], X, [0, -1, 0]);

    // How bright the picture is along a ray, from the front to the back.
    function light(ray) {
      let at = glass(ray);
      const [dx, dy] = [Math.abs(at[0] - 0.36) - 0.24, Math.abs(at[1] - 0.75) - 0.63];
      const edge = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - 0.12;
      if (edge < 0) {
        if (edge > -0.035) return 0.95;
        // In pixels of the app from here on, as in desk/screens.js.
        at = at.map((value) => (value - 0.028) / 0.00207);
        if (inside(at, 16, 176, 108, 212)) return 1; // what the unit owes
        if (inside(at, 16, 241, 304, 305) || inside(at, 16, 317, 304, 377)) return 0.4;
        return at[1] > 618 ? 0.4 : 0.1;
      }
      if (edge < 0.035) return 0; // a gap, so the phone stands clear of the laptop
      at = lid(ray);
      if (inside(at, 0, 0, wide, tall)) {
        if (!inside(at, 0.03, 0.03, wide - 0.03, tall)) return 0.95;
        at = at.map((value) => (value - 0.05) / 0.00249);
        if (inside(at, 1008, 170, 1166, 214)) return 1; // the button
        if (inside(at, 275, 146, 790, 178) || inside(at, 269, 566, 420, 598)) return 0.9;
        if (inside(at, 269, 622, 1171, 646)) return at[0] < 460 ? 1 : 0.7; // the cash
        const ring = Math.hypot(at[0] - 806, at[1] - 428);
        if (ring > 38 && ring < 56) return 0.95; // the expenses
        if (inside(at, 250, 104, 1190, 278) || inside(at, 250, 293, 712, 513) || inside(at, 727, 293, 1190, 513) || inside(at, 250, 527, 1190, 732)) return 0.34;
        if (inside(at, 8, 198, 215, 230)) return 0.8; // the chosen place
        return at[0] < 224 && at[1] > 30 ? 0.22 : 0.1;
      }
      at = deck(ray);
      if (inside(at, 0, 0, wide, deep)) {
        if (inside(at, 0.2, 0.24, wide - 0.2, 1.36)) return 0.24;
        return inside(at, 0.9, 1.4, wide - 0.9, 2.18) ? 0.5 : 0.7;
      }
      if (inside(front(ray), 0, 0, wide, thick) || inside(side(ray), 0, 0, deep, thick)) return 0.4;
      return 0;
    }

    const step = 0.0212;
    const dots = [];
    for (let row = 0; row * step < 1.9; row++) {
      for (let column = 0; column * step < 2.7; column++) {
        const x = (column + (row % 2) / 2) * step - 1.45;
        const y = 0.9 - row * step;
        const value = light(unit(sum(sum(ahead, right, x * half), above, y * half)));
        if (value) dots.push({ x, y, size: step * (0.08 + 0.42 * value) });
      }
    }
    return { dots };
  }

  /*
   * Solar canopy: the steel frame from its post schedule, in metres, with the 76 panels on top.
   * x runs up the slope, y across it, z up. Light passes over the panels.
   */
  function canopy() {
    const tilt = Math.tan((18.79 * Math.PI) / 180);
    const top = (x) => 1.65 + x * tilt;
    const posts = [
      [5.2, -1.8, -0.6], [4.3, 0.43, 1.5], [4.3, 3.89, 0], [4.3, 7.38, 0], [4.3, 11.32, 1.5],
      [7.9, -1.97, -0.6], [7.9, 0.43, 1.5], [7.9, 5.2, 3.77], [7.9, 9, 3.77], [7.9, 13, 3.77],
      [10.3, 11, 3.77], [10.3, 13.3, 3.77],
      [12.05, -1.97, -0.6], [12.05, 0.43, 1.5], [12.05, 6.7, 3.77], [12.05, 9.65, 3.77], [12.05, 11.17, 1.5],
      [16.12, 0.43, 1.5], [16.12, 3.55, 0], [16.12, 7.9, 0], [16.12, 10.32, 1.5],
    ];
    const dots = [];

    // Seen from the south and a little above, so the high side stands clear of the roof.
    const across = (x, y) => 0.966 * x + 0.259 * y - 9.8;
    const up = (x, y, z) => 0.927 * z + 0.097 * x - 0.362 * y - 0.4;
    const unit = 0.094;
    const add = (x, y, z, rest) => dots.push({ x: across(x, y) * unit, y: up(x, y, z) * unit, ...rest });

    // Panels: 14 up the slope by 6 across, without four at each of two corners.
    const long = 2.384;
    const wide = 1.303 * Math.cos(Math.atan(tilt));
    const isPanel = (row, column) =>
      row >= 0 && row < 14 && column >= 0 && column < 6 && !(column === 0 && row < 4) && !(column === 5 && row > 9);
    const panelTop = (x) => top(x) + 0.35;

    // Whether the panels hide a point: find the spot on their plane that lands on the same place on screen.
    const xRise = 0.927 * tilt + 0.097;
    const flat = up(0, 0, panelTop(0));
    function hidden(x, y, z) {
      const u = across(x, y) + 9.8;
      const v = up(x, y, z) - flat;
      const planeX = (0.362 * u + 0.259 * v) / (0.966 * 0.362 + 0.259 * xRise);
      const planeY = (u - 0.966 * planeX) / 0.259;
      return isPanel(Math.floor((planeX + 0.3) / wide), Math.floor((planeY + 2) / long));
    }
    function line(a, b, step, base) {
      const count = Math.max(1, Math.round(Math.hypot(...a.map((v, i) => v - b[i])) / step));
      for (let i = 0; i <= count; i++) {
        const point = a.map((v, k) => mix(v, b[k], i / count));
        if (!hidden(...point)) add(...point, { base });
      }
    }

    for (let row = 0; row < 14; row++) {
      for (let column = 0; column < 6; column++) {
        if (!isPanel(row, column)) continue;
        for (let j = 0; j < 5; j++) {
          for (let i = 0; i < 9; i++) {
            const x = (row + 0.14 + j * 0.18) * wide - 0.3;
            const y = (column + 0.08 + i * 0.105) * long - 2;
            add(x, y, panelTop(x), { panel: x * 0.42 + y * 0.12, base: 0.0056 });
          }
        }
      }
    }
    for (const [x, y, foot] of posts) {
      for (const side of [-0.09, 0.09]) line([x + side, y, foot], [x + side, y, top(x)], 0.13, 0.0064);
    }
    // The beam under the southern edge, and the bracing under the high one.
    line([-0.1, 11.2, top(-0.1)], [12, 11.2, top(12)], 0.15, 0.005);
    for (const [from, to] of [[0.43, 3.55], [7.9, 10.32]]) {
      line([16.12, from, 1.5], [16.12, to, top(16.12)], 0.17, 0.005);
      line([16.12, to, 1.5], [16.12, from, top(16.12)], 0.17, 0.005);
    }
    line([12.05, 11.17, 1.6], [16.12, 10.32, top(16.12) - 0.4], 0.17, 0.005);
    line([16.12, 10.32, 1.6], [12.05, 11.17, top(12.05) - 0.4], 0.17, 0.005);

    // The top of the building with its parapet, and the stair room.
    const box = (west, east, south, high) => {
      line([west, 0.4, high], [west, south, high], 0.15, 0.0046);
      line([west, 0.4, -2.4], [west, 0.4, high], 0.15, 0.0046);
      line([west, south, -2.4], [west, south, high], 0.15, 0.0046);
      line([east, south, -2.4], [east, south, high], 0.15, 0.0046);
      line([east, 0.4, high], [east, south, high], 0.15, 0.0046);
    };
    box(-0.1, 16.8, 10.9, 1.5);
    line([-0.1, 0.4, 1.5], [16.8, 0.4, 1.5], 0.15, 0.0046);
    for (const [from, to] of [[-0.1, 7.6], [13.1, 16.8]]) {
      line([from, 10.9, 1.5], [to, 10.9, 1.5], 0.15, 0.0046);
      for (let z = 1; z > -2.4; z -= 0.5) line([from, 10.9, z], [to, 10.9, z], 0.24, 0.0026);
    }
    for (let z = 1; z > -2.4; z -= 0.5) line([-0.1, 0.4, z], [-0.1, 10.9, z], 0.24, 0.0026);
    // The stair room reaches further south and rises above the parapet.
    const room = { west: 7.6, east: 12.4, north: 5, south: 13.4, high: 3.77 };
    line([room.west, room.south, room.high], [room.east, room.south, room.high], 0.15, 0.0046);
    line([room.west, room.north, room.high], [room.west, room.south, room.high], 0.15, 0.0046);
    line([room.east, room.north, room.high], [room.east, room.south, room.high], 0.15, 0.0046);
    line([room.west, room.south, -2.4], [room.west, room.south, room.high], 0.15, 0.0046);
    line([room.east, room.south, -2.4], [room.east, room.south, room.high], 0.15, 0.0046);
    line([room.west, 10.9, 1.5], [room.west, 10.9, room.high], 0.15, 0.0046);
    for (let z = 3.3; z > -2.4; z -= 0.5) line([room.west, room.south, z], [room.east, room.south, z], 0.24, 0.0026);
    return {
      dots,
      move(dot, time, out) {
        out.x = dot.x;
        out.y = dot.y;
        out.size = dot.base;
        if (dot.panel === undefined) return;
        const light = ((((dot.panel - time * 0.9) % 14) + 14) % 14) - 7;
        out.size *= 0.62 + 0.85 * Math.exp(-light * light * 0.42);
      },
    };
  }

  /* Blower wheel: the top view from its drawing. 143 mm across, 41 curved blades, turning. */
  function wheel() {
    const scale = 0.8;
    const dots = [];
    const add = (radius, angle, size) => dots.push({ radius: radius * scale, angle, size });
    for (const radius of [1, 0.976]) {
      for (let i = 0; i < 330; i++) add(radius, ((i + (radius < 1 ? 0.5 : 0)) / 330) * Math.PI * 2, 0.0068);
    }
    for (let blade = 0; blade < 41; blade++) {
      const start = (blade / 41) * Math.PI * 2;
      for (let i = 0; i < 15; i++) {
        const t = i / 14;
        const radius = mix(0.95, 0.775, t);
        const curve = Math.sin(t * Math.PI * 0.62) * 0.085 - t * 0.012;
        const thickness = 0.0125 * Math.sin(Math.PI * mix(0.16, 0.9, t));
        for (const side of [-1, 0, 1]) {
          add(radius, start + curve + (side * thickness) / radius, 0.0066);
        }
      }
    }
    // The hub: a collar with a flat-sided bore and six keying ribs.
    for (let radius = 0.07; radius < 0.235; radius += 0.0165) {
      const count = Math.round((radius * Math.PI * 2) / 0.0185);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const x = radius * Math.cos(angle);
        const y = radius * Math.sin(angle);
        const slot = x > 0 && Math.abs(y) < 0.028;
        const bore = Math.hypot(x, y) < 0.105 && Math.abs(y) < 0.092;
        if (!slot && !bore) add(radius, angle, 0.0066);
      }
    }
    for (let rib = 0; rib < 6; rib++) {
      const angle = ((rib + 0.5) / 6) * Math.PI * 2;
      for (let i = 0; i < 9; i++) add(0.25, angle + (i % 3 - 1) * 0.055, 0.0066);
    }
    // The thin plate between hub and blades.
    for (let ring = 0; ring < 15; ring++) {
      const radius = 0.29 + ring * 0.0315;
      const count = Math.round((radius * Math.PI * 2) / 0.034);
      for (let i = 0; i < count; i++) add(radius, ((i + (ring % 2) * 0.5) / count) * Math.PI * 2, 0.003);
    }
    // The air it throws out.
    for (let i = 0; i < 1500; i++) dots.push({ air: random(), angle: random() * Math.PI * 2, speed: 0.75 + random() * 0.5 });
    return {
      dots,
      move(dot, time, out) {
        let { radius, size } = dot;
        let angle = dot.angle - time * 0.42;
        if (radius === undefined) {
          const along = (dot.air + time * 0.13 * dot.speed) % 1;
          radius = scale * (1.03 + along * 0.42);
          angle = dot.angle - time * 0.06 - along * 0.85;
          size = 0.0062 * smooth(0, 0.08, along) * (1 - along) ** 1.4;
        }
        out.x = Math.cos(angle) * radius;
        out.y = Math.sin(angle) * radius;
        out.size = size;
      },
    };
  }

  /*
   * QR Classroom: a class photo with the code students scan in its corner. hall.js then
   * draws the live one over it, so both use the same plan. y goes down here.
   */
  const HALL_PLAN = {
    frame: { left: -0.97, right: 0.97, top: -0.93, bottom: 0.93 },
    photo: { left: -0.9, right: 0.9, top: -0.86, bottom: 0.56 },
    card: { left: 0.43, top: 0.42, size: 0.6 },
    // From the back to the front: the top of the desk, and the radius of a head.
    rows: [{ desk: -0.315, size: 0.1 }, { desk: -0.012, size: 0.112 }, { desk: 0.375, size: 0.128 }],
  };
  HALL_PLAN.seats = [0.256, 0.287, 0.327].flatMap((gap, row) => [-2, -1, 0, 1, 2].map((i) => ({ row, x: i * gap })));

  // A real code for the address of the app, one number for each row of squares.
  const HALL_CODE = { size: 29 };
  HALL_CODE.rows = '8toynz 4j1mpt 6gy5i5 6gj13x 6h9pwd 4j583l 8tz2pr 12eww 7bu0l2 78c0kp 3oidwe 1b5q92 76pryj a7c74 135e4f 707qii 7grwxu 10t33d 57wwwz 10gh77 5n4gl0 109w7 8tttua 4iuo0s 6gdskz 6h86t8 6gn44d 4jcp36 8u1k16'
    .split(' ')
    .map((row) => [...parseInt(row, 36).toString(2).padStart(HALL_CODE.size, '0')].map(Number));

  function hall() {
    const { frame, photo, card, rows, seats } = HALL_PLAN;
    const inside = (x, y, { left, right, top, bottom }) => x > left && x < right && y > top && y < bottom;
    const near = (x, y, width, height) => (x / width) ** 2 + (y / height) ** 2 < 1;

    // How bright the picture is at a point, from the front to the back.
    function light(x, y) {
      const [column, row] = [x - card.left, y - card.top].map((v) => Math.floor(((v / card.size - 0.065) / 0.87) * HALL_CODE.size));
      if (inside(x, y, { left: card.left, right: card.left + card.size, top: card.top, bottom: card.top + card.size })) {
        return HALL_CODE.rows[row]?.[column] ? 0.12 : 1;
      }
      if (!inside(x, y, frame)) return 0;
      if (!inside(x, y, photo)) return 1;
      for (let i = rows.length - 1; i >= 0; i--) {
        const { desk, size } = rows[i];
        if (y > desk) return y < desk + size * 0.26 ? 0.95 : 0.62;
        for (const seat of seats) {
          if (seat.row !== i) continue;
          const [dx, dy] = [x - seat.x, y - (desk - size * 1.78)];
          if (near(dx, dy - size * 0.16, size * 0.8, size * 0.8)) return 0.85;
          if (near(dx, dy, size * 1.08, size * 1.1)) return 0.16;
          if (dy > size && Math.abs(dx) < size * 0.75) return 0.5;
        }
      }
      return 0.36;
    }

    const step = 0.0232;
    const dots = [];
    for (let row = 0; row * step < 2; row++) {
      for (let column = 0; column * step < 2.06; column++) {
        const x = (column + (row % 2) / 2) * step - 1;
        const y = row * step - 0.93;
        const value = light(x, y);
        if (value) dots.push({ x, y: -y, size: step * (0.1 + 0.4 * value) });
      }
    }
    return { dots };
  }

  /*
   * Network Cell Analyzer: the app's main screen on a phone lying on a table. phone.js
   * then draws the running app over it, so both use the same measurements: pixels of the
   * phone's front, 1401 by 2976, turned 33 degrees and seen from above.
   */
  function phone() {
    const turn = (33 * Math.PI) / 180;
    const [cos, sin, tilt] = [Math.cos(turn), Math.sin(turn), Math.cos((44 * Math.PI) / 180)];
    const add = (x, y, rest, down = 0) => {
      const u = x - 700.5;
      const v = y - 1488;
      dots.push({
        x: (u * cos - v * sin) / 1301,
        y: 0.044 - down - (tilt * (u * sin + v * cos)) / 1301,
        ...rest,
      });
    };
    // Whether a point is inside a rounded frame that starts `inset` from the phone's edge.
    const inside = (x, y, inset, corner) => {
      const dx = Math.abs(x - 700.5) - (700.5 - inset - corner);
      const dy = Math.abs(y - 1488) - (1488 - inset - corner);
      return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) < corner;
    };
    const within = (x, y, left, top, right, bottom) => x > left && x < right && y > top && y < bottom;
    // Signal over a day: two good stretches with a dead spot between them.
    const signal = (t) => 0.52 + 0.16 * Math.sin(t * 13 - 1.4) + 0.07 * Math.sin(t * 31) - 0.62 * Math.exp(-(((t - 0.62) / 0.075) ** 2));

    const dots = [];
    const step = 24.4;
    for (let y = step / 2; y < 2976; y += step) {
      for (let x = step / 2; x < 1401; x += step) {
        if (!inside(x, y, 60, 192) || Math.hypot(x - 700, y - 168) < 50) continue;
        let base = 0.0054;
        if (within(x, y, 125, 250, 1275, 1235)) {
          const t = (x - 125) / 1150;
          add(x, y, { t, level: (1235 - y) / 985, chart: signal(t) });
          continue;
        }
        if (within(x, y, 540, 1350, 1275, 1840)) {
          add(x, y, { needle: Math.atan2(x - 912, 1830 - y), reach: Math.hypot(x - 912, 1830 - y) });
          continue;
        }
        if (within(x, y, 60, 1890, 1341, 2100)) base = Math.abs(x - 797) < 14 && y < 1960 ? 0.007 : 0;
        else if (within(x, y, 130, 1470, 420, 1590)) base = 0.0014;
        else if (within(x, y, 125, 2160, 720, 2325)) base = x < 422 ? 0.0042 : 0.0072;
        else if (Math.hypot(x - 1016, y - 2400) < 130) base = 0.0076;
        else if (within(x, y, 95, 2660, 1300, 2830)) base = x < 400 ? 0.0042 : (x - 95) % 300 < 24 ? 0 : 0.0072;
        add(x, y, { base });
      }
    }
    // The metal frame, and its side towards the viewer.
    const edge = (inset, corner, count, rest, down, from = 0, to = 1) => {
      const straight = [1401 - 2 * inset - 2 * corner, 2976 - 2 * inset - 2 * corner];
      const quarter = (corner * Math.PI) / 2;
      const round = 2 * (straight[0] + straight[1]) + 4 * quarter;
      for (let i = 0; i < count; i++) {
        // Clockwise from the top left, along a side and then round its corner.
        let along = mix(from, to, i / count) * round;
        for (let side = 0; side < 4; side++) {
          const length = straight[side % 2];
          if (along > length + quarter) {
            along -= length + quarter;
            continue;
          }
          const bend = Math.max(0, along - length) / corner;
          const forward = Math.min(along, length) - length / 2 + Math.sin(bend) * corner;
          const out = straight[(side + 1) % 2] / 2 + Math.cos(bend) * corner;
          const [x, y] = [[forward, -out], [out, forward], [-forward, out], [-out, -forward]][side];
          add(x + 700.5, y + 1488, rest, down);
          break;
        }
      }
    };
    edge(10, 242, 420, { base: 0.0062 }, 0);
    for (const down of [0.03, 0.058, 0.086]) edge(6, 246, 250, { base: 0.0048 }, down, 0.12, 0.83);

    return {
      dots,
      // The chart breathes, and the needle wavers like a real one.
      move(dot, time, out) {
        out.x = dot.x;
        out.y = dot.y;
        out.size = dot.base;
        if (dot.chart !== undefined) {
          const height = dot.chart + 0.035 * Math.sin(time * 0.9 + dot.t * 9);
          out.size = mix(0.0054, 0.0018, smooth(0.03, -0.03, dot.level - height));
        } else if (dot.needle !== undefined) {
          const swing = 0.42 + 0.07 * Math.sin(time * 1.3) + 0.04 * Math.sin(time * 3.1);
          const off = Math.abs(dot.needle - swing) * dot.reach;
          const arc = Math.abs(dot.reach - 350);
          out.size = dot.reach < 60 || (dot.reach < 340 && off < 15) || (arc < 13 && Math.abs(dot.needle) < 0.9) ? 0 : 0.0078;
        }
      },
    };
  }

  /*
   * RSA Encoder & Decoder: the figure of a key, a circle with chords across it. key.js then
   * draws the real one over it, so both use the same circle and the same shapes. The numbers
   * of a shape come from its key, as they do in the project itself.
   */
  const DISC = { y: 0, radius: 0.8 };
  const SHAPES = [
    { times: 4, waves: 3, depth: 0.966, folds: 4, swing: 0.0988, phase: 0.5755, turn: 0.7313 },
    { times: 3, waves: 4, depth: 0.5637, folds: 5, swing: 0.0962, phase: 0.6681, turn: 0.2375 },
  ];

  function key() {
    const { times, waves, depth, folds, swing, phase, turn } = SHAPES[0];
    const TAU = Math.PI * 2;
    const at = (turns, reach) => [
      Math.sin((turns + turn) * TAU) * reach * DISC.radius,
      Math.cos((turns + turn) * TAU) * reach * DISC.radius + DISC.y,
    ];
    const dots = [];
    for (let i = 0; i < 640; i++) {
      const [x, y] = at(i / 640, i % 2 ? 1 : 0.985);
      dots.push({ x, y, base: 0.0056 });
    }
    const chords = 250;
    for (let i = 0; i < chords; i++) {
      const from = i / chords;
      const to = from * times + phase + swing * Math.sin(from * folds * TAU);
      const a = at(from, 1);
      const b = at(to, 1 - depth * (0.5 + 0.5 * Math.cos(from * waves * TAU)));
      const count = Math.max(2, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.043));
      for (let k = 0; k < count; k++) dots.push({ a, b, along: (k + (i % 3) / 3) / count, base: 0.0047 });
    }
    return {
      dots,
      // The dots run along their chords.
      move(dot, time, out) {
        out.x = dot.x;
        out.y = dot.y;
        out.size = dot.base;
        if (!dot.a) return;
        const along = (dot.along + time * 0.04) % 1;
        out.x = mix(dot.a[0], dot.b[0], along);
        out.y = mix(dot.a[1], dot.b[1], along);
        out.size *= smooth(0, 0.04, along) * smooth(1, 0.96, along);
      },
    };
  }

  /* About: the sea at night. */
  function sea() {
    const moon = { x: 0.52, y: 0.42, radius: 0.25 };
    const dots = [];
    for (let row = 0; row < 62; row++) {
      const depth = 1 + (row / 61) * 9;
      const count = row < 30 ? 118 : 92;
      for (let i = 0; i < count; i++) {
        dots.push({ across: (i / (count - 1) - 0.5) * (2.2 + depth * 1.15) + (row % 2) * 0.02, depth });
      }
    }
    for (let row = 0; row < 34; row++) {
      for (let column = 0; column < 34; column++) {
        const x = (column - 16.5 + (row % 2) * 0.5) / 17;
        const y = (row - 16.5) / 17;
        if (x * x + y * y < 1) dots.push({ x: x * moon.radius, y: moon.y + y * moon.radius });
      }
    }
    return {
      dots,
      // The sea stretches to fill wide screens; the moon stays round.
      move(dot, time, out, view) {
        if (!dot.depth) {
          out.x = moon.x + dot.x / view.stretch;
          out.y = dot.y;
          out.size = 0.0062;
          return;
        }
        const { across, depth } = dot;
        const wave =
          Math.sin(across * 1.5 + time * 0.55 + depth * 0.7) * 0.09 +
          Math.sin(across * 0.7 - depth * 1.5 + time * 0.8) * 0.1 +
          Math.sin(across * 3.1 + depth * 2.2 - time * 0.6) * 0.03;
        out.x = (across / depth) * 2.1;
        out.y = 0.1 - ((1 - wave) / depth) * 1.15;
        const fromMoon = (out.x - moon.x) / (0.12 + 0.22 / depth);
        const reflection = Math.exp(-fromMoon * fromMoon);
        out.size = (0.0034 + 0.0072 / depth) * (1 + wave * 2.4) * (1 + reflection * 0.8);
      },
    };
  }

  /*
   * In the order they appear. x and y place the centre as a share of the screen;
   * height and width cap the size as a share of the screen.
   */
  const PICTURES = [
    { name: 'portrait', ...portrait(), x: 0.715, y: 0.5, height: 0.5, width: 0.3, ground: '#14242E' },
    { name: 'ladder', ...ladder(), x: 0.5, y: 0.5, height: 0.4, width: 0.3, ground: '#3A2A1E' },
    { name: 'strands', ...strands(), x: 0.5, y: 0.5, height: 0.4, width: 0.3, ground: '#17394A' },
    { name: 'desk', ...desk(), x: 0.75, y: 0.48, height: 0.46, width: 0.197, ground: '#1B3A30' },
    { name: 'hall', ...hall(), x: 0.715, y: 0.47, height: 0.4, width: 0.262, ground: '#1B3A30' },
    { name: 'phone', ...phone(), x: 0.715, y: 0.49, height: 0.47, width: 0.265, ground: '#1B3A30' },
    { name: 'key', ...key(), x: 0.715, y: 0.48, height: 0.43, width: 0.255, ground: '#1B3A30' },
    { name: 'canopy', ...canopy(), x: 0.715, y: 0.57, height: 0.43, width: 0.265, ground: '#45231C' },
    { name: 'wheel', ...wheel(), x: 0.715, y: 0.49, height: 0.43, width: 0.27, ground: '#45231C' },
    { name: 'sea', ...sea(), x: 0.55, y: 0.56, height: 0.5, width: 0.38, ground: '#101C2A' },
  ];

  return { PICTURES, RUNG_HEIGHTS, STRAND_HEIGHTS, DISC, SHAPES, HALL_PLAN, HALL_CODE, clamp, mix, smooth, random };
})();
