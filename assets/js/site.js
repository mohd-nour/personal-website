/*
 * The page.
 *
 * One fixed canvas sits behind the text. The page is a row of scenes, and Next, a swipe,
 * the wheel or an arrow key goes from one to another. A scene has a picture, and the dots
 * of the last picture travel into it. The four steps of the career share the ladder.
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
  const backButton = find('#back');
  const nextButton = find('#next');
  const themeColour = find('meta[name="theme-color"]');
  const steps = findAll('.steps > li');
  const skills = findAll('.skills > li');
  const projects = findAll('.projects > li');

  // The chapter each picture belongs to.
  const CHAPTER_OF = [0, 1, 2, 3, 3, 3, 3, 4, 4, 5];
  const FIRST_PROJECT = 3;

  // Every scene: its address, its picture, its name on the Next button, and its step on the ladder.
  const SCENES = [
    ['home', 0, 'Start'],
    ['career', 1, 'Career', 0],
    ['career', 1, 'Degree', 1],
    ['career', 1, 'Certificate', 2],
    ['career', 1, 'Murex', 3],
    ['skills', 2, 'Skills'],
    ['software', 3, 'Strataform'],
    ['qr-classroom', 4, 'QR Classroom'],
    ['cell-analyzer', 5, 'Network Cell Analyzer'],
    ['rsa', 6, 'RSA Encoder & Decoder'],
    ['engineering', 7, 'Solar canopy'],
    ['blower-wheel', 8, 'Blower wheel'],
    ['about', 9, 'About'],
  ].map(([id, picture, name, step]) => ({ id, picture, name, step }));
  const LADDER = 1;

  // Four drawings come to life: desk.js, hall.js, phone.js and key.js draw the real thing over their dots.
  const LIVE = Object.entries({ desk: DESK, hall: HALL, phone: PHONE, key: KEY }).map(([name, scene]) => {
    const at = PICTURES.findIndex((picture) => picture.name === name);
    return { scene, at, picture: PICTURES[at], clock: 0, ready: 0, built: 1 };
  });
  // Two of them are in 3D and have to be fetched and built first. `built` fades them in.
  const SOLID = LIVE.filter(({ scene }) => scene.work);
  for (const live of SOLID) live.built = 0;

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
  // On narrow screens Back and Next have a row of their own under the text.
  const controlsHeight = () => (view.narrow ? find('#controls').offsetHeight + 14 : 0);

  // Heights come from the CSS small viewport, so a phone's address bar never causes a jump.
  function readSize() {
    const width = canvas.clientWidth;
    const height = frames[0].clientHeight;
    if (width === size.width && height === size.height) return false;
    size = { width, height };
    view.narrow = narrowScreen.matches;
    root.classList.toggle('compact', smallScreen.matches && height < 700);
    root.classList.toggle('wide', !view.narrow);
    const sea = PICTURES.at(-1);
    root.style.setProperty('--controls', `${controlsHeight()}px`);
    view.stretch = view.narrow ? 1 : (width * 0.42) / Math.min(height * sea.height, width * sea.width);

    const career = chapters[1];
    const heading = (chapter) => find('h2', chapter).offsetHeight;
    const notesHeight = () => Math.max(...steps.map((step) => find('.notes', step).offsetHeight));
    // On narrow screens the details are as large as the ladder's own space allows.
    let notesSize = clamp(width * 0.058, 20, 30);
    const room = height - MENU() - heading(career) - 330 - controlsHeight();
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
      let scale = Math.min(height * picture.height, width * picture.width);
      // On low windows the ring leaves room for Lina's name above Next.
      if (picture.name === 'key') scale = Math.min(scale, (height - 140) / 1.92);
      // The film stays clear of the menu.
      if (picture.name === 'desk') scale = Math.min(scale, (height - 180) / 1.86);
      // The code in the corner of the class photo stays above Next as well.
      if (picture.name === 'hall') scale = Math.min(scale, (height - 180) / 1.95);
      if (picture.name === 'sea') {
        const y = Math.max(height * picture.y, textHeight.sea + 36 + scale * 0.04);
        return { x: width * picture.x, y, across: scale * view.stretch, up: scale, dot: scale };
      }
      return { x: width * picture.x, y: height * picture.y, across: scale, up: scale, dot: scale };
    }
    const margin = Math.max(20, width * 0.033);
    const top = MENU();
    const free = (text) => height - text - margin - top - controlsHeight();
    if (picture.name === 'sea') {
      // The moon stays below the links, and the sea above Back and Next.
      const room = height - controlsHeight() - 34 - textHeight.sea - 20;
      const scale = clamp(room / 0.67, width * 0.3, width * 0.62);
      const y = Math.max(height * 0.66, textHeight.sea + 20 + scale * 0.67);
      return { x: width * 0.42, y, across: Math.max(scale, width * 0.42), up: scale, dot: width * 0.62 };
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
    // The laptop reaches further to the left than the phone does to the right.
    if (picture.name === 'desk') {
      const scale = Math.min(width * 0.37, space / 1.84);
      return { x: width / 2 + scale * 0.16, y: top + space / 2, across: scale, up: scale, dot: scale, floor: top + space + 14 };
    }
    const scale = Math.min(width * 0.47, space / 2.1);
    return { x: width / 2, y: top + space / 2, across: scale, up: scale, dot: scale };
  }

  // The career and skill labels sit next to the part of the drawing they name.
  function placeLabels() {
    const ladder = place(PICTURES[1]);
    const strands = place(PICTURES[2]);
    const inset = frames[1].offsetLeft;
    const middle = view.narrow ? 13 : find('h3', skills[0]).offsetHeight / 2; // of a label's first line
    const put = (element, x, y) => {
      element.style.left = `${x - inset}px`;
      element.style.top = `${y}px`;
    };
    steps.forEach((step, i) => {
      const x = view.narrow ? 0.27 * ladder.across + 16 : 0.47 * ladder.across + 48;
      put(find('.label', step), ladder.x + x, ladder.y - RUNG_HEIGHTS[i] * ladder.up - middle);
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
      put(skill, strands.x + x, strands.y - STRAND_HEIGHTS[i] * strands.up - middle);
    });
  }

  /* ---------- Text ---------- */

  let textState = '';
  function updateText() {
    const { picture } = SCENES[scene];
    const [leaving, coming] = [CHAPTER_OF[from], CHAPTER_OF[to]];
    // The old text leaves as the dots set off, and the new one arrives a little before them.
    let chapter = coming;
    if (leaving !== coming && progress < 0.3) chapter = -1;
    const step = Math.min(3, Math.floor(view.climb + 0.12));

    const state = `${chapter} ${scene} ${to} ${step}`;
    if (state === textState) return;
    textState = state;

    chapters.forEach((element, i) => element.classList.toggle('away', i !== chapter));
    navLinks.forEach((link, i) => {
      if (i === CHAPTER_OF[picture] - 1) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    steps.forEach((element, i) => {
      element.classList.toggle('reached', i <= step);
      element.classList.toggle('current', i === step);
    });
    // Each chapter keeps one project open: the one on screen, or the closest to it.
    projects.forEach((element, i) => {
      const own = FIRST_PROJECT + i;
      const open = own === clamp(to, CHAPTER_OF.indexOf(CHAPTER_OF[own]), CHAPTER_OF.lastIndexOf(CHAPTER_OF[own]));
      element.classList.toggle('open', open);
      find('button', element).setAttribute('aria-expanded', String(open));
    });
    themeColour.content = PICTURES[picture].ground;
    backButton.classList.toggle('gone', scene === 0);
    nextButton.textContent = scene === SCENES.length - 1 ? 'Start again' : `Next: ${SCENES[scene + 1].name}`;
  }

  /* ---------- Scenes ---------- */

  const TRAVEL = 0.85; // seconds from one picture to the next
  const sceneAt = (hash) => Math.max(0, SCENES.findIndex(({ id }) => `#${id}` === hash));
  let scene = sceneAt(location.hash);
  let from = SCENES[scene].picture;
  let to = from;
  let progress = 1; // how far the dots are on their way
  view.climb = SCENES[scene].step ?? 0;

  function go(next) {
    if (tooSmall.matches || !SCENES[next]) return;
    scene = next;
    if (sceneAt(location.hash) !== sceneAt(`#${SCENES[scene].id}`)) history.replaceState(null, '', `#${SCENES[scene].id}`);
  }

  function travel(elapsed, calm) {
    const { picture, step } = SCENES[scene];
    // Someone in a hurry: finish this trip quickly, then set off to where they want to be.
    if (progress < 1) progress = Math.min(1, progress + (elapsed / TRAVEL) * (to === picture ? 1 : 3.5));
    if (calm) progress = 1;
    if (progress === 1) {
      from = to;
      if (to !== picture) {
        to = picture;
        progress = calm ? 1 : 0;
        if (calm) from = to;
        if (picture === LADDER) view.climb = step;
      }
    }
    if (step === undefined || to !== LADDER) return;
    if (calm || Math.abs(step - view.climb) < 0.002) view.climb = step;
    else view.climb += (step - view.climb) * (1 - Math.exp(-elapsed * 6));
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

  let shownGround = '';
  const start = { x: 0, y: 0, size: 0 };
  const end = { x: 0, y: 0, size: 0 };

  function draw(time) {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.floor(canvas.clientWidth * ratio);
    const height = Math.floor(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const travelling = progress < 1;
    const a = PICTURES[from];
    const b = PICTURES[to];
    const placeA = place(a);
    const placeB = place(b);
    const moveA = a.move || keepStill;
    const moveB = b.move || keepStill;
    const reach = Math.min(size.width, size.height) * 0.13;
    const covered = LIVE.some((live) => shownOf(live) === 1); // no dots may show around the edges

    const count = covered ? 0 : COUNT;

    for (let i = 0; i < count; i++) {
      const dotA = a.sorted[i];
      moveA(dotA, time, start, view);
      let x = placeA.x + start.x * placeA.across;
      let y = placeA.y - start.y * placeA.up;
      let radius = dotA.spare || start.x > placeA.cut ? 0 : start.size * placeA.dot;

      if (travelling) {
        const dotB = b.sorted[i];
        moveB(dotB, time, end, view);
        const t = smooth(0, 1, (progress - delay[i] * 0.3) / 0.7);
        const arc = Math.sin(t * Math.PI);
        const bend = (delay[(i * 13) % COUNT] - 0.5) * 0.5 * arc;
        const dx = placeB.x + end.x * placeB.across - x;
        const dy = placeB.y - end.y * placeB.up - y;
        x += dx * t - dy * bend;
        y += dy * t + dx * bend - arc * size.height * 0.03;
        radius = mix(radius, dotB.spare || end.x > placeB.cut ? 0 : end.size * placeB.dot, t);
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
    const ground = `rgb(${colour.map((value) => Math.round(value * 255)).join(' ')})`;
    if (ground !== shownGround) root.style.setProperty('--ground', (shownGround = ground));
    gl.viewport(0, 0, width, height);
    gl.clearColor(...colour, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(resolution, width, height);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, buffer);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  // The dots settle into the drawing first, then the live one takes over in the same place.
  const shownOf = ({ at, built }) => {
    const there = at === to ? smooth(0.86, 0.98, progress) : at === from ? smooth(0.14, 0.02, progress) : 0;
    return there * smooth(0.93, 1, arrival) * built;
  };

  // Close enough to be next: in the same chapter, or one scene away. The portrait counts too: it
  // stands still, so nobody sees the browser stop to compile what it needs on a first visit.
  const isClose = ({ at }) => {
    const { picture } = SCENES[scene];
    return at === from || at === to || CHAPTER_OF[at] === CHAPTER_OF[picture] || Math.abs(at - picture) === 1 || !picture;
  };

  // The first frame of each part of a live drawing is slow. They are drawn out of sight while a
  // close scene stands still, one at a time, so the dots never wait for them.
  let settled = 0;
  function prepare(now, elapsed) {
    for (const live of SOLID) {
      if (!live.scene.ready()) continue;
      const here = live.at === to;
      if (here && progress > 0.86) live.built = Math.min(1, live.built + elapsed / (live.scene === DESK ? 0.5 : 0.3));
      else live.built = here && live.scene === DESK ? 0 : 1; // the film fades in on every visit
    }
    const { picture, step = view.climb } = SCENES[scene];
    if (progress < 1 || arrival < 1 || view.climb !== step) settled = now;
    if (now - settled < 250) return;
    // The 3D ones are fetched and built while a picture stands still on the way to them: the
    // ladder, or their own dots. Pictures that move would stumble.
    const next = SOLID.filter(({ scene: solid, at }) => !solid.ready() && (picture === LADDER || picture === at));
    if (next.some(({ scene: solid }) => solid.work())) return;
    const live = LIVE.find((each) => isClose(each) && each.built === 1 && !shownOf(each) && each.ready < each.scene.parts.length);
    if (!live) return;
    settled = now - 100;
    live.scene.draw(place(live.picture), live.scene.parts[live.ready++], time);
  }

  function drawLive(live, elapsed) {
    const { scene: drawing, at } = live;
    const shown = shownOf(live);
    drawing.canvas.style.opacity = shown;
    if (!shown) {
      live.clock = 0; // every visit starts from the beginning
      if (!isClose(live)) {
        drawing.rest();
        live.ready = 0;
      }
      return;
    }
    if (shown === 1) live.clock += elapsed;
    // Without motion, each one stands still at its best moment.
    drawing.draw(place(live.picture), reducedMotion.matches ? drawing.still : live.clock, time);
  }

  /* ---------- Every frame ---------- */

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
    if (readSize()) {
      drawn = '';
      for (const live of LIVE) live.ready = 0;
    }

    travel(elapsed, calm);
    updateText();
    prepare(now, elapsed);

    const wanted = pointer.over && !calm ? 1 : 0;
    pointer.force += (wanted - pointer.force) * (1 - Math.exp(-elapsed * 6));
    if (playing && !calm) time += elapsed;

    if (arrival < 1 && loaded) {
      arrive(elapsed);
      drawn = '';
    }

    // Draw when something changed. If only the picture's own movement changed, 60 times a second is enough.
    const moves = PICTURES[to].move || progress < 1 || LIVE.some(({ at }) => at === to);
    const near = pointer.force > 0.002 ? `${pointer.force.toFixed(3)} ${pointer.x} ${pointer.y}` : '';
    const state = `${from} ${to} ${progress} ${view.climb} ${near} ${devicePixelRatio} ${canvas.clientHeight} ${SOLID.map(({ built }) => built)}`;
    const idleFrame = playing && !calm && moves && now - lastDrawn > 15;
    if (state === drawn && !idleFrame) return;
    if (now - lastDrawn < 7) return; // fast screens: more than 120 or so a second looks no smoother
    drawn = state;
    const sinceDrawn = Math.min(0.1, (now - lastDrawn) / 1000);
    lastDrawn = now;
    draw(time);
    for (const live of LIVE) drawLive(live, playing && !calm ? sinceDrawn : 0);
  }

  /* ---------- Controls ---------- */

  pauseButton.addEventListener('click', () => {
    playing = !playing;
    pauseButton.textContent = playing ? 'Pause motion' : 'Play motion';
  });

  const sceneOf = (picture) => SCENES.findIndex((each) => each.picture === picture);
  projects.forEach((project, i) => {
    find('button', project).addEventListener('click', () => go(sceneOf(FIRST_PROJECT + i)));
  });

  backButton.addEventListener('click', () => go(scene - 1));
  nextButton.addEventListener('click', () => go((scene + 1) % SCENES.length));

  findAll('header a').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (tooSmall.matches || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (link.hash !== location.hash) history.pushState(null, '', link.hash);
      go(sceneAt(link.hash));
    });
  });
  addEventListener('popstate', () => go(sceneAt(location.hash)));

  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const onButton = event.target.closest?.('a, button');
    const forward = ['ArrowRight', 'ArrowDown', 'PageDown'].includes(event.key) || (event.key === ' ' && !onButton);
    if (forward) go(scene + 1);
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key)) go(scene - 1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(SCENES.length - 1);
  });

  // One turn of the wheel is one scene. A trackpad keeps sending small turns after the fingers
  // have left it, so its next one counts only after a pause or a clearly stronger push.
  let lastWheel = 0;
  let lastPush = 0;
  let lastStep = 0;
  addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey) return;
      const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      const push = Math.abs(delta);
      const now = event.timeStamp; // when the wheel turned, even if the page was busy
      // A mouse wheel clicks in whole steps, further apart than a trackpad's stream.
      const notch = event.wheelDelta && event.wheelDelta % 120 === 0 && now - lastWheel > 60;
      const fresh = notch || now - lastWheel > 160 || push > lastPush * 1.6 + 8;
      lastWheel = now;
      lastPush = Math.max(push, lastPush * 0.9); // fades, as uneven turns are not new pushes
      if (!fresh || push < 4 || now - lastStep < (notch ? 200 : 600)) return;
      lastStep = now;
      go(scene + Math.sign(delta));
    },
    { passive: true },
  );

  let touch = null;
  addEventListener('touchstart', ({ touches }) => (touch = touches.length === 1 ? touches[0] : null), { passive: true });
  addEventListener('touchend', ({ changedTouches: [finger] }) => {
    if (!touch) return;
    const [dx, dy] = [touch.clientX - finger.clientX, touch.clientY - finger.clientY];
    touch = null;
    const swipe = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(swipe) > 45) go(scene + Math.sign(swipe));
  });

  // Tabbing to a link in a chapter that is out of view brings the chapter with it.
  find('main').addEventListener('focusin', (event) => {
    const chapter = event.target.closest('.chapter');
    if (!chapter.classList.contains('away')) return;
    const project = projects.indexOf(event.target.closest('.projects > li'));
    go(sceneOf(project < 0 ? CHAPTER_OF.indexOf(chapters.indexOf(chapter)) : FIRST_PROJECT + project));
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

  // The loader waits for the typeface, but not for long. The wheel, a tap or a key hurries it.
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
