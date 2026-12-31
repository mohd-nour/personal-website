// Faces are made of parts drawn once here. The hall and the phone both use them, so a person looks the same everywhere.
// Each part sits in a square from -50 to 50, and is a list of [shape, colour, line width]. No width means filled in. 'c' is the colour of the hair.
globalThis.FACE = (() => {
  const I = '#231a20', W = '#ffffff', L = '#3a1218', RED = '#8a2433', PINK = '#f07f86', o = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0z`;
  const eyes = [ // drawn for the right side, and mirrored for the left
    [[o(0, 0, 15, 27), I], [o(-5, -12, 4.5, 6.5), W]],
    [['M-36 5C-28-21 26-24 36 0 28 23-24 25-36 5z', W], [o(1, 1, 18, 19), '#6b4229'], [o(1, 1, 10, 11), I], [o(-5, -7, 5), W], ['M-38 6C-28-23 26-27 39-2', I, 7]],
    [[o(0, 0, 30, 31), W], [o(0, 0, 30, 31), I, 5], [o(-3, 1, 15, 17), I], [o(-8, -6, 5), W]],
    [['M-29 13C-18-17 18-17 29 13', I, 9]],
    [['M-33-8C-14-15 14-15 33-8 31 26-29 27-33-8z', W], ['M-16-12C-6-14 8-14 18-12 23 20-20 20-16-12z', I], [o(-5, -4, 4), W], ['M-37-7C-15-17 15-17 37-8', I, 8]],
    [[o(0, 2, 24, 33), I], [o(0, 13, 17, 18), '#3f7a5c'], [o(0, 6, 11, 14), I], [o(-8, -11, 7, 9), W], [o(8, 17, 4), W], ['M-22-20C-10-37 14-37 25-20l11-8', I, 7]],
    [['M-35 5C-20-17 16-19 36-5 24 17-18 20-35 5z', W], [o(0, 0, 14, 15), I], [o(-5, -5, 4), W], ['M-37 6C-20-20 18-22 40-5', I, 7]],
    [[o(-2, 3, 13, 25), I], [o(-6, -8, 4, 6), W], ['M6-21l17-13M11-11l21-7', I, 6]],
  ];
  const brows = [
    [['M-30 8C-14-10 14-12 32 3', 'c', 11]], [['M-30 2L31-2', 'c', 16]], [['M-31 4C-12-8 12-9 33 0', 'c', 13]], [['M-30 11C-10-18 16-17 35 7', 'c', 6]], [['M-17 3C-8-6 10-6 20 3', 'c', 17]], [['M-31-7C-10-8 14-2 33 11', 'c', 10]],
  ];
  const mouths = [
    [['M-28-6C-16 13 16 13 28-6', L, 7]], [['M-42-8C-24 18 24 18 42-8M-47-12l8 5M47-12l-8 5', L, 6]], [['M-27 5C-6 11 17 5 30-12M33-17l-7 8', L, 7]],
    [['M-27 0C-17-13-6-13 0-7 6-13 17-13 27 0 15 17-15 17-27 0z', '#cf5a66'], ['M-27 0C-10 6 10 6 27 0', L, 4]], [['M-23 1C-8 4 8 4 23 1', L, 8]], [['M-30-9C-12-5 12-5 30-9 26 15-26 15-30-9z', W], ['M-30-9C-12-5 12-5 30-9 26 15-26 15-30-9z', L, 6]],
  ];
  const open = 'M-34-14C-12-9 12-9 34-14 34 34-34 34-34-14z', grin = 'M-44-15C-18-7 18-7 44-15 38 29-38 29-44-15z', side = 'M-29-3C-8 4 17 0 34-17 35 20-9 36-29-3z', teeth = 'M-31-12C-12-8 12-8 31-12 30-6 29-3 28-1-10 3 10 3-28-1-29-3-30-6-31-12z';
  const joys = [
    [[open, RED], [o(0, 17, 15, 8), PINK]], [[grin, W], [grin, L, 6]], [[side, RED], [o(5, 14, 13, 6), PINK]],
    [[open, RED], [teeth, W], [open, '#cf5a66', 8]], [[open, RED], [teeth, W], [o(0, 18, 13, 6), PINK]], [[grin, W], ['M-37 5C-14 11 14 11 37 5', '#c9c3cc', 3], [grin, L, 6]],
  ];
  // The outline of a head: how wide, how tall, and how much the jaw widens or narrows.
  const heads = [[.84, .87, -.05], [.77, .92, -.08], [.82, .87, .09], [.85, .86, -.2]];
  // Where things go on the face, on a head with a radius of .46: across, up, size.
  const spots = { eyes: [.142, .008, .235], brow: [.146, .158, .21], mouth: [0, -.2, .3] };
  const svg = (list, x, y, k, c, flip = 1) => `<g transform="translate(${x} ${y}) scale(${k * flip} ${k})" stroke-linecap="round" stroke-linejoin="round">${list.map(([d, f, w]) => `<path d="${d}" ${w ? `fill="none" stroke="${f === 'c' ? c : f}" stroke-width="${w}"` : `fill="${f === 'c' ? c : f}"`}/>`).join('')}</g>`;
  return { eyes, brows, mouths, joys, heads, spots, svg };
})();
