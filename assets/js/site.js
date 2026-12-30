/*
 * The page.
 *
 * One fixed canvas sits behind the text. Scrolling moves a position along the
 * list of pictures: 0 is the portrait, 1 the ladder, and so on. Between two
 * whole numbers, the same dots are on their way from one picture to the next.
 *
 * The page opens on the loader: the same dots in an even grid. Once everything is
 * here, the grid empties from left to right and its dots form the first picture.
 *
 * Without WebGL or JavaScript, and on screens too short for a picture beside
 * the text, the page is a plain document with the same words.
 */
(() => {
  const root = document.documentElement;
  const find = (selector, from = document) => from.querySelector(selector);
  const findAll = (selector, from = document) => [...from.querySelectorAll(selector)];

  const canvas = find('#stage');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) {
    root.classList.remove('js');
    return;
  }

  const chapters = findAll('.chapter');
  const frames = chapters.map((chapter) => find('.frame', chapter));
  const navLinks = findAll('nav a');
  const pauseButton = find('#pause');
  const themeColour = find('meta[name="theme-color"]');
  const steps = findAll('.steps > li');
  const skills = findAll('.skills > li');
  const projects = findAll('.projects > li');

  // Where each picture after the first begins, and the chapter each one belongs to.
  const starts = [
    'career',
    'skills',
    'software',
    'sensei',
    'cell-analyzer',
    'rsa',
    'engineering',
    'blower-wheel',
    'about',
  ].map((id) => document.getElementById(id));
  const CHAPTER_OF = [0, 1, 2, 3, 3, 3, 3, 4, 4, 5];
  const FIRST_PROJECT = 3;

  // Two drawings come to life: phone.js and key.js draw the real thing over their dots.
  const LIVE = Object.entries({ phone: PHONE, key: KEY }).map(([name, scene]) => {
    const at = PICTURES.findIndex((picture) => picture.name === name);
    return { scene, at, picture: PICTURES[at], clock: 0 };
  });

  const smallScreen = matchMedia('(max-width: 800px)');
  const narrowScreen = matchMedia('(max-width: 800px), (max-aspect-ratio: 19/20)');
  const tooSmall = matchMedia('(orientation: landscape) and (max-height: 500px), (max-width: 340px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const view = { climb: 0, narrow: false, stretch: 1 };
  const pointer = { x: 0, y: 0, over: false, force: 0 };
  let playing = true;

  /* ---------- Dots ---------- */

  const COUNT = Math.max(...PICTURES.map((picture) => picture.dots.length));
  const keepStill = (dot, time, out) => {
    out.x = dot.x;
    out.y = dot.y;
    out.size = dot.size;
  };

  // Every picture gets the same number of dots; the spare ones hide behind others.
  // Sorting them loosely left to right makes them travel in currents instead of a scramble.
  for (const picture of PICTURES) {
    const { dots, move = keepStill } = picture;
    const own = dots.length;
    const all = dots.slice();
    while (all.length < COUNT) all.push({ ...dots[Math.floor(random() * own)], spare: true });
    const at = { x: 0, y: 0, size: 0 };
    picture.sorted = all
      .map((dot) => {
        move(dot, 0, at, view);
        return [at.x + at.y * 0.25 + (random() - 0.5) * 0.35, dot];
      })
      .sort((a, b) => a[0] - b[0])
      .map(([, dot]) => dot);
    picture.rgb = [1, 3, 5].map((i) => parseInt(picture.ground.slice(i, i + 2), 16) / 255);
  }
  const delay = new Float32Array(COUNT).map(random);

  /* ---------- Loader ---------- */

  const ARRIVAL = 1.6; // seconds
  const TEXT_AT = 0.62; // how far into the arrival the text appears
  const firstGround = PICTURES[0].rgb;
  let arrival = root.classList.contains('loading') ? 0 : 1;
  let loaded = false;
  let hurry = false;
  let grid = [];
  let gap = 0;

  // The same grid the loader shows in CSS, sorted like the pictures. Extra dots hide in random cells.
  function layGrid() {
    gap = parseFloat(root.style.getPropertyValue('--gap'));
    const columns = Math.ceil(canvas.clientWidth / gap);
    const rows = Math.ceil(canvas.clientHeight / gap);
    const cells = columns * rows;
    grid = Array.from({ length: COUNT }, (_, i) => {
      const cell = i < cells ? i : Math.floor(random() * cells);
      const column = cell % columns;
      const row = Math.floor(cell / columns);
      const along = (column / columns + (1 - row / rows) * 0.25) / 1.25;
      return { x: (column + 0.5) * gap, y: (row + 0.5) * gap, along, order: along + random() * 0.12, spare: i >= cells };
    }).sort((a, b) => a.order - b.order);
  }

  function arrive(elapsed) {
    if (arrival === 0) root.classList.replace('loading', 'arriving');
    arrival = reducedMotion.matches ? 1 : Math.min(1, arrival + elapsed / (hurry ? ARRIVAL / 4 : ARRIVAL));
    if (arrival > TEXT_AT) root.classList.remove('loading', 'arriving');
    if (arrival === 1) grid = [];
  }

  /* ---------- Layout ---------- */

  const textHeight = {};
  let size = { width: 0, height: 0 };

  const MENU = () => (smallScreen.matches ? 88 : 76);

  // Heights come from the CSS small viewport, so a phone's address bar never causes a jump.
  function readSize() {
    const width = canvas.clientWidth;
    const height = frames[0].clientHeight;
    if (width === size.width && height === size.height) return false;
    size = { width, height };
    view.narrow = narrowScreen.matches;
    root.classList.toggle('compact', smallScreen.matches && height < 620);
    root.classList.toggle('wide', !view.narrow);
    const sea = PICTURES.at(-1);
    view.stretch = view.narrow ? 1 : (width * 0.42) / Math.min(height * sea.height, width * sea.width);

    const career = chapters[1];
    const heading = (chapter) => find('h2', chapter).offsetHeight;
    const notesHeight = () => Math.max(...steps.map((step) => find('.notes', step).offsetHeight));
    // On narrow screens the details are as large as the ladder's own space allows.
    let notesSize = clamp(width * 0.058, 20, 30);
    const room = height - MENU() - heading(career) - 330;
    do career.style.setProperty('--notes-size', `${notesSize}px`);
    while (view.narrow && notesHeight() > room && --notesSize >= 14);
    const notes = notesHeight();
    career.style.setProperty('--notes', `${notes}px`);
    textHeight.portrait = find('.text', chapters[0]).offsetHeight;
    textHeight.ladder = heading(career) + notes + 12;
    textHeight.strands = heading(chapters[2]);
    const about = find('.text', chapters.at(-1));
    textHeight.sea = about.offsetTop + about.offsetHeight;
    // A project's picture leaves room for the names in its chapter and for its own text.
    PICTURES.forEach((picture, i) => {
      const chapter = chapters[CHAPTER_OF[i]];
      const details = findAll('.more', chapter);
      if (!details.length) return;
      const names = details.reduce((sum, more) => sum - more.offsetHeight, find('.projects', chapter).offsetHeight);
      const own = details[i - CHAPTER_OF.indexOf(CHAPTER_OF[i])].firstElementChild.scrollHeight;
      textHeight[picture.name] = heading(chapter) + 20 + names + own;
    });
    placeLabels();
    if (arrival < 1) layGrid();
    return true;
  }

  // The centre and scale of a picture, in pixels. On narrow screens each one
  // gets the height its text leaves free below the menu.
  function place(picture) {
    const { width, height } = size;
    if (!view.narrow) {
      const scale = Math.min(height * picture.height, width * picture.width);
      if (picture.name === 'sea') {
        const y = Math.max(height * picture.y, textHeight.sea + 36 + scale * 0.04);
        return { x: width * picture.x, y, across: scale * view.stretch, up: scale, dot: scale };
      }
      return { x: width * picture.x, y: height * picture.y, across: scale, up: scale, dot: scale };
    }
    const margin = Math.max(20, width * 0.033);
    const top = MENU();
    const free = (text) => height - text - margin - top;
    if (picture.name === 'sea') {
      const scale = width * 0.62;
      // The moon stays below the links.
      const y = Math.max(height * 0.66, textHeight.sea + 24 + scale * 0.67);
      return { x: width * 0.42, y, across: scale, up: scale, dot: scale };
    }
    if (picture.name === 'ladder') {
      const up = Math.max(105, (free(textHeight.ladder) - 64) / 1.72);
      const across = Math.min(width * 0.4, 250);
      return { x: margin + 0.25 * across, y: top + 8 + 0.83 * up, across, up, dot: across * 1.3, cut: 0.26 };
    }
    if (picture.name === 'strands') {
      const across = Math.min(width * 0.31, 250);
      const above = 0.16 * across;
      const up = Math.max(150, (free(textHeight.strands) - 74 - above) / 1.45);
      return { x: 0.55 * across - 5, y: top + above + 0.725 * up, across, up, dot: across * 1.3 };
    }
    const space = free(textHeight[picture.name]) - 22;
    const scale = Math.min(width * 0.47, space / 2.1);
    return { x: width / 2, y: top + space / 2, across: scale, up: scale, dot: scale };
  }

  // The career and skill labels sit next to the part of the drawing they name.
  function placeLabels() {
    const ladder = place(PICTURES[1]);
    const strands = place(PICTURES[2]);
    const inset = frames[1].offsetLeft;
    const put = (element, x, y) => {
      element.style.left = `${x - inset}px`;
      element.style.top = `${y}px`;
    };
    steps.forEach((step, i) => {
      const x = view.narrow ? 0.27 * ladder.across + 16 : 0.47 * ladder.across + 48;
      put(find('.label', step), ladder.x + x, ladder.y - RUNG_HEIGHTS[i] * ladder.up - 13);
    });
    // Wide screens: the details sit between the margin and the rung they belong to, level with it.
    const left = frames[1].offsetLeft + find('.text', chapters[1]).offsetLeft;
    const lowest = find('h2', chapters[1]).offsetTop - 36;
    steps.forEach((step, i) => {
      const notes = find('.notes', step);
      if (view.narrow) return notes.removeAttribute('style');
      notes.style.width = `${ladder.x - 0.4 * ladder.across - 44 - left}px`;
      const level = ladder.y - RUNG_HEIGHTS[i] * ladder.up - notes.offsetHeight / 2;
      notes.style.top = `${Math.max(84, Math.min(level, lowest - notes.offsetHeight))}px`;
    });
    skills.forEach((skill, i) => {
      const x = 0.4 * strands.across + (view.narrow ? 16 : 64);
      put(skill, strands.x + x, strands.y - STRAND_HEIGHTS[i] * strands.up - (view.narrow ? 13 : 16));
    });
  }

  /* ---------- Text ---------- */

  const scrolledTo = () => {
    const screen = canvas.clientHeight;
    return starts.reduce(
      (sum, start) => sum + clamp(1.02 - start.getBoundingClientRect().top / (screen * 0.9)),
      0,
    );
  };

  let textState = '';
  function updateText(target) {
    const picture = Math.round(target);
    const nearest = CHAPTER_OF[picture];
    const first = CHAPTER_OF.indexOf(nearest);
    const last = CHAPTER_OF.lastIndexOf(nearest);
    const chapter = target >= first - 0.07 && target <= last + 0.3 ? nearest : -1;

    const intoCareer = -starts[0].getBoundingClientRect().top / (canvas.clientHeight * 1.35);
    view.climb = clamp(intoCareer) * 3;
    if (reducedMotion.matches) view.climb = Math.round(view.climb);
    const step = Math.min(3, Math.floor(view.climb + 0.12));

    const state = `${chapter} ${picture} ${step}`;
    if (state === textState) return;
    textState = state;

    chapters.forEach((element, i) => element.classList.toggle('away', i !== chapter));
    navLinks.forEach((link, i) => {
      if (i === nearest - 1) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    steps.forEach((element, i) => {
      element.classList.toggle('reached', i <= step);
      element.classList.toggle('current', i === step);
    });
    // Each chapter keeps one project open: the one on screen, or the closest to it.
    projects.forEach((element, i) => {
      const own = FIRST_PROJECT + i;
      const open = own === clamp(picture, CHAPTER_OF.indexOf(CHAPTER_OF[own]), CHAPTER_OF.lastIndexOf(CHAPTER_OF[own]));
      element.classList.toggle('open', open);
      find('button', element).setAttribute('aria-expanded', String(open));
    });
    themeColour.content = PICTURES[picture].ground;
  }

  /* ---------- Drawing ---------- */

  const buffer = new Float32Array(COUNT * 3);
  let resolution;

  function setUpWebGL() {
    const shader = (type, source) => {
      const compiled = gl.createShader(type);
      gl.shaderSource(compiled, source);
      gl.compileShader(compiled);
      return compiled;
    };
    const program = gl.createProgram();
    gl.attachShader(
      program,
      shader(
        gl.VERTEX_SHADER,
        `attribute vec3 dot_;
        uniform vec2 resolution;
        varying float radius;
        void main() {
          radius = dot_.z;
          gl_Position = vec4(dot_.x / resolution.x * 2. - 1., 1. - dot_.y / resolution.y * 2., 0, 1);
          gl_PointSize = 2. * radius + 2.;
        }`,
      ),
    );
    gl.attachShader(
      program,
      shader(
        gl.FRAGMENT_SHADER,
        `precision mediump float;
        varying float radius;
        void main() {
          float fromCentre = length(gl_PointCoord - .5) * (2. * radius + 2.);
          float edge = clamp(radius + .5 - fromCentre, 0., 1.);
          gl_FragColor = vec4(1, 1, 1, edge * min(1., radius * 1.6));
        }`,
      ),
    );
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, buffer.byteLength, gl.DYNAMIC_DRAW);
    const attribute = gl.getAttribLocation(program, 'dot_');
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    resolution = gl.getUniformLocation(program, 'resolution');
  }

  const from = { x: 0, y: 0, size: 0 };
  const to = { x: 0, y: 0, size: 0 };

  function draw(position, time) {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.floor(canvas.clientWidth * ratio);
    const height = Math.floor(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const index = Math.min(Math.floor(position), PICTURES.length - 1);
    const progress = position - index;
    const travelling = progress > 0 && index < PICTURES.length - 1;
    const a = PICTURES[index];
    const b = PICTURES[Math.min(index + 1, PICTURES.length - 1)];
    const placeA = place(a);
    const placeB = place(b);
    const moveA = a.move || keepStill;
    const moveB = b.move || keepStill;
    const reach = Math.min(size.width, size.height) * 0.13;
    const covered = LIVE.some((live) => shownOf(live, position) === 1); // no dots may show around the edges

    const count = covered ? 0 : COUNT;

    for (let i = 0; i < count; i++) {
      const dotA = a.sorted[i];
      moveA(dotA, time, from, view);
      let x = placeA.x + from.x * placeA.across;
      let y = placeA.y - from.y * placeA.up;
      let radius = dotA.spare || from.x > placeA.cut ? 0 : from.size * placeA.dot;

      if (travelling) {
        const dotB = b.sorted[i];
        moveB(dotB, time, to, view);
        const t = smooth(0, 1, (progress - delay[i] * 0.42) / 0.58);
        const arc = Math.sin(t * Math.PI);
        const bend = (delay[(i * 13) % COUNT] - 0.5) * 0.5 * arc;
        const dx = placeB.x + to.x * placeB.across - x;
        const dy = placeB.y - to.y * placeB.up - y;
        x += dx * t - dy * bend;
        y += dy * t + dx * bend - arc * size.height * 0.03;
        radius = mix(radius, dotB.spare || to.x > placeB.cut ? 0 : to.size * placeB.dot, t);
      }

      if (arrival < 1) {
        const cell = grid[i];
        const since = (arrival - (cell.along * 0.8 + delay[i] * 0.2) * 0.55) / 0.45;
        const t = smooth(0, 1, since);
        const swollen = cell.spare ? 0 : gap * mix(0.09, 0.3, smooth(-0.4, 0.1, since));
        const bend = (delay[(i * 13) % COUNT] - 0.5) * 0.35 * Math.sin(t * Math.PI);
        const dx = x - cell.x;
        const dy = y - cell.y;
        x = cell.x + dx * t - dy * bend;
        y = cell.y + dy * t + dx * bend;
        radius = mix(swollen, radius, t);
      }

      if (pointer.force > 0.002) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance < reach) {
          const push = ((1 - distance / reach) ** 2 * reach * 0.38 * pointer.force) / distance;
          x += dx * push;
          y += dy * push;
        }
      }

      buffer[i * 3] = x * ratio;
      buffer[i * 3 + 1] = y * ratio;
      buffer[i * 3 + 2] = radius * ratio;
    }

    const colour = a.rgb.map((value, i) =>
      mix(firstGround[i], mix(value, b.rgb[i], smooth(0.15, 0.85, progress)), smooth(0, 0.7, arrival)),
    );
    root.style.setProperty('--ground', `rgb(${colour.map((value) => Math.round(value * 255)).join(' ')})`);
    gl.viewport(0, 0, width, height);
    gl.clearColor(...colour, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(resolution, width, height);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, buffer);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  // The dots settle into the drawing first, then the live one takes over in the same place.
  const shownOf = ({ at }, position) => smooth(0.14, 0.02, Math.abs(position - at)) * smooth(0.93, 1, arrival);

  function drawLive(live, position, elapsed) {
    const { scene } = live;
    const shown = shownOf(live, position);
    scene.canvas.style.opacity = shown;
    if (!shown) {
      live.clock = 0; // every visit starts from the beginning
      if (Math.abs(position - live.at) > 1) scene.rest();
      return;
    }
    if (shown === 1) live.clock += elapsed;
    // Without motion, each one stands still at its best moment.
    scene.draw(place(live.picture), reducedMotion.matches ? scene.still : live.clock, time);
  }

  /* ---------- Every frame ---------- */

  let position = -1;
  let time = 8;
  let last = 0;
  let lastDrawn = 0;
  let drawn = '';

  function frame(now) {
    requestAnimationFrame(frame);
    const calm = reducedMotion.matches;
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (tooSmall.matches) return;
    if (readSize()) drawn = '';

    const target = scrolledTo();
    updateText(target);
    if (calm) position = Math.round(target);
    else if (position < 0 || Math.abs(target - position) < 0.0015) position = target;
    else position += (target - position) * (1 - Math.exp(-elapsed * 8));

    const wanted = pointer.over && !calm ? 1 : 0;
    pointer.force += (wanted - pointer.force) * (1 - Math.exp(-elapsed * 6));
    if (playing && !calm) time += elapsed;

    if (arrival < 1 && loaded) {
      arrive(elapsed);
      drawn = '';
    }

    // Draw when something changed. If only the picture's own movement changed, 60 times a second is enough.
    const index = Math.floor(position);
    const moves = PICTURES[index].move || position > index;
    const near = pointer.force > 0.002 ? `${pointer.force.toFixed(3)} ${pointer.x} ${pointer.y}` : '';
    const state = `${position} ${view.climb} ${near} ${devicePixelRatio} ${canvas.clientHeight}`;
    const idleFrame = playing && !calm && moves && now - lastDrawn > 15;
    if (state === drawn && !idleFrame) return;
    drawn = state;
    const sinceDrawn = Math.min(0.1, (now - lastDrawn) / 1000);
    lastDrawn = now;
    draw(position, time);
    for (const live of LIVE) drawLive(live, position, playing && !calm ? sinceDrawn : 0);
  }

  /* ---------- Controls ---------- */

  pauseButton.addEventListener('click', () => {
    playing = !playing;
    pauseButton.textContent = playing ? 'Pause motion' : 'Play motion';
  });

  projects.forEach((project, i) => {
    find('button', project).addEventListener('click', () => starts[FIRST_PROJECT - 1 + i].scrollIntoView());
  });

  // Tabbing to a link in a chapter that is out of view brings the chapter with it.
  find('main').addEventListener('focusin', (event) => {
    const chapter = event.target.closest('.chapter');
    if (chapter.classList.contains('away')) chapter.scrollIntoView();
  });

  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.over = true;
  });
  root.addEventListener('pointerleave', () => (pointer.over = false));

  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    setUpWebGL();
    drawn = '';
  });

  // Text heights change once the typeface arrives.
  document.fonts.ready.then(() => {
    size = { width: 0, height: 0 };
    PHONE.clear();
  });

  // The loader waits for the typeface, but not for long. Scrolling, tapping or typing hurries it.
  Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1500))]).then(() => (loaded = true));
  for (const event of ['wheel', 'touchstart', 'keydown']) {
    addEventListener(event, () => (hurry = true), { once: true, passive: true });
  }

  // Turning a phone on its side swaps the drawings for the plain document, and back.
  function chooseLayout() {
    root.classList.toggle('js', !tooSmall.matches);
    size = { width: 0, height: 0 };
    textState = '';
    if (tooSmall.matches) {
      for (const { scene } of LIVE) scene.rest();
      projects.forEach((project) => find('button', project).setAttribute('aria-expanded', 'true'));
    }
  }
  tooSmall.addEventListener('change', chooseLayout);

  chooseLayout();
  setUpWebGL();
  clearTimeout(window.loaderGuard);
  window.onerror = null;
  requestAnimationFrame(frame);
})();
