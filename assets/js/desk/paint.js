/*
 * How the screens are drawn: the app's colours and typefaces, and the few shapes it is made of.
 * One pixel here is one pixel in the app.
 */
export const SANS = "Geist, 'Host Grotesk', system-ui, sans-serif";
export const MONO = "'Geist Mono', ui-monospace, Menlo, Consolas, monospace";
export const GROUND = '#0d0d0b';
export const TINT = '#161613';
export const CARD = '#1e1e1a';
export const [LINE, LINE2] = ['#353531', '#51514c'];
export const [INK, INK2, INK3] = ['#f3f2ec', '#afaea9', '#9a9994'];
export const [GREEN, AMBER, RED, BLUE, VIOLET] = ['#3fd673', '#e0a341', '#f0857d', '#7ca8ff', '#b39cfb'];
export const wash = (colour) => `${colour}21`; // the app's 13 percent

export const clamp = (v) => Math.min(1, Math.max(0, v));
export const mix = (a, b, share) => a + (b - a) * share;
export const smooth = (from, to, v) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
export const settle = (from, to, v) => 1 - (1 - clamp((v - from) / (to - from))) ** 3; // quick, then gentle

export const figure = (value) => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (value) => `$${figure(value)}`;

/* ---------- Drawing ---------- */

export let c;
export const use = (context) => {
  c = context;
};

export const box = (x, y, width, height, radius, fill, edge) => {
  c.beginPath();
  // A line of one pixel lies inside the box, as in a browser.
  if (edge) c.roundRect(x + 0.5, y + 0.5, width - 1, height - 1, radius);
  else c.roundRect(x, y, width, height, radius);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = 1;
    c.stroke();
  }
};
// `y` is the middle of the line. Gives back where the words end.
export const text = (words, x, y, size, colour = INK, { align = 'left', mono = false, weight = 400, tracking } = {}) => {
  c.font = `${weight} ${size}px ${mono ? MONO : SANS}`;
  c.letterSpacing = `${(tracking ?? (size > 19 ? -0.035 : size > 14 ? -0.012 : 0)) * size}px`;
  c.textAlign = align;
  c.fillStyle = colour;
  c.fillText(words, x, y + size * 0.355);
  return x + c.measureText(words).width;
};
export const fade = (strength, paint) => {
  if (strength <= 0.002) return;
  const before = c.globalAlpha;
  c.globalAlpha = before * Math.min(1, strength);
  paint();
  c.globalAlpha = before;
};
export const across = (x, y, width, colour = LINE) => {
  c.fillStyle = colour;
  c.fillRect(x, y, width, 1);
};
export const icon = (shape, x, y, size, colour, stroke = 1.75, filled = false) => {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  c.strokeStyle = c.fillStyle = colour;
  c.lineWidth = stroke;
  c.lineCap = c.lineJoin = 'round';
  const path = new Path2D(shape);
  if (filled) c.fill(path);
  c.stroke(path);
  c.restore();
};
export const mark = (x, y, size) => {
  c.save();
  c.translate(x, y);
  c.scale(size / 34, size / 34);
  c.strokeStyle = c.fillStyle = INK;
  c.lineWidth = 3.5;
  c.stroke(new Path2D('M17 4A13 13 0 1 0 30 17'));
  c.beginPath();
  c.arc(26.2, 7.8, 4.5, 0, 7);
  c.fill();
  c.restore();
};
