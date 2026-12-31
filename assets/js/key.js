/*
 * RSA Encoder & Decoder: two people chatting through it.
 *
 * Drawn live on its own canvas, exactly over the dots that draw the same figure. The circle
 * holds every number from 0 to n, the public part of a key. The black lines are the real
 * calculation: locking raises the message to the power 65537 in 17 jumps, and opening takes
 * about 3,000 more and lands where it began. A locked bubble shows the number the calculation
 * has reached. Each message is locked with its reader's key, so for every reply the figure
 * folds into the other person's.
 *
 * Both keys were made for this page and lock nothing else.
 */
const KEY = (() => {
  const E = 65537n;
  // Lina's key and Sam's. Sam writes first, to Lina.
  const KEYS = [
    {
      p: 0xfdf8e91775e74fbc77a31e28044a609e68ad8ad349c4cb03d20e809336dd837c1a34ba37b3fc262a7a38c9936ec698a235549a9bbb0c8a4106ec6a516c8b0a2347f4f70863bd49186970945ed73777f128c0c36ab03f55f83a09fa676c8bc986f5d1f22cc1c272e295ba3887bebbcbb96b53b2d8cb1e7d5af3d3ded4aed5135bn,
      q: 0xe4eb6b0676866497dcbad7ea9851750a09584698e10f15822f13c7a1d838471c0b9221fed11f7a243194de60884b844ba78c2c1e10cee411f5bab23e7200965c0e0482f70c54f92caeadc08705c10d6c45f835c4a16a8bec1ffa7dc3bb1b605f35d7f5656dcfef8f562b20c5c0910e07f5bef933c1c7ef30e4a74f39ca3d0595n,
    },
    {
      p: 0xe5fa355d863b3ef123e4458c8d4bb1212b2e09bee01f7953c5a2061b1b08e696ac2ce2ff25e75bd30e7b4d3285b9beb0efe3847497604cdc1ae9bc4f1964e8c5e69e3d366e658ba6d4cf23849b2ff96eb50f8b8b3e3927f89971fc0ab833195bd33bedb40919a1b09b1e023ae7572217755ea544bf9dd9b868c9a5a4a9b2d4fdn,
      q: 0xedd8c604388b1f68cbf453c6fc0405595311eed7d1a1b132a2c38b8abf5fdca18118c0a1927778751d9c56b3f944c8ea03ca7c26562b0ba631a5ea5085343414c461c0b0383760e978610469e2768be9d29d822c34eab4bcaea38f3c6b1e9f63c5edaba76fe8d8531ac4992cf1a832d606288b793e0f68c864fcbd99bf387201n,
    },
  ];

  const CHAT = ['See you at eight?', 'Make it nine', 'I’ll bring dessert', 'Then come at eight'];

  const LINES = 1000;
  const TAU = Math.PI * 2;
  const PAPER = [0.957, 0.961, 0.957];
  const RED = [0.906, 0.204, 0.29];
  const INK = [0.11, 0.11, 0.11];
  const REACH = 0.88; // half the canvas, on the scale of drawings.js

  // When things happen, in seconds from the start of a message.
  const TYPE = [0.3, 0.8];
  const LOCK = [0.95, 2.1];
  const CLEAR = [2.3, 2.6];
  const CROSS = [2.25, 2.85];
  const OPEN = [2.85, 4.7];
  const LANDED = 5.05;
  const FOLD = [5.7, 6.5];
  const STILL = 2.2; // locked: the picture for anyone who asked for less motion

  const box = document.querySelector('#key');
  const canvas = box.querySelector('canvas');
  const [earlier, bubble] = box.querySelectorAll('p');
  const names = box.querySelectorAll('span');
  const gl = canvas.getContext('webgl', { antialias: false });

  /* ---------- The calculation ---------- */

  // The number that undoes `value` when counting in circles of `size`.
  function inverse(value, size) {
    let [a, b, x, y] = [size, value, 0n, 1n];
    while (b) [a, b, x, y] = [b, a % b, y, x - (a / b) * y];
    return ((x % size) + size) % size;
  }

  // Raises `base` to a power by squaring, and multiplying once more for every 1 in the power.
  function* power(base, exponent, n) {
    let result = base;
    yield result;
    for (const bit of exponent.toString(2).slice(1)) {
      result = (result * result) % n;
      yield result;
      if (bit === '1') {
        result = (result * base) % n;
        yield result;
      }
    }
  }

  // Padding turns a message into a number that looks random, so a random one stands in for it.
  function padded() {
    const bytes = crypto.getRandomValues(new Uint8Array(255));
    return bytes.reduce((number, byte) => number * 256n + BigInt(byte), 0n);
  }

  let turn = -1;
  let walk; // every number of this turn, and its place around the circle
  function begin(next) {
    turn = next;
    const { p, q } = KEYS[turn % KEYS.length];
    const n = p * q;
    const locking = [...power(padded(), E, n)];
    const d = inverse(E, (p - 1n) * (q - 1n));
    walk = { n, numbers: [], places: [], lock: locking.length - 1, rest: power(locking.at(-1), d, n), sent: 0 };
    for (const number of locking) add(number);
    walk.rest.next(); // the locked number is there already
  }

  function add(number) {
    walk.numbers.push(number);
    walk.places.push(Number((number * 1000000n) / walk.n) / 1000000);
  }

  // Opening is thousands of large sums, so they are spread over the frames before it shows.
  function work(milliseconds) {
    const until = performance.now() + milliseconds;
    while (walk.rest && performance.now() < until) {
      for (let i = 0; i < 20; i++) {
        const { value, done } = walk.rest.next();
        if (done) return void (walk.rest = null);
        add(value);
      }
    }
  }

  /* ---------- WebGL ---------- */

  // Both kinds of line are thin rectangles with soft edges.
  const RECTANGLE = `
    uniform float radius, thick, side;
    varying float across, strength;
    vec2 at(float turns, float reach) {
      return radius * reach * vec2(sin(turns * 6.2831853), cos(turns * 6.2831853));
    }
    void place(vec2 a, vec2 b, vec2 corner) {
      vec2 along = normalize(b - a + vec2(1e-4, 0.));
      across = corner.y * (thick * .5 + 1.);
      gl_Position = vec4((mix(a, b, corner.x) + vec2(-along.y, along.x) * across) / side * 2., 0, 1);
    }`;

  const CHORD = `
    attribute vec3 spot; // which chord, which end, which side
    uniform vec4 bends, nextBends; // times, waves, depth, folds
    uniform vec3 lies, nextLies; // swing, phase, turn
    uniform float fold;
    vec2 end(float from, vec4 bend, vec3 lie) {
      return vec2(
        from * bend.x + lie.y + lie.x * sin(from * bend.w * 6.2831853),
        1. - bend.z * (.5 + .5 * cos(from * bend.y * 6.2831853))
      );
    }
    void main() {
      float from = spot.x / ${LINES}.;
      vec2 to = mix(end(from, bends, lies), end(from, nextBends, nextLies), fold);
      float turn = mix(lies.z, nextLies.z, fold);
      strength = 1.;
      place(at(from + turn, 1.), at(to.x + turn, to.y), spot.yz);
    }`;

  const JUMP = `
    attribute vec4 spot; // where from and where to, in turns; which end, which side
    attribute float step;
    uniform float head, trail, rest;
    void main() {
      float age = head - step;
      strength = age <= 0. ? 0. : mix(rest, 1., clamp(1. - age / trail, 0., 1.));
      vec2 a = at(spot.x, 1.);
      place(a, mix(a, at(spot.y, 1.), clamp(age, 0., 1.)), spot.zw);
    }`;

  const LINE_COLOUR = `
    precision mediump float;
    uniform vec4 colour;
    uniform float width;
    varying float across, strength;
    void main() {
      float cover = clamp(width * .5 + .5 - abs(across), 0., 1.) * colour.a * strength;
      gl_FragColor = vec4(colour.rgb * cover, cover);
    }`;

  // Circles, filled or as a ring.
  const ROUND = `
    attribute vec2 corner;
    uniform vec2 middle;
    uniform float outer, side;
    varying vec2 off;
    void main() {
      off = corner * (outer + 1.);
      gl_Position = vec4((middle + off) / side * 2., 0, 1);
    }`;

  const ROUND_COLOUR = `
    precision highp float;
    uniform vec4 colour;
    uniform float size, ring;
    varying vec2 off;
    void main() {
      float from = length(off);
      float cover = clamp(size + .5 - from, 0., 1.) * (ring > 0. ? clamp(from - size + ring + .5, 0., 1.) : 1.) * colour.a;
      gl_FragColor = vec4(colour.rgb * cover, cover);
    }`;

  const CORNERS = [[0, -1], [0, 1], [1, -1], [1, -1], [0, 1], [1, 1]];
  let chords;
  let jumps;
  let rounds;

  function setUp() {
    const build = (vertex, fragment, data, layout) => {
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      // One order of attributes for every program, so none of them has to switch any off.
      gl.bindAttribLocation(program, 0, layout[0][0]);
      gl.linkProgram(program);
      const uniforms = {};
      for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
        const { name } = gl.getActiveUniform(program, i);
        uniforms[name] = gl.getUniformLocation(program, name);
      }
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      const stride = layout.reduce((sum, [, size]) => sum + size, 0) * 4;
      return {
        buffer,
        // Uniforms by name; the number of values in each says what kind it is.
        use(values) {
          gl.useProgram(program);
          for (const [name, value] of Object.entries(values)) {
            const list = [].concat(value);
            gl[`uniform${list.length}fv`](uniforms[name], list);
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          let offset = 0;
          for (const [name, size] of layout) {
            const attribute = gl.getAttribLocation(program, name);
            gl.enableVertexAttribArray(attribute);
            gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, stride, offset);
            offset += size * 4;
          }
        },
        done: () => layout.forEach(([name]) => gl.disableVertexAttribArray(gl.getAttribLocation(program, name))),
      };
    };
    const lines = Array.from({ length: LINES }, (_, i) => CORNERS.map((corner) => [i, ...corner])).flat(2);
    chords = build(RECTANGLE + CHORD, LINE_COLOUR, new Float32Array(lines), [['spot', 3]]);
    // Room for the longest walk: two jumps for each of the 2,048 bits.
    jumps = build(RECTANGLE + JUMP, LINE_COLOUR, new Float32Array(4200 * 30), [['spot', 4], ['step', 1]]);
    rounds = build(ROUND, ROUND_COLOUR, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [['corner', 2]]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (walk) walk.sent = 0;
  }

  // Hands the graphics chip the jumps that were worked out since the last time.
  function sendJumps() {
    const { places, sent } = walk;
    const last = places.length - 1;
    if (sent >= last) return;
    const data = [];
    for (let i = sent; i < last; i++) for (const corner of CORNERS) data.push(places[i], places[i + 1], ...corner, i);
    gl.bindBuffer(gl.ARRAY_BUFFER, jumps.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, sent * 6 * 20, new Float32Array(data));
    walk.sent = last;
  }

  /* ---------- The chat ---------- */

  // The message turns into the number from its middle outwards, and back.
  function scramble(text, number, share) {
    if (!share) return text;
    const digits = number.toString();
    const middle = (text.length - 1) / 2;
    return [...text].map((letter, i) => (Math.abs(i - middle) < share * (middle + 1) ? digits[i] : letter)).join('');
  }

  const shown = new Map();
  document.fonts.ready.then(() => shown.clear()); // the typeface changes how wide text is
  function write(element, text) {
    if (shown.get(element)?.text === text) return shown.get(element);
    element.textContent = text;
    const size = { text, width: element.offsetWidth, height: element.offsetHeight };
    shown.set(element, size);
    return size;
  }

  // Sam's corner is the top left, Lina's the bottom right. `side` goes from 0 to 1 between them.
  let corner;
  function put(element, { width, height }, side, up = 0, size = 1, strength = 1) {
    const x = mix(corner.left, corner.right - width, side);
    const y = mix(corner.top, corner.bottom - height, side) + up;
    element.style.transform = `translate(${x}px, ${y}px) scale(${size})`;
    element.style.transformOrigin = side < 0.5 ? '0 100%' : '100% 100%';
    element.style.opacity = strength;
  }

  function chat(now, at, number) {
    const sender = now % 2;
    const text = CHAT[now % CHAT.length];
    const locked = smooth(...LOCK, at) * (1 - smooth(OPEN[1], LANDED, at));
    const typed = Math.ceil(during(TYPE, at) * text.length);
    const crossed = smooth(...CROSS, at);
    // While someone is about to write, their bubble holds three dots.
    const words = typed ? scramble(text.slice(0, typed), number, locked) : '• • •';
    const size = write(bubble, words);
    const red = smooth(LOCK[1] - 0.3, LOCK[1], at) * (1 - smooth(OPEN[1], LANDED, at));
    bubble.style.background = `rgb(${PAPER.map((value, i) => Math.round(255 * mix(value, RED[i] * 0.94, red))).join(' ')})`;
    bubble.style.color = red > 0.5 ? '#fff' : '#1c1c1c';

    bubble.classList.toggle('lina', sender === 1);
    earlier.classList.toggle('lina', sender === 0);

    // The message before this one stays above or below until the reply has left.
    const gap = size.height + corner.gap;
    const back = now ? 1 - smooth(CROSS[0] - 0.2, CROSS[0] + 0.05, at) : 0;
    const room = smooth(0, 0.2, at);
    const pop = smooth(0.05, 0.25, at);
    if (now) {
      const before = write(earlier, CHAT[(now - 1) % CHAT.length]);
      put(earlier, before, sender, sender ? -gap * room : 0, 1, back);
    } else earlier.style.opacity = 0;
    const under = sender ? 0 : gap * (now ? 1 - crossed : 0);
    put(bubble, size, mix(sender, 1 - sender, crossed), under, mix(0.6, 1, pop), pop);
  }

  /* ---------- Every frame ---------- */

  // Fits the box around a circle whose picture is centred at x, y, `up` pixels to the unit.
  let fitted = '';
  let radius = 0;
  let scale = 1;
  function fit({ x, y, up }) {
    const width = up * REACH * 2;
    const ratio = Math.min(devicePixelRatio || 1, 3, 2400 / width);
    box.style.transform = `translate(${x - width / 2}px, ${y - up * DISC.y - width / 2}px)`;
    const state = `${x} ${up} ${ratio}`;
    if (state === fitted) return;
    fitted = state;
    canvas.width = canvas.height = Math.round(width * ratio);
    box.style.width = `${width}px`;
    // The chat may use the whole width of a phone.
    const letters = clamp(up * 0.052, 13.5, 26);
    box.style.setProperty('--letters', `${letters}px`);
    const across = Math.min(Math.max(up, 185), x - 16);
    const down = up * 0.92 + letters * 0.4;
    const name = letters * 1.5;
    const middle = width / 2;
    corner = { left: middle - across, right: middle + across, top: middle - down + name, bottom: middle + down - name, gap: letters * 0.35 };
    names[0].style.transform = `translate(${corner.left}px, ${middle - down}px)`;
    names[1].style.transform = `translate(${corner.right}px, ${middle + down}px) translate(-100%, -100%)`;
    shown.clear();
    radius = up * DISC.radius * ratio;
    // Lines keep the same weight against the circle on every screen.
    scale = Math.max(ratio * 0.6, radius / 330);
  }

  const during = ([from, to], clock) => clamp((clock - from) / (to - from));

  function draw(place, clock) {
    if (!gl || gl.isContextLost()) return;
    fit(place);
    const now = Math.floor(clock / FOLD[1]);
    const at = clock - now * FOLD[1];
    if (now !== turn) begin(now);
    if (at > TYPE[1]) work(at > OPEN[0] ? 1e9 : 4);

    const { places, numbers, lock } = walk;
    const opened = places.length - 1;
    const opening = at >= OPEN[0];
    const fold = smooth(...FOLD, at);
    const gone = smooth(OPEN[1], LANDED, at);

    // Locking goes jump by jump. Opening starts slowly, storms through and lands slowly.
    const share = during(OPEN, at);
    const eased = share < 0.5 ? 16 * share ** 5 : 1 - 16 * (1 - share) ** 5;
    const locking = during(LOCK, at) * lock;
    const step = Math.floor(locking);
    const head = opening ? lock + eased * (opened - lock) : step + smooth(0, 0.8, locking - step);

    const side = canvas.width;
    gl.viewport(0, 0, side, side);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const round = (where, size, colour, strength = 1, ring = 0) => {
      const middle = where === null ? [0, 0] : [Math.sin(where * TAU) * radius, Math.cos(where * TAU) * radius];
      rounds.use({ middle, outer: size, side, size, ring, colour: [...colour, strength] });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rounds.done();
    };
    round(null, radius * 1.035, PAPER);

    const bends = ({ times, waves, depth, folds }) => [times, waves, depth, folds];
    const lies = ({ swing, phase, turn: lie }) => [swing, phase, lie];
    const shape = SHAPES[now % SHAPES.length];
    const next = SHAPES[(now + 1) % SHAPES.length];
    const thin = 0.85 * scale;
    chords.use({
      radius, side, fold,
      thick: thin,
      width: thin,
      bends: bends(shape),
      lies: lies(shape),
      nextBends: bends(next),
      nextLies: lies(next),
      colour: [...RED, opening ? mix(0.3, 0.42, gone) : 0.42],
    });
    gl.drawArrays(gl.TRIANGLES, 0, LINES * 6);
    chords.done();

    const ink = opening ? 1 - gone : 1 - smooth(...CLEAR, at);
    if (head > 0 && ink > 0) {
      sendJumps();
      const thick = (opening ? 1.5 : 2.4) * scale;
      const first = opening ? lock : 0;
      jumps.use({
        radius, side, thick, head,
        width: thick,
        trail: opening ? 26 : 1e6,
        rest: opening ? 0.022 : 1,
        colour: [...INK, ink],
      });
      gl.drawArrays(gl.TRIANGLES, first * 6, (Math.min(opened, Math.ceil(head)) - first) * 6);
      jumps.done();
    }

    round(null, radius + scale, INK, 1, 2 * scale);
    // The message is a black dot, the locked one a red dot.
    const there = smooth(LOCK[0] - 0.3, LOCK[0], at) * (1 - smooth(FOLD[0], FOLD[0] + 0.3, at));
    const size = 9 * scale;
    round(places[0], size * there, INK, there);
    if (locking === lock) round(places[lock], size, RED, 1 - smooth(...[OPEN[1], LANDED], at));
    if (gone > 0 && gone < 1) round(places[0], size + gone * 60 * scale, INK, 1 - gone, 2.4 * scale);

    chat(now, at, numbers[Math.min(opened, Math.round(head))]);
  }

  // Let go of the canvas while the figure is out of sight.
  function rest() {
    if (!fitted) return;
    canvas.width = canvas.height = 1;
    fitted = '';
    turn = -1;
  }

  if (gl) {
    setUp();
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', setUp);
  }

  return { canvas: box, still: STILL, parts: [0, STILL], draw, rest };
})();
