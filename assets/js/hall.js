/*
 * QR Classroom: a class photo that fills up while you watch.
 *
 * Students climb the stairs and sit down, a question goes round, the cards turn over, and
 * the finished photo is the attendance. The hall is the app's own, in 3D: classroom/scene.js
 * draws it, and this file adds the frame, the words and the code. The code is real: scanning
 * it opens the app.
 *
 * The 3D part is larger than the rest of the page, so it is fetched only when its scene is
 * near. Until it is ready, and wherever it cannot run, the dots show the same photo.
 *
 * One unit is the same as for the dots, but y goes down.
 */
const HALL = (() => {
  const canvas = document.querySelector('#hall');
  const c = canvas.getContext('2d');
  const home = document.currentScript.src;
  const REACH = { left: 1.06, right: 1.11, top: 1.4, bottom: 1.12 };
  const { photo, frame, card } = HALL_PLAN;
  const [BLUE, GREEN, INK] = ['#2f9be6', '#12a37a', '#23303f'];

  /* ---------- The story, in seconds ---------- */

  const ASK = 4;
  const TURN = 6.2; // the cards turn over
  const CHEER = 7.4;
  const COUNT = 8.8; // three, two, one
  const FLASH = 9.85;
  const LEAVES = 12.4; // the finished photo is taken away
  const LOOP = 13;
  const STILL = 11;

  /* ---------- The class, from the back row to the front ---------- */

  // name, answer, when they sit down (or nothing, if they are there already), and their looks:
  // hair, its colour, glasses, clothes, their colour, skin, head, eyes, eyebrows, nose, mouth.
  const PEOPLE = [
    ['Ethan', 'C', , [0, 1, 0, 0, 4, 1, 0, 0, 0, 0, 0]],
    ['Zoe', 'C', 1.5, [3, 0, 0, 1, 6, 4, 2, 5, 3, 0, 5]],
    ['Noah', 'B', , [7, 2, 2, 3, 5, 2, 1, 1, 1, 1, 2]],
    ['Lily'],
    ['Ava', 'C', 2.8, [1, 4, 0, 2, 7, 0, 3, 5, 3, 3, 1]],
    ['Mason', 'C', , [5, 0, 0, 1, 2, 5, 0, 0, 2, 2, 0]],
    ['Olivia', 'A', 2.2, [2, 1, 1, 0, 8, 1, 3, 5, 0, 3, 5]],
    ['Sara', 'C', , [4, 3, 0, 0, 0, 2, 3, 5, 0, 0, 1]],
    ['Dylan', 'C', 0.9, [3, 1, 0, 3, 3, 3, 2, 1, 2, 2, 0]],
    ['Chloe', 'B', , [6, 2, 0, 0, 1, 1, 0, 7, 3, 4, 2]],
    ['Emma', 'C', 3.4, [1, 1, 1, 1, 6, 1, 1, 5, 0, 0, 0]],
    ['Tyler', 'C', , [0, 0, 0, 3, 3, 4, 2, 0, 1, 2, 5]],
    ['Hannah', 'C', , [3, 3, 0, 0, 7, 0, 3, 5, 0, 3, 4]],
    ['Jacob', 'C', , [7, 0, 2, 2, 5, 2, 0, 1, 1, 1, 0]],
    ['Grace', 'C', , [2, 0, 0, 1, 9, 2, 1, 5, 3, 0, 3]],
  ].map(([name, answer, seated, looks], i) => {
    const [hair, hc, glasses, wear, coat, tone, head, eyes, brow, nose, mouth] = looks ?? [];
    return {
      name,
      answer,
      seated,
      away: !answer,
      waves: i % 6 === 5,
      votes: 4.45 + ((i * 7) % 15) * 0.09, // everyone takes their own moment
      look: { hair, hc, glasses, wear, coat, tone, head, eyes, brow, nose, mouth },
    };
  });
  const here = PEOPLE.filter((person) => !person.away);
  const right = here.filter((person) => person.answer === 'C').length;

  /* ---------- Fetching and building the hall ---------- */

  let room = null;
  let steps = null;
  let state = 'waiting';

  // One short piece of the work, so that nothing else on the page has to wait for long.
  function work() {
    if (state === 'waiting') {
      state = 'busy';
      if (navigator.connection?.saveData) return; // the dots are enough
      import(new URL('classroom/scene.js', home)).then(({ classroom }) => {
        room = classroom(PEOPLE, { TURN, CHEER, FLASH });
        steps = room.build();
        state = 'building';
      }, () => {});
    } else if (state === 'building') {
      try {
        if (!steps.next().done) return;
        state = 'busy';
        room.compile(320, 252).then(() => (state = 'ready'), () => {});
      } catch {
        state = 'busy'; // no room for another 3D canvas: the dots stay
      }
    }
  }

  /* ---------- Every frame ---------- */

  let unit = 0; // pixels of the canvas in one unit
  let code = null;
  let shot = null; // the hall, as it was at the flash
  let print = null; // the whole photo, on its way out

  const box = (g, x, y, width, height, radius, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(x, y, width, height, radius);
    g.fill();
  };
  const font = (size) => (c.font = `600 ${size}px 'Host Grotesk', system-ui, sans-serif`);
  const write = (text, x, y, align = 'left') => {
    c.textAlign = align;
    c.fillStyle = INK;
    c.fillText(text, x, y);
  };

  function sheet(width, height, paint) {
    const page = document.createElement('canvas');
    page.width = Math.ceil(width);
    page.height = Math.ceil(height);
    paint(page.getContext('2d'));
    return page;
  }

  function paintHall(clock, time) {
    const width = photo.right - photo.left;
    const height = photo.bottom - photo.top;
    const moment = () => room.draw(Math.round(width * unit), Math.round(height * unit), Math.min(clock, FLASH), time);
    let picture;
    if (clock < FLASH) {
      shot = null;
      picture = moment();
    } else {
      // A photo stands still, so it is drawn once.
      if (!shot) {
        const last = moment();
        shot = sheet(last.width, last.height, (g) => g.drawImage(last, 0, 0));
      }
      picture = shot;
    }
    c.drawImage(picture, photo.left, photo.top, width, height);
  }

  // A name tag on everyone who has just sat down.
  function paintNames(clock) {
    for (const { about, seat } of room.students) {
      const since = clock - (about.seated ?? -9);
      const strength = smooth(0, 0.12, since) * (1 - smooth(0.95, 1.2, since));
      if (!strength) continue;
      const letters = 0.06;
      font(letters);
      const width = c.measureText(about.name).width + letters * 1.3;
      const spot = room.spot(seat, 0.5);
      const x = clamp(mix(photo.left, photo.right, spot.x), photo.left + width / 2 + 0.02, photo.right - width / 2 - 0.02);
      const y = mix(photo.top, photo.bottom, spot.y) - 0.02 * smooth(0, 0.16, since);
      c.globalAlpha = strength;
      box(c, x - width / 2, y - letters * 0.82, width, letters * 1.64, letters * 0.82, '#fff');
      write(about.name, x, y + letters * 0.34, 'center');
      c.globalAlpha = 1;
    }
  }

  // The words and the bar under the photo.
  function paintCaption(clock) {
    const arrived = here.filter(({ seated = -9 }) => clock >= seated).length;
    const answered = here.filter(({ votes }) => clock >= votes).length;
    let words = `${arrived} of ${PEOPLE.length} here`;
    let bar = arrived / PEOPLE.length;
    let colour = BLUE;
    if (clock >= ASK && clock < TURN + 0.2) {
      words = 'Worst case of quicksort?';
      bar = answered / here.length;
    } else if (clock >= TURN && clock < COUNT) {
      words = `C is right, ${right} got it`;
      bar = mix(1, right / here.length, smooth(TURN + 0.2, TURN + 0.7, clock));
      colour = GREEN;
    } else if (clock >= COUNT && clock < FLASH) {
      words = `Class photo in ${3 - Math.floor(((clock - COUNT) / (FLASH - COUNT)) * 3)}`;
    } else if (clock >= FLASH) {
      words = `${here.length} of ${PEOPLE.length} here, Lily is away`;
    }
    const left = photo.left + 0.02;
    const width = card.left - left - 0.07;
    let letters = 0.102;
    font(letters);
    font((letters *= Math.min(1, width / c.measureText(words).width)));
    write(words, left, photo.bottom + 0.16);
    const y = photo.bottom + 0.225;
    box(c, left, y, width, 0.042, 0.021, '#dfe7ee');
    box(c, left, y, Math.max(0.042, width * bar), 0.042, 0.021, colour);
  }

  function paintPhoto(clock, time) {
    box(c, frame.left, frame.top, frame.right - frame.left, frame.bottom - frame.top, 0.035, '#fff');
    paintHall(clock, time);
    paintNames(clock);
    const flash = smooth(FLASH - 0.05, FLASH, clock) * (1 - smooth(FLASH + 0.08, FLASH + 0.6, clock));
    if (flash) {
      c.globalAlpha = flash;
      box(c, photo.left, photo.top, photo.right - photo.left, photo.bottom - photo.top, 0, '#fff');
      c.globalAlpha = 1;
    }
    paintCaption(clock);
  }

  // The code, with a line that passes over it each time someone scans it.
  function paintCode(clock) {
    const { left, top, size } = card;
    c.save();
    c.shadowColor = '#0a1c2b55';
    c.shadowBlur = 0.05 * unit;
    c.shadowOffsetY = 0.015 * unit;
    box(c, left, top, size, size, 0.045, '#fff');
    c.restore();
    const x = Math.round((left + size / 2 + REACH.left) * unit) - Math.round(code.width / 2);
    const y = Math.round((top + size / 2 + REACH.top) * unit) - Math.round(code.height / 2);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(code, x, y);
    c.restore();
    for (const { seated } of here) {
      const share = (clock - seated + 0.9) / 0.45;
      if (!(share > 0 && share < 1)) continue;
      c.globalAlpha = Math.sin(share * Math.PI);
      box(c, left + 0.02, top + size * mix(0.06, 0.94, share) - 0.009, size - 0.04, 0.018, 0.009, BLUE);
      c.globalAlpha = 1;
    }
  }

  // Fits the canvas around a photo whose middle is at x, y, `up` pixels to the unit.
  let fitted = '';
  function fit({ x, y, up }) {
    const width = up * (REACH.left + REACH.right);
    const height = up * (REACH.top + REACH.bottom);
    const ratio = Math.min(devicePixelRatio || 1, 3, Math.sqrt(4.5e6 / (width * height)));
    canvas.style.transform = `translate(${Math.round(x - up * REACH.left)}px, ${Math.round(y - up * REACH.top)}px)`;
    const size = `${up} ${ratio}`;
    if (size === fitted) return;
    fitted = size;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${canvas.width / ratio}px`;
    canvas.style.height = `${canvas.height / ratio}px`;
    unit = up * ratio;
    shot = print = null;
    // Whole pixels for every square, so a phone reads the code easily.
    const { size: squares, rows } = HALL_CODE;
    const square = Math.max(1, Math.floor((card.size * 0.87 * unit) / squares));
    code = sheet(square * squares, square * squares, (g) => {
      g.fillStyle = '#12202b';
      rows.forEach((row, y) => row.forEach((on, x) => on && g.fillRect(x * square, y * square, square, square)));
    });
  }

  function wipe() {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(unit, 0, 0, unit, REACH.left * unit, REACH.top * unit);
  }

  function draw(place, time, idle) {
    if (state !== 'ready') return;
    fit(place);
    const clock = time % LOOP;
    wipe();
    if (clock < LEAVES) {
      print = null;
      paintPhoto(clock, idle);
    } else {
      // The finished photo is lifted off, and the next class is already coming in below it.
      if (!print) {
        paintPhoto(LEAVES - 0.01, idle);
        print = sheet(canvas.width, canvas.height, (g) => g.drawImage(canvas, 0, 0));
        wipe();
      }
      paintPhoto(0, idle);
      const share = (clock - LEAVES) / (LOOP - LEAVES);
      c.save();
      c.globalAlpha = 1 - smooth(0.35, 1, share);
      c.translate(0, -0.42 * share * share);
      c.rotate(-0.09 * smooth(0, 1, share));
      c.drawImage(print, -REACH.left, -REACH.top, print.width / unit, print.height / unit);
      c.restore();
    }
    paintCode(clock);
  }

  // Let go of the pictures while the photo is out of sight. The hall itself is kept.
  function rest() {
    if (!fitted) return;
    canvas.width = canvas.height = 1;
    fitted = '';
    code = shot = print = null;
  }

  return { canvas, still: STILL, parts: [0, STILL], draw, rest, work, ready: () => state === 'ready' };
})();
