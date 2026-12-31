/*
 * Network Cell Analyzer, running on a phone.
 *
 * Drawn live on a second canvas, exactly over the dots that draw the same phone, so it
 * is sharp on any screen. The app goes through three pages in a loop: a day of signal
 * rises out of the glass as a landscape, a walk leaves a wall of signal behind it, and a
 * new antenna adds its dots on top of the old one's.
 *
 * The app is measured in units of 1/896 of the screen's width. The phone lies turned by
 * 33 degrees and is seen from above, without perspective, so any flat surface in the
 * scene is one canvas transform.
 */
const PHONE = (() => {
  const TURN = (33 * Math.PI) / 180;
  const TILT = (44 * Math.PI) / 180;
  const [COS, SIN, FLAT, UP] = [Math.cos(TURN), Math.sin(TURN), Math.cos(TILT), Math.sin(TILT)];

  // The phone in its own pixels, 495 to the inch.
  const WIDTH = 1401;
  const HEIGHT = 2976;
  const DEPTH = 164;
  const CORNER = 252;
  const SCALE = 1301; // phone pixels to one unit of the drawing in drawings.js
  const UNIT = 1280 / 896; // phone pixels to one unit of the app
  const DP = 2.1;

  // The canvas reaches past the phone on every side, for its shadow and for what rises from it.
  const REACH = { left: 1.22, right: 1.2, top: 1.2, bottom: 1.12 };

  const INK = '#1D2021';
  const YELLOW = '#F5B400';
  const AMBER = '#8F6200';
  const HOLE = '#949C99';
  const PALE = '#D5DAD8';
  const DIAL = '#F7F9F8';
  const PAPER = '#DCDFDE';

  const TAU = Math.PI * 2;
  const canvas = document.querySelector('#phone');
  const c = canvas.getContext('2d');

  /* ---------- Where things are ---------- */

  let S = 1; // canvas pixels to one phone pixel
  let middle = { x: 0, y: 0 };
  const screenX = (x, y) => middle.x + S * ((60.5 + x * UNIT - 700.5) * COS - (60 + y * UNIT - 1488) * SIN);
  const screenY = (x, y, z) =>
    middle.y + S * (FLAT * ((60.5 + x * UNIT - 700.5) * SIN + (60 + y * UNIT - 1488) * COS) - z * UNIT * UP);

  // Draw on the glass, in units of the app.
  function onGlass(ctx = c) {
    const s = S * UNIT;
    ctx.setTransform(s * COS, s * FLAT * SIN, -s * SIN, s * FLAT * COS, screenX(0, 0), screenY(0, 0, 0));
  }

  // Draw on a sheet hinged to the glass along y = base. Its own y runs down to 0 at the hinge.
  function onSheet(base, angle) {
    const s = S * UNIT;
    const [lying, standing] = [Math.cos(angle), Math.sin(angle)];
    c.setTransform(
      s * COS,
      s * FLAT * SIN,
      -s * SIN * lying,
      s * (FLAT * COS * lying + UP * standing),
      screenX(0, base),
      screenY(0, base, 0),
    );
  }

  /* ---------- Parts of the app ---------- */

  function box(ctx, x, y, width, height, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function disc(ctx, x, y, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }

  function line(ctx, x1, y1, x2, y2, width, colour) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // `y` is the middle of the capitals. The size is in the app's own dp.
  function print(ctx, text, x, y, size = 15, align = 'left', colour = INK) {
    ctx.font = `500 ${size * DP}px "Host Grotesk", Arial, sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y + size * DP * 0.35);
  }

  const number = (value) => (value < 0 ? `−${-value}` : `${value}`);

  // A push key. `down` goes from 0 to 1. A key without a lamp springs back.
  function key(ctx, x, y, width, height, label, down = 0, lamp = true, size = 15) {
    const top = y + (3 + 5 * down) * DP;
    const left = x + DP;
    const across = width - 2 * DP;
    const tall = y + height - 4 * DP - top;
    const face = tall - 5 * (1 - down) * DP;
    box(ctx, left, top, across, tall, 5 * DP, '#7D8582');
    const metal = ctx.createLinearGradient(left, top, left + across, top + face);
    metal.addColorStop(0, '#F6F8F7');
    metal.addColorStop(1, '#B4BAB8');
    box(ctx, left, top, across, face, 5 * DP, metal);
    if (down) {
      ctx.globalAlpha = down;
      box(ctx, left, top, across, face, 5 * DP, '#A9B0AD');
      ctx.globalAlpha = 1;
    }
    if (lamp) box(ctx, x + width / 2 - 12.5 * DP, top + 7 * DP, 25 * DP, 3.5 * DP, 2 * DP, down > 0.5 ? YELLOW : '#8B9390');
    if (label) print(ctx, label, x + width / 2, y + height / 2 + (lamp ? 3 + 5 * down : -1) * DP, size, 'center');
  }

  function keys(ctx, x, y, width, height, labels, chosen, lamp = true, size = 15) {
    box(ctx, x, y, width, height, 9 * DP, INK);
    const each = (width - 6 * DP) / labels.length;
    labels.forEach((label, i) => key(ctx, x + 3 * DP + i * each, y, each, height, label, i === chosen ? 1 : 0, lamp, size));
  }

  const PITCH = 802 / 70;
  const column = (i) => 47 + (i + 0.5) * PITCH;

  function holes(ctx, top, rows, rise) {
    ctx.fillStyle = HOLE;
    ctx.beginPath();
    const radius = Math.min(PITCH, rise) * 0.15;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < 70; i++) {
        const y = top + (r + 0.5) * rise;
        ctx.moveTo(column(i) + radius, y);
        ctx.arc(column(i), y, radius, 0, TAU);
      }
    }
    ctx.fill();
  }

  /* ---------- Radio: a day of signal ---------- */

  const ROWS = 60;
  const RISE = 687 / ROWS;
  const CHART = 817; // the chart's lower edge

  // Smooth values between a few measured ones.
  const curve = (points) => (at) => {
    const next = points.findIndex(([x]) => x >= at);
    if (next < 1) return points.at(next ? -1 : 0)[1];
    const [[x1, y1], [x2, y2]] = [points[next - 1], points[next]];
    return mix(y1, y2, (at - x1) / (x2 - x1));
  };

  const signalAt = curve([
    [0, 30], [3, 27], [5, 28], [7, 34], [9, 42], [11, 42], [13, 38], [14, 37], [16, 42], [18, 46], [19, 46], [21, 41],
    [23, 36], [24, 34], [26, 35], [28, 38], [30, 33], [32, 25], [34, 22], [36, 22], [38, 21], [39, 15], [40, 8], [41, 3],
    [42, 2], [44, 2], [45, 7], [46, 15], [47, 21], [48, 28], [50, 33], [52, 35], [54, 39], [56, 44], [57, 47], [58, 47],
    [60, 42], [62, 38], [63, 37], [65, 41], [66, 42], [68, 39], [69, 44],
  ]);
  const day = Array.from({ length: 70 }, (_, i) => Math.round(signalAt(i)));

  // The same day, softened and joined end to end, so the landscape can roll on for ever.
  const rolling = Array.from({ length: 700 }, (_, i) => {
    let sum = 0;
    for (let k = -12; k <= 12; k++) sum += signalAt((((i + k * 2) / 10) % 70 + 70) % 70 * (69 / 70));
    return sum / 25 / 47;
  });
  const roll = (x) => {
    const at = ((x % 70) + 70) * 10;
    const low = Math.floor(at);
    return mix(rolling[low % 700], rolling[(low + 1) % 700], at - low);
  };

  // How high the landscape is, 0 to 1. Each row is another day: alike, but never the same.
  const land = (i, row, time) =>
    roll(i + time * 5 + 7 * Math.sin(row * 0.075) + row * 0.12) * (0.78 + 0.22 * Math.sin(row * 0.16 + i * 0.05 + 0.6)) +
    0.035 * Math.sin(i * 0.9 + row * 0.5);

  /*
   * The landscape has some 10,000 dots and hides its own far side, which is work for the graphics
   * chip. WebGL draws it on a canvas of its own, which is then copied onto the phone.
   */
  const PEAK = 430;
  const sheet = document.createElement('canvas');
  const gl = sheet.getContext('webgl', { antialias: true });
  const FLOATS = 8; // x, y, depth, radius, red, green, blue, squash
  const grounds = new Float32Array(ROWS * 140 * FLOATS + 2 * ROWS * FLOATS);
  const dots = new Float32Array(16000 * FLOATS);
  const tops = Array.from({ length: ROWS }, () => new Float32Array(70));
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [INK_RGB, YELLOW_RGB, LOW_RGB, HIGH_RGB, SIDE_RGB] = [INK, YELLOW, '#B9C0BD', '#EEF0EF', '#A87C00'].map(rgb);
  let corners = 0;
  let glParts;

  function setUpLandscape() {
    const program = gl.createProgram();
    const add = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    };
    add(
      gl.VERTEX_SHADER,
      `attribute vec4 place;
      attribute vec4 look;
      uniform vec2 size;
      varying vec4 paint;
      varying float radius;
      void main() {
        paint = look;
        radius = place.w;
        gl_Position = vec4(place.x / size.x * 2. - 1., 1. - place.y / size.y * 2., place.z, 1);
        gl_PointSize = 2. * radius + 2.;
      }`,
    );
    add(
      gl.FRAGMENT_SHADER,
      `precision mediump float;
      uniform bool round_;
      varying vec4 paint;
      varying float radius;
      void main() {
        float cover = 1.;
        if (round_) {
          vec2 from = (gl_PointCoord - .5) * (2. * radius + 2.);
          from.y /= paint.a;
          cover = clamp(radius + .5 - length(from), 0., 1.) * min(1., radius * 1.6);
        }
        gl_FragColor = vec4(paint.rgb * cover, cover);
      }`,
    );
    gl.linkProgram(program);
    gl.useProgram(program);
    // Every row is a curtain from its tops down to the glass. One more closes the right side.
    const order = [];
    for (let r = 0; r <= ROWS; r++) {
      const start = r * 140;
      for (let i = 0; i < (r < ROWS ? 69 : ROWS - 1); i++) {
        const a = start + i * 2;
        order.push(a, a + 1, a + 2, a + 1, a + 2, a + 3);
      }
    }
    corners = order.length;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
    const buffers = [grounds, dots].map((data) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      return buffer;
    });
    const [placeAt, lookAt] = ['place', 'look'].map((name) => gl.getAttribLocation(program, name));
    gl.enableVertexAttribArray(placeAt);
    gl.enableVertexAttribArray(lookAt);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const send = (buffer, data) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.vertexAttribPointer(placeAt, 4, gl.FLOAT, false, FLOATS * 4, 0);
      gl.vertexAttribPointer(lookAt, 4, gl.FLOAT, false, FLOATS * 4, 16);
    };
    glParts = {
      size: gl.getUniformLocation(program, 'size'),
      round: gl.getUniformLocation(program, 'round_'),
      sendGrounds: () => send(buffers[0], grounds),
      sendDots: (count) => send(buffers[1], dots.subarray(0, count * FLOATS)),
    };
  }
  setUpLandscape();
  sheet.addEventListener('webglcontextlost', (event) => event.preventDefault());
  sheet.addEventListener('webglcontextrestored', setUpLandscape);

  function put(data, i, x, y, depth, radius, [red, green, blue], squash) {
    i *= FLOATS;
    data[i] = x;
    data[i + 1] = y;
    data[i + 2] = depth;
    data[i + 3] = radius;
    data[i + 4] = red;
    data[i + 5] = green;
    data[i + 6] = blue;
    data[i + 7] = squash;
  }

  function landscape(up, time) {
    const width = canvas.width;
    const height = Math.min(canvas.height, Math.ceil(screenY(column(69), CHART, 0)) + 4);
    if (sheet.width !== width || sheet.height !== height) {
      sheet.width = width;
      sheet.height = height;
    }
    const s = S * UNIT;
    const shade = [0, 0, 0];
    let count = 0;
    for (let r = 0; r < ROWS; r++) {
      const y = CHART - (r + 0.5) * RISE;
      const depth = r / ROWS;
      for (let i = 0; i < 70; i++) {
        const late = ((69 - i) / 69) * 0.3 + (r / ROWS) * 0.25;
        const t = smooth(0, 1, (up - late) / 0.45);
        const level = Math.max(0, land(i, r, time));
        const top = t * (12 + PEAK * level);
        tops[r][i] = top;
        const x = screenX(column(i), y);
        const ground = screenY(column(i), y, 0);
        // Slopes that face the light, on the left, are brighter.
        const slope = i ? (top - tops[r][i - 1]) / RISE : 0;
        const light = clamp(0.35 + 0.5 * level + 0.22 * slope);
        for (let k = 0; k < 3; k++) shade[k] = mix(LOW_RGB[k], HIGH_RGB[k], light);
        put(grounds, (r * 70 + i) * 2, x, ground - top * s * UP, depth, 0, shade, 1);
        put(grounds, (r * 70 + i) * 2 + 1, x, ground, depth, 0, shade, 1);
        const flat = r < day[i] ? 0.39 : 0;
        const radius = s * RISE * mix(flat, 0.13 + 0.27 * level, t);
        const colour = i === 69 ? YELLOW_RGB : INK_RGB;
        put(dots, count++, x, ground - top * s * UP, depth - 0.004, radius, colour, mix(FLAT, 1, t));
        if (i === 69) {
          // The right side of the landscape is now, in yellow.
          put(grounds, (ROWS * 70 + r) * 2, x, ground - top * s * UP, -0.1, 0, SIDE_RGB, 1);
          put(grounds, (ROWS * 70 + r) * 2 + 1, x, ground, -0.1, 0, SIDE_RGB, 1);
          for (let z = RISE / 2; z < top; z += RISE) put(dots, count++, x, ground - z * s * UP, -0.2, s * RISE * 0.36, YELLOW_RGB, 1);
        } else if (!r) {
          // The front is the chart itself, standing up.
          for (let z = RISE / 2; z < top - RISE / 2; z += RISE) put(dots, count++, x, ground - z * s * UP, -0.2, s * RISE * 0.3, INK_RGB, 1);
        }
      }
    }
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true); // or the depths of the last frame would stay
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(glParts.size, width, height);
    gl.uniform1i(glParts.round, 0);
    glParts.sendGrounds();
    gl.drawElements(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0);
    gl.uniform1i(glParts.round, 1);
    gl.depthMask(false);
    glParts.sendDots(count);
    gl.drawArrays(gl.POINTS, 0, count);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(sheet, 0, 0);
  }

  // The dots of the chart leave the glass, a wave of them at a time, and settle back into it.
  function chart(up, time) {
    if (!up || gl.isContextLost()) {
      onGlass();
      for (const [colour, first, last] of [[INK, 0, 69], [YELLOW, 69, 70]]) {
        c.fillStyle = colour;
        c.beginPath();
        for (let i = first; i < last; i++) {
          for (let r = 0; r < day[i]; r++) {
            const y = CHART - (r + 0.5) * RISE;
            c.moveTo(column(i) + RISE * 0.39, y);
            c.arc(column(i), y, RISE * 0.39, 0, TAU);
          }
        }
        c.fill();
      }
      return;
    }

    landscape(up, time);
  }

  /* ---------- Radio: the meter ---------- */

  const METER = { x: 338, y: 903, width: 512, height: 346 };
  const U = METER.width / 218;
  const PIVOT = [METER.x + 112 * U, METER.y + 144 * U];
  const polar = (radius, degrees, [x, y] = PIVOT) => {
    const a = (degrees * Math.PI) / 180;
    return [x + radius * Math.cos(a), y + radius * Math.sin(a)];
  };
  const swing = (value, low, high) => -138 + 96 * clamp((value - low) / (high - low), -0.03, 1.03);

  function meter(ctx) {
    box(ctx, METER.x, METER.y, METER.width, METER.height, 7 * U, '#9AA19F');
    box(ctx, METER.x + 2 * U, METER.y + 2.5 * U, METER.width - 4 * U, METER.height - 4 * U, 5 * U, DIAL);
    for (const [radius, low, high, step, colour] of [[102, -120, -60, 20, INK], [54, -10, 30, 10, AMBER]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1.4 * U;
      ctx.beginPath();
      ctx.arc(...PIVOT, radius * U, (-138 * Math.PI) / 180, (-42 * Math.PI) / 180);
      ctx.stroke();
      for (let value = low; value <= high; value += 5) {
        const major = (value - low) % step === 0;
        const at = swing(value, low, high);
        line(ctx, ...polar(radius * U, at), ...polar((radius + (major ? 8 : 5)) * U, at), (major ? 1.8 : 1) * U, colour);
        if (major) print(ctx, number(value), ...polar((radius + 17) * U, at), (12 * U) / DP, 'center', colour);
      }
    }
    const word = (text, x, y, colour) => print(ctx, text, METER.x + x * U, METER.y + y * U, (12 * U) / DP, 'center', colour);
    word('Signal', 81, 62);
    word('Weak', 24, 88);
    word('Strong', 192, 88);
    word('SNR', 60, 116, AMBER);
  }

  function needles(dbm, snr) {
    line(c, ...PIVOT, ...polar(63 * U, swing(snr, -10, 30)), 4 * U, YELLOW);
    line(c, ...PIVOT, ...polar(109 * U, swing(dbm, -120, -60)), 2.4 * U, INK);
    c.fillStyle = INK;
    c.beginPath();
    c.arc(PIVOT[0], PIVOT[1] + 1.5 * U, 17 * U, Math.PI, TAU);
    c.fill();
  }

  /* ---------- Radio: everything else ---------- */

  function tuner(ctx) {
    ctx.fillStyle = INK;
    ctx.fillRect(0, 1279, 896, 151);
    const at = (mhz) => 47 + (802 * Math.log(mhz / 600)) / Math.log(4000 / 600);
    for (let mhz = 600; mhz <= 4000; mhz += 100) {
      line(ctx, at(mhz), 1279, at(mhz), 1279 + (mhz % 500 ? 8 : 14) * DP, 1.2 * DP, PALE);
    }
    for (const mhz of [800, 2600, 3500]) print(ctx, mhz, at(mhz), 1344, 15, 'center', PALE);
    line(ctx, at(1815), 1279, at(1815), 1279 + 21 * DP, 3 * DP, YELLOW);
    print(ctx, 1815, at(1815), 1344, 15, 'center', YELLOW);
    print(ctx, 'MHz', 47, 1398, 13, 'left', PALE);
    print(ctx, 'Band 3', 448, 1398, 13, 'center', YELLOW);
    print(ctx, 'Cell 47108', 849, 1398, 13, 'right', PALE);
  }

  function knob(ctx) {
    const centre = [669, 1640];
    for (const [text, x, y] of [['Hour', 538, 1553], ['Day', 669, 1481], ['Week', 799, 1553], ['History', 669, 1757]]) {
      print(ctx, text, x, y, 13, 'center');
    }
    for (const turn of [-150, -90, -30]) line(ctx, ...polar(48 * DP, turn, centre), ...polar(55 * DP, turn, centre), 2 * DP, INK);
    ctx.save();
    ctx.shadowColor = 'rgb(20 30 26 / 0.45)';
    ctx.shadowBlur = 26 * S * UNIT;
    ctx.shadowOffsetX = -4 * S * UNIT;
    ctx.shadowOffsetY = 16 * S * UNIT;
    disc(ctx, ...centre, 43 * DP, '#C9CECC');
    ctx.restore();
    const metal = ctx.createLinearGradient(579, 1550, 759, 1730);
    metal.addColorStop(0, '#F6F8F7');
    metal.addColorStop(1, '#B4BAB8');
    disc(ctx, ...centre, 43 * DP, metal);
    disc(ctx, ...centre, 35 * DP, '#DFE3E1');
    ctx.lineCap = 'round';
    line(ctx, ...polar(17 * DP, -90, centre), ...polar(31 * DP, -90, centre), 5 * DP, YELLOW);
    ctx.lineCap = 'butt';
  }

  function radioPage(ctx) {
    holes(ctx, 130, ROWS, RISE);
    print(ctx, '20:23', 47, 858, 13);
    print(ctx, '08:23', 448, 858, 13, 'center');
    print(ctx, 'Now', 849, 858, 13, 'right');
    print(ctx, 'Operator A 4G', 47, 1178);
    meter(ctx);
    tuner(ctx);
    keys(ctx, 47, 1468, 416, 117, ['Signal', 'SNR'], 0, true, 16);
    print(ctx, 'Average', 47, 1631);
    print(ctx, number(-86), 463, 1633, 17, 'right');
    print(ctx, 'Weakest, 10:40', 47, 1691);
    print(ctx, number(-118), 463, 1693, 17, 'right');
    knob(ctx);
  }

  function radio(clock, time) {
    const up = smooth(1.1, 3.1, clock) * (1 - smooth(7.2, 8.6, clock));
    const wander = 1.8 * Math.sin(time * 1.9) + 1.1 * Math.sin(time * 4.3);
    const lively = smooth(1.4, 2.6, clock) * (1 - smooth(7.4, 8.6, clock));
    const dbm = -76 + wander + lively * (6 * Math.sin(time * 2.6) + 3 * Math.sin(time * 5.7));
    const snr = 8.5 + 1.2 * Math.sin(time * 2.3) + lively * (7 * Math.sin(time * 2.2 + 1) + 2 * Math.sin(time * 6.1));
    onGlass();
    const shown = Math.round(dbm);
    print(c, number(shown), 47, 1034, 55);
    print(c, `dBm, ${shown >= -80 ? 'excellent' : 'good'}`, 47, 1129);
    needles(dbm, snr);
    chart(up, time);
  }

  /* ---------- Survey: a walk ---------- */

  const MAP_ROWS = 80;
  const WALL = 330;

  // The walk as evenly spaced steps, each with the signal found there.
  const steps = (() => {
    const points = [
      [8, 68], [9, 58], [17, 52], [28, 54], [36, 48], [34, 38], [24, 33], [14, 27], [15, 16], [26, 10], [38, 14], [46, 22],
      [57, 20], [61, 30], [55, 40], [56, 50], [62, 57],
    ];
    const fine = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [p, q, r, s] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      for (let t = 0; t < 1; t += 0.01) {
        fine.push(
          [0, 1].map(
            (k) =>
              0.5 *
              (2 * q[k] + (r[k] - p[k]) * t + (2 * p[k] - 5 * q[k] + 4 * r[k] - s[k]) * t * t +
                (3 * q[k] - p[k] - 3 * r[k] + s[k]) * t ** 3),
          ),
        );
      }
    }
    const spaced = [fine[0]];
    for (const point of fine) {
      const before = spaced.at(-1);
      if (Math.hypot(point[0] - before[0], point[1] - before[1]) > 0.98) spaced.push(point);
    }
    return spaced.map(([x, y], i) => {
      const t = i / (spaced.length - 1);
      const dead = t > 0.49 && t < 0.57;
      const level = 0.6 + 0.24 * Math.cos(t * 9) + 0.07 * Math.sin(t * 47) - 0.5 * Math.exp(-((t - 0.53) ** 2) / 0.006);
      const at = { x: 47 + (x + 0.5) * PITCH, y: 130 + (y + 0.5) * PITCH, level: dead ? 0 : Math.max(0.08, level) };
      return { ...at, i, near: at.x * SIN + at.y * COS };
    });
  })();
  const walls = [...steps].sort((a, b) => a.near - b.near);

  // Dots of the map close to the walk grow with its signal, and wait for the walk to reach them.
  const trail = (() => {
    const dots = [];
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let i = 0; i < 70; i++) {
        const [x, y] = [column(i), 130 + (r + 0.5) * PITCH];
        let best = { size: 0 };
        for (const step of steps) {
          const distance = Math.hypot(step.x - x, step.y - y) / PITCH;
          const size = step.level && 0.43 * clamp(1.15 - distance / (1 + 2.6 * step.level));
          if (size > best.size) best = { x, y, size, i: step.i };
        }
        if (best.size > 0.15) dots.push(best);
      }
    }
    return dots;
  })();

  function surveyPage(ctx) {
    holes(ctx, 130, MAP_ROWS, PITCH);
    print(ctx, 'Weak', 47, 1086, 13);
    for (let i = 0; i < 9; i++) disc(ctx, 130 + i * 12.6, 1086, (0.9 + i * 0.2) * DP, INK);
    print(ctx, 'Strong', 251, 1086, 13);
    print(ctx, '100 m', 783, 1082, 13, 'center');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(717, 1092);
    ctx.lineTo(717, 1102);
    ctx.lineTo(849, 1102);
    ctx.lineTo(849, 1092);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(0, 1136, 896, 160);
    print(ctx, 'Minutes', 47, 1258, 13, 'left', PALE);
    print(ctx, 'Kilometres', 376, 1258, 13, 'left', PALE);
    print(ctx, 'Readings', 657, 1258, 13, 'left', PALE);
    keys(ctx, 47, 1322, 534, 117, ['Route', 'Floor plan'], 0);
    print(ctx, 'Cell changes', 47, 1484);
    print(ctx, 'Network downgrades', 47, 1544);
    print(ctx, 'Without signal', 47, 1604);
    print(ctx, 'Alarm below', 47, 1696);
    box(ctx, 354, 1645, 227, 101, 9 * DP, INK);
    key(ctx, 360, 1645, 114, 101, number(-110), 0, false, 16);
    key(ctx, 474, 1645, 101, 101, 'On', 1);
    box(ctx, 615, 1322, 235, 276, 9 * DP, INK);
  }

  function drums(text, x) {
    for (const digit of text) {
      if (digit < '0' || digit > '9') {
        print(c, digit, x + 5, 1193, 19, 'center', '#F3F5F4');
        x += 7 * DP;
        continue;
      }
      box(c, x, 1157, 21 * DP, 34 * DP, 3 * DP, '#33383A');
      line(c, x, 1193, x + 21 * DP, 1193, DP, INK);
      print(c, digit, x + 10.5 * DP, 1193, 19, 'center', '#F3F5F4');
      x += 23 * DP;
    }
  }

  function survey(clock) {
    const walked = clamp((clock - 0.5) / 5.6);
    const recording = walked > 0 && walked < 1;
    const at = walked * (steps.length - 1);
    const sink = 1 - smooth(7.4, 8.1, clock);
    const minutes = Math.floor(walked * 1494);

    onGlass();
    const pad = (value) => String(value).padStart(2, '0');
    drums(`${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`, 47);
    drums((walked * 1.53).toFixed(2), 376);
    drums(String(Math.round(walked * 272)).padStart(4, '0'), 657);
    print(c, (walked > 0.22) + (walked > 0.62), 581, 1486, 17, 'right');
    print(c, Number(walked > 0.2), 581, 1546, 17, 'right');
    print(c, `${Math.round(130 * clamp((walked - 0.49) / 0.08))} m`, 581, 1606, 17, 'right');
    key(c, 621, 1322, 222, 276, '', recording ? 1 : 0);
    disc(c, 732, 1435 + (recording ? 10 : 0), 31, recording ? '#9D2A17' : '#7B2A1D');
    disc(c, 732, 1435 + (recording ? 10 : 0), 27, recording ? '#E8472C' : '#A8402F');
    print(c, recording ? 'Stop' : 'Record', 732, 1507 + (recording ? 10 : 0), 15, 'center');

    c.fillStyle = INK;
    c.beginPath();
    for (const dot of trail) {
      const radius = PITCH * dot.size * smooth(0, 4, at - dot.i);
      if (radius < 0.3) continue;
      c.moveTo(dot.x + radius, dot.y);
      c.arc(dot.x, dot.y, radius, 0, TAU);
    }
    c.fill();
    // Without signal: empty rings.
    for (const step of steps) {
      if (step.level || step.i > at) continue;
      disc(c, step.x, step.y, PITCH * 0.52, INK);
      disc(c, step.x, step.y, PITCH * 0.52 - 2.4, PAPER);
    }
    disc(c, steps[0].x, steps[0].y, 7.2 * DP, INK);
    disc(c, steps[0].x, steps[0].y, 4.8 * DP, PAPER);
    const here = steps[Math.round(at)];
    if (recording) {
      const ring = (clock * 1.4) % 1;
      c.globalAlpha = 1 - ring;
      c.lineWidth = 5;
      c.strokeStyle = YELLOW;
      c.beginPath();
      c.arc(here.x, here.y, 24 + 60 * ring, 0, TAU);
      c.stroke();
      c.globalAlpha = 1;
    }
    disc(c, here.x, here.y, 11 * DP, INK);
    disc(c, here.x, here.y, 7 * DP, YELLOW);

    // The wall: at every step a stack of dots as high as the signal was there.
    c.setTransform(1, 0, 0, 1, 0, 0);
    const s = S * UNIT;
    const radius = s * PITCH * 0.36;
    const heightOf = (step) => {
      const since = at - step.i;
      if (since < 0 || !step.level) return 0;
      const spring = 1 - Math.exp(-since * 0.32) * Math.cos(since * 0.42);
      return WALL * step.level * spring * sink;
    };
    for (const step of walls) {
      const height = heightOf(step);
      if (height < 3) continue;
      const x = screenX(step.x, step.y);
      const ground = screenY(step.x, step.y, 0);
      const after = steps[step.i + 1];
      const next = after ? heightOf(after) : 0;
      if (next > 3) {
        const [nextX, nextGround] = [screenX(after.x, after.y), screenY(after.x, after.y, 0)];
        c.fillStyle = 'rgb(222 226 224 / 0.86)';
        c.beginPath();
        c.moveTo(x, ground);
        c.lineTo(x, ground - height * s * UP);
        c.lineTo(nextX, nextGround - next * s * UP);
        c.lineTo(nextX, nextGround);
        c.fill();
      }
      c.fillStyle = at - step.i < 14 && sink === 1 && recording ? YELLOW : INK; // the newest readings
      c.beginPath();
      for (let z = height; z > 0; z -= PITCH * 1.15) {
        const y = ground - z * s * UP;
        const size = z === height ? radius * 1.35 : radius;
        c.moveTo(x + size, y);
        c.arc(x, y, size, 0, TAU);
      }
      c.fill();
    }
  }

  /* ---------- Log: before and after ---------- */

  const BASE = 624;
  const LOW = 494 / ROWS;
  const bars = (points) => Array.from({ length: 70 }, (_, i) => Math.round(curve(points)(i)));
  const before = bars([
    [0, 36], [3, 33], [4, 35], [8, 34], [10, 28], [12, 28], [13, 23], [16, 24], [18, 20], [19, 22], [21, 20], [24, 20],
    [25, 16], [28, 14], [31, 8], [33, 7], [34, 0], [38, 0], [39, 11], [42, 20], [44, 28], [47, 33], [51, 39], [53, 34],
    [56, 31], [57, 30], [59, 32], [62, 30], [64, 24], [65, 26], [67, 22], [69, 23],
  ]);
  const after = bars([
    [0, 44], [4, 45], [5, 42], [7, 42], [8, 45], [9, 42], [11, 41], [13, 36], [16, 36], [18, 33], [24, 33], [26, 31],
    [29, 27], [31, 23], [33, 22], [35, 18], [36, 20], [37, 19], [39, 25], [42, 36], [44, 42], [47, 45], [50, 47],
    [52, 44], [54, 43], [57, 45], [59, 42], [62, 36], [64, 38], [66, 36], [68, 33], [69, 34],
  ]);
  const rain = after.flatMap((top, i) =>
    Array.from({ length: Math.max(0, top - before[i]) }, (_, k) => ({
      i,
      row: before[i] + k,
      start: random() * 0.5 + k * 0.05 + (i / 70) * 0.7,
    })),
  );
  const RAIN_ENDS = Math.max(...rain.map((dot) => dot.start)) + 0.55;

  function small(ctx, heights, y, colour) {
    for (let i = 0; i < 24; i++) {
      const top = heights[Math.round((i * 69) / 23)] / 7;
      for (let r = 0; r < 8; r++) {
        const lit = r < Math.round(top);
        disc(ctx, 677 + i * 7.4, y - r * 7.4, lit ? 3.1 : 1.1, lit ? colour : '#5D6563');
      }
    }
  }

  function logPage(ctx) {
    holes(ctx, 130, ROWS, LOW);
    for (const [text, x, colour] of [['Both', 56, INK], ['Stronger after', 178, YELLOW], ['Weaker after', 420, '#7C8482']]) {
      disc(ctx, x, 661, 10, colour);
      print(ctx, text, x + 21, 661, 13);
    }
    print(ctx, 'dB better', 47, 879);
    const rows = [['Average before', number(-94)], ['Average after', number(-84)], ['No signal before', '8%'], ['No signal after', '0%']];
    rows.forEach(([name, value], i) => {
      print(ctx, name, 420, 717 + i * 56);
      print(ctx, value, 849, 719 + i * 56, 17, 'right');
    });
    keys(ctx, 47, 936, 802, 105, ['CSV', 'KML', 'PDF'], -1, false);
    ctx.fillStyle = INK;
    ctx.fillRect(0, 1066, 896, 312);
    [['New antenna', 'Today', after, YELLOW], ['Old antenna', 'Yesterday', before, '#F3F5F4']].forEach(([name, when, heights, colour], i) => {
      const y = 1108 + i * 119;
      disc(ctx, 63, y + 17, 17, colour);
      print(ctx, name, 107, y, 16, 'left', '#F3F5F4');
      print(ctx, `${when}, 25 min, 1.5 km`, 107, y + 40, 13, 'left', '#A9B1AE');
      small(ctx, heights, y + 43, colour);
    });
    print(ctx, 'Choose two to compare them.', 47, 1331, 13, 'left', '#A9B1AE');
  }

  function log(clock) {
    const angle = (Math.PI / 2) * 0.94 * smooth(0.5, 1.4, clock) * (1 - smooth(5.4, 6.3, clock));
    const since = clock - 1.3;
    let landed = 0;

    onSheet(BASE, angle);
    // Standing, the bars are solid. Part of them stands beyond the phone's edge.
    c.globalAlpha = Math.sin(angle);
    c.fillStyle = '#DADEDC';
    c.beginPath();
    c.moveTo(47, 0);
    before.forEach((top, i) => {
      c.lineTo(47 + i * PITCH, -top * LOW);
      c.lineTo(47 + (i + 1) * PITCH, -top * LOW);
    });
    c.lineTo(849, 0);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = INK;
    c.beginPath();
    for (let i = 0; i < 70; i++) {
      for (let r = 0; r < before[i]; r++) {
        const y = -(r + 0.5) * LOW;
        c.moveTo(column(i) + LOW * 0.4, y);
        c.arc(column(i), y, LOW * 0.4, 0, TAU);
      }
    }
    c.fill();
    c.fillStyle = YELLOW;
    c.beginPath();
    for (const dot of rain) {
      const t = (since - dot.start) / 0.5;
      if (t < 0) continue;
      if (t >= 1) landed++;
      // It falls faster and faster, then bounces once.
      const fall = t < 1 ? 520 * (1 - t * t) : 26 * Math.max(0, (t - 1) * (1.35 - t) * 32);
      const radius = LOW * 0.4 * smooth(0, 0.25, t);
      const y = -(dot.row + 0.5) * LOW - fall;
      c.moveTo(column(dot.i) + radius, y);
      c.arc(column(dot.i), y, radius, 0, TAU);
    }
    c.fill();

    onGlass();
    print(c, `+${Math.round((10 * landed) / rain.length)}`, 47, 782, 60);
  }

  /* ---------- The phone ---------- */

  // One slice of the phone at height z, `inset` pixels inside its outline.
  function outline(ctx, z, inset, radius = CORNER - inset) {
    const [x, y] = [-700.5, -1488];
    ctx.setTransform(
      S * COS, S * FLAT * SIN, -S * SIN, S * FLAT * COS,
      middle.x + S * (x * COS - y * SIN),
      middle.y + S * (FLAT * (x * SIN + y * COS) + (DEPTH - z) * UP),
    );
    ctx.beginPath();
    ctx.roundRect(inset, inset, WIDTH - 2 * inset, HEIGHT - 2 * inset, radius);
  }

  // The shadow on the table. The shape that casts it is far outside the canvas.
  function shadow(ctx) {
    for (const [x, y, blur, strength] of [[-60, 90, 95, 0.5], [-20, 34, 30, 0.5]]) {
      ctx.save();
      outline(ctx, 0, 6);
      const away = ctx.canvas.width * 3;
      const at = ctx.getTransform();
      at.e -= away;
      ctx.setTransform(at);
      ctx.shadowColor = `rgb(4 16 12 / ${strength})`;
      ctx.shadowBlur = blur * S;
      ctx.shadowOffsetX = away + S * (x * COS - y * SIN);
      ctx.shadowOffsetY = S * FLAT * (x * SIN + y * COS);
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.roundRect(6, 6, WIDTH - 12, HEIGHT - 12, CORNER - 6);
      ctx.fill();
      ctx.restore();
    }
  }

  function shell(ctx) {
    // A soft shadow looks the same drawn at a quarter of the size, for a fraction of the work.
    const small = document.createElement('canvas');
    small.width = Math.ceil(canvas.width / 4);
    small.height = Math.ceil(canvas.height / 4);
    const full = { S, middle };
    S /= 4;
    middle = { x: middle.x / 4, y: middle.y / 4 };
    shadow(small.getContext('2d'));
    ({ S, middle } = full);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(small, 0, 0, small.width * 4, small.height * 4);

    // The metal side, one thin slice above the other. Only the rim of a slice is ever seen.
    const slices = Math.ceil(DEPTH * UP * S * 1.5);
    for (let i = 0; i < slices; i++) {
      const z = (DEPTH * i) / (slices - 1);
      const edge = Math.min(z, DEPTH - z);
      const inset = edge < 24 ? 24 - Math.sqrt(Math.max(0, 576 - (24 - edge) ** 2)) : 0;
      const light =
        edge >= 24 ? 70 + 16 * Math.exp(-((z / DEPTH - 0.62) ** 2) / 0.02)
        : z > DEPTH / 2 ? 96 - (26 * edge) / 24
        : 40 + (34 * edge) / 24;
      // The long side, the highlight on the corner, then the darker short side.
      const metal = ctx.createLinearGradient(WIDTH, HEIGHT - 2 * CORNER, WIDTH - 2 * CORNER, HEIGHT);
      for (const [stop, more] of [[0, 2], [0.3, 4], [0.46, 18], [0.58, -6], [0.75, -24], [1, -20]]) {
        metal.addColorStop(stop, `hsl(150 3% ${clamp(light + more, 18, 98)}%)`);
      }
      outline(ctx, z, inset);
      ctx.roundRect(inset + 70, inset + 70, WIDTH - 2 * inset - 140, HEIGHT - 2 * inset - 140, CORNER - 70);
      ctx.fillStyle = metal;
      ctx.fill('evenodd');
      // Power and volume keys.
      if (z > 52 && z < 112) {
        const rim = Math.min(z - 52, 112 - z);
        const less = Math.max(0, 9 - rim);
        const colour = `hsl(150 3% ${rim < 5 ? 34 : z > 84 ? 88 : 72}%)`;
        for (const [y, length] of [[831, 228], [1199, 411]]) {
          box(ctx, WIDTH - 30, y + less, rim < 5 ? 32 : 41, length - 2 * less, 6, colour);
        }
        const round = 30 - Math.sqrt(Math.max(0, 900 - (z - 82) ** 2));
        ctx.fillStyle = '#0b0c0c';
        ctx.fillRect(613 + round, HEIGHT - 6, 175 - 2 * round, 6.6);
      }
      if (z > 66 && z < 98) {
        const round = 16 - Math.sqrt(Math.max(0, 256 - (z - 82) ** 2));
        ctx.fillStyle = '#141616';
        for (const x of [330, 881]) ctx.fillRect(x + round, HEIGHT - 6, 190 - 2 * round, 6.6);
      }
      if (edge > 4) {
        ctx.fillStyle = '#8b908e';
        ctx.fillRect(WIDTH - 8, 503, 8.6, 22);
        ctx.fillRect(WIDTH - 8, 2666, 8.6, 22);
        ctx.fillRect(858, HEIGHT - 8, 22, 8.6);
      }
    }

    // The front: a bright edge, black glass, the screen.
    for (const [inset, colour] of [[0, '#8f9492'], [3, '#eef0ef'], [9, '#c3c7c5'], [20, '#5d6160'], [23, '#1d1f1f'], [28, '#050606']]) {
      outline(ctx, DEPTH, inset);
      ctx.fillStyle = colour;
      ctx.fill();
    }
    onGlass(ctx);
    const body = ctx.createLinearGradient(0, 300, 896, 1700);
    body.addColorStop(0, '#E3E6E4');
    body.addColorStop(1, '#CBD0CE');
    box(ctx, 0, 0, 896, 2000, 134, body);
  }

  function statusBar(ctx) {
    const grey = '#565b5a';
    print(ctx, '8:23', 58, 56, 14, 'left', grey);
    print(ctx, 'LTE', 768, 56, 13, 'right', grey);
    ctx.fillStyle = grey;
    ctx.beginPath();
    ctx.moveTo(804, 44);
    ctx.lineTo(804, 69);
    ctx.lineTo(779, 69);
    ctx.fill();
    box(ctx, 821, 46, 16, 24, 3, grey);
    ctx.fillRect(826, 42, 6, 5);
    disc(ctx, 448, 75, 31.5, '#020303');
    disc(ctx, 448, 75, 9, '#16202c');
    box(ctx, 335, 1970, 226, 8, 4, '#565b5a');
  }

  /* ---------- The show ---------- */

  const NAMES = ['Radio', 'Cells', 'Survey', 'Log'];
  // Each page: its key, what never moves on it, what does, and how many seconds it stays.
  const pages = [
    { key: 0, still: radioPage, play: radio, seconds: 9.2 },
    { key: 2, still: surveyPage, play: survey, seconds: 8.4 },
    { key: 3, still: logPage, play: log, seconds: 6.8 },
  ];
  const LOOP = pages.reduce((sum, page) => sum + page.seconds, 0);
  const CHANGE = 0.22;

  // What never moves is drawn once for each size: first the phone, then each page on top of it.
  let empty;
  function sheetOf(paint) {
    const made = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
    paint(made.getContext('2d'));
    return made;
  }
  function layer(page) {
    empty ||= sheetOf((ctx) => {
      shell(ctx);
      statusBar(ctx);
      box(ctx, 30, 1819, 836, 117, 9 * DP, INK);
    });
    page.layer ||= sheetOf((ctx) => {
      ctx.drawImage(empty, 0, 0);
      onGlass(ctx);
      page.still(ctx);
    });
    return page.layer;
  }

  function show(page, clock, time) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(layer(page), 0, 0);
    page.play(clock, time);
  }

  // Fits the canvas around a phone whose middle is at x, y, `up` pixels to the unit.
  let fitted = '';
  function fit({ x, y, up }) {
    const width = up * (REACH.left + REACH.right);
    const height = up * (REACH.top + REACH.bottom);
    // As many pixels as the screen has, within what a graphics chip draws with ease.
    const ratio = Math.min(devicePixelRatio || 1, 3, Math.sqrt(6e6 / (width * height)));
    canvas.style.transform = `translate(${x - up * REACH.left}px, ${y - up * REACH.top}px)`;
    const state = `${up} ${ratio}`;
    if (state === fitted) return;
    fitted = state;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    S = (up * ratio) / SCALE;
    middle = { x: up * REACH.left * ratio, y: up * (REACH.top - 0.044) * ratio };
    clear();
  }

  function clear() {
    empty = null;
    for (const page of pages) page.layer = null;
  }

  function draw(place, clock, time) {
    fit(place);
    let at = clock % LOOP;
    let index = 0;
    while (at > pages[index].seconds) at -= pages[index++].seconds;
    const page = pages[index];
    const next = pages[(index + 1) % pages.length];
    const left = page.seconds - at;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    show(page, at, time);
    // The next page comes in under the pressed key.
    if (left < CHANGE) {
      c.globalAlpha = 1 - left / CHANGE;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(layer(next), 0, 0);
      c.globalAlpha = 1;
    }
    onGlass();
    const press = smooth(CHANGE + 0.16, CHANGE, left);
    const each = (836 - 6 * DP) / 4;
    NAMES.forEach((name, i) => {
      const down = i === next.key ? press : i === page.key ? 1 - press : 0;
      key(c, 30 + 3 * DP + i * each, 1819, each, 117, name, down);
    });
  }

  // Forget the big still parts while the phone is out of sight.
  function rest() {
    if (!fitted) return;
    clear();
    canvas.width = canvas.height = 1;
    fitted = '';
  }

  // The moment each page is first seen: every one has a big still part to draw.
  const parts = pages.map((_, i) => pages.slice(0, i).reduce((sum, page) => sum + page.seconds, 0.1));

  // Without motion, the still picture is the landscape at its highest.
  return { canvas, still: 4.4, parts, draw, rest, clear };
})();
