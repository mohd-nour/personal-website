/*
 * Strataform: a laptop and a phone, both running the app.
 *
 * They are drawn live, in 3D. desk/film.js holds the studio and the camera, desk/devices.js the
 * two devices, desk/screens.js the story on their screens, and desk/pages.js the pages of the app.
 * All of it is fetched only when its scene is near. Until it is ready, and wherever it cannot run,
 * the dots show the same picture.
 *
 * One unit is half the height of the picture, the same as for the dots.
 */
const DESK = (() => {
  const canvas = document.querySelector('#desk');
  const home = document.currentScript.src;
  const PICTURE = PICTURES.find(({ name }) => name === 'desk');
  const LOOP = 10.6;
  const STILL = 0;

  /* ---------- Fetching and building ---------- */

  let film = null;
  let state = 'waiting';

  // The app's own typeface, for its screens.
  const typeface = () =>
    Promise.all(
      [['Geist', 'geist'], ['Geist Mono', 'geist-mono']].map(async ([name, file]) => {
        const face = new FontFace(name, `url(${new URL(`../fonts/${file}.woff2`, home)})`, { weight: '100 900' });
        document.fonts.add(await face.load());
      }),
    ).catch(() => {}); // the page's own typeface is a good second

  // One short piece of the work, so that nothing else on the page has to wait for long.
  function work() {
    if (state === 'waiting') {
      state = 'busy';
      if (navigator.connection?.saveData) return true; // the dots are enough
      Promise.all([import(new URL('desk/film.js', home)), typeface()]).then(([made]) => {
        film = made.film(canvas);
        state = 'building';
      }, () => {});
      return true;
    }
    if (state !== 'building') return false;
    try {
      if (film.step()) state = 'ready';
    } catch {
      state = 'failed'; // no room for another 3D canvas: the dots stay
    }
    return true;
  }

  /* ---------- Every frame ---------- */

  // On phones the picture ends where the text begins: `floor`.
  function draw({ x, y, up, floor }, time) {
    if (state !== 'ready') return;
    const width = document.documentElement.clientWidth;
    const height = Math.round(floor ?? innerHeight);
    canvas.classList.toggle('fades', floor !== undefined);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (width * height)));
    film.draw({ width, height, ratio, x, y, up, ground: PICTURE.ground }, time % LOOP);
  }

  // Let go of the picture while the film is out of sight. The studio itself is kept.
  const rest = () => state === 'ready' && film.rest();

  return { canvas, still: STILL, parts: [0, 1.5, 4.8], draw, rest, work, ready: () => state === 'ready' };
})();
