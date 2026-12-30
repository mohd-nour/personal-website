/*
 * The pictures.
 *
 * Every picture is a list of dots. A dot has a position (x to the right, y up,
 * both roughly -1 to 1) and a size (its radius, on the same scale).
 *
 * A picture that moves also has a move(dot, time, out, view) function, which
 * writes the dot's current x, y and size into `out`.
 */
const { PICTURES, RUNG_HEIGHTS, STRAND_HEIGHTS, clamp, mix, smooth, random } = (() => {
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

  /* Strataform: an apartment building, with lights going on and off. */
  function building() {
    const floors = 15;
    const flats = 7;
    const width = 0.2;
    const height = 0.128;
    const left = (-flats * width) / 2;
    const bottom = -0.96;
    const dots = [];
    for (let floor = 0; floor < floors; floor++) {
      for (let flat = 0; flat < flats; flat++) {
        const chance = random();
        for (let j = 0; j < 5; j++) {
          for (let i = 0; i < 8; i++) {
            dots.push({
              x: left + flat * width + 0.027 + i * 0.0209,
              y: bottom + floor * height + 0.03 + j * 0.0205,
              home: chance > 0.42,
              phase: chance * 40,
            });
          }
        }
      }
    }
    for (let floor = 0; floor <= floors; floor++) {
      for (let i = 0; i <= 112; i++) {
        dots.push({
          x: left - 0.03 + (i * (flats * width + 0.06)) / 112,
          y: bottom + floor * height,
          line: 0.0042,
        });
      }
    }
    for (let i = 0; i < 260; i++) {
      dots.push({ x: -0.94 + (i * 1.88) / 260, y: bottom - 0.03, line: 0.0035 });
    }
    return {
      dots,
      move(dot, time, out) {
        out.x = dot.x;
        out.y = dot.y;
        if (dot.line) out.size = dot.line;
        else if (dot.home) {
          out.size = mix(0.0042, 0.0092, smooth(-0.92, -0.72, Math.sin(time * 0.35 + dot.phase)));
        } else {
          out.size = mix(0.0024, 0.0088, smooth(0.8, 0.95, Math.sin(time * 0.28 + dot.phase)));
        }
      },
    };
  }

  /* Sensei: a pattern like the code students scan, with a scan line passing over it. */
  function code() {
    const cells = 21;
    const cell = 1.9 / cells;
    const filled = new Set();
    const key = (x, y) => x + y * cells;
    for (const [left, top] of [[0, 0], [14, 0], [0, 14]]) {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const edge = x === 0 || y === 0 || x === 6 || y === 6;
          const centre = x > 1 && x < 5 && y > 1 && y < 5;
          if (edge || centre) filled.add(key(left + x, top + y));
        }
      }
    }
    const dots = [];
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const corner = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
        if (!corner && random() < 0.5) filled.add(key(x, y));
        const on = filled.has(key(x, y));
        const perSide = on ? 5 : 2;
        for (let j = 0; j < perSide; j++) {
          for (let i = 0; i < perSide; i++) {
            dots.push({
              x: -0.95 + (x + (i + 0.5) / perSide) * cell,
              y: 0.95 - (y + (j + 0.5) / perSide) * cell,
              base: on ? 0.007 : 0.0024,
              boost: on ? 0.42 : 1.4,
            });
          }
        }
      }
    }
    return {
      dots,
      move(dot, time, out) {
        const line = 1.25 - ((time * 0.32) % 3.4);
        const distance = (dot.y - line) * 7;
        out.x = dot.x;
        out.y = dot.y;
        out.size = dot.base * (1 + Math.exp(-distance * distance) * dot.boost);
      },
    };
  }

  /* Network Cell Analyzer: three towers. Each dot belongs to its nearest one. */
  function cells() {
    const towers = [[-0.42, 0.42], [0.62, 0.12], [-0.1, -0.62]];
    const step = 0.0262;
    const dots = [];
    for (let row = 0; row < 96; row++) {
      for (let column = 0; column < 108; column++) {
        const x = (column + (row % 2 ? 0.5 : 0) - 54) * step;
        const y = (row - 48) * step * 0.866;
        const fromCentre = Math.hypot(x * 0.86, y);
        if (fromCentre > 1.02) continue;
        const [nearest, second] = towers.map(([a, b]) => Math.hypot(x - a, y - b)).sort((a, b) => a - b);
        const border = smooth(0, 0.055, second - nearest);
        const edge = mix(0.35, 1, smooth(1.02, 0.6, fromCentre));
        dots.push({ x, y, distance: nearest, strength: border * edge });
      }
    }
    return {
      dots,
      move(dot, time, out) {
        const wave = 0.5 + 0.5 * Math.sin(dot.distance * 30 - time * 1.5);
        const signal = 0.0022 + 0.0098 * wave * Math.exp(-dot.distance * 1.15);
        out.x = dot.x;
        out.y = dot.y;
        out.size = (dot.distance < 0.035 ? 0.0125 : signal) * dot.strength;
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
        if (x * x + y * y < 1) dots.push({ x: moon.x + x * moon.radius, y: moon.y + y * moon.radius });
      }
    }
    return {
      dots,
      move(dot, time, out) {
        if (!dot.depth) {
          out.x = dot.x;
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
    { name: 'building', ...building(), x: 0.715, y: 0.52, height: 0.415, width: 0.29, ground: '#1B3A30' },
    { name: 'code', ...code(), x: 0.715, y: 0.52, height: 0.39, width: 0.25, ground: '#1B3A30' },
    { name: 'cells', ...cells(), x: 0.715, y: 0.53, height: 0.415, width: 0.27, ground: '#1B3A30' },
    { name: 'sea', ...sea(), x: 0.55, y: 0.56, height: 0.5, width: 0.38, ground: '#101C2A' },
  ];

  return { PICTURES, RUNG_HEIGHTS, STRAND_HEIGHTS, clamp, mix, smooth, random };
})();
