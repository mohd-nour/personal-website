// Small things the wall is built from.
export const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t = clamp(t)) < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Spring {
  constructor(v = 0, k = 170, c = 20) { this.v = this.to = v; this.d = 0; this.k = k; this.c = c; }
  step(dt) {
    if (calm) return this.v = this.to;
    this.d += ((this.to - this.v) * this.k - this.d * this.c) * dt; return this.v += this.d * dt;
  }
  set(v) { this.v = this.to = v; this.d = 0; }
}

// Rows of true and false for a QR code. Capitals, digits and :/. use the compact kind, so squares stay large on the wall.
export function qr(text) {
  const q = qrcode(0, 'M'); q.addData(text, /^[0-9A-Z $%*+\-./:]*$/.test(text) ? 'Alphanumeric' : 'Byte'); q.make();
  const n = q.getModuleCount(); return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => q.isDark(y, x)));
}

export const blinkAt = (t, i) => { const p = (t * .9 + i * 1.37) % 4.3; return p < .14 ? Math.sin(p / .14 * Math.PI) : 0; };
