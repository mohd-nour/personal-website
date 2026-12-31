/*
 * The story on the two screens, by the clock. The manager sends the invoices of November in
 * Billing, and unit 3 sees on the phone what it owes. The payment is recorded in Collections, and
 * nothing is owed anymore. The Dashboard shows the month. Then it starts again.
 */
import { APP } from './icons.js';
import { DUES, TALL, WIDE, billing, browser, collections, dashboard } from './pages.js';
import { CARD, GREEN, GROUND, INK, INK2, INK3, LINE, across, box, c, clamp, fade, figure, icon, mix, settle, smooth, text, use } from './paint.js';

export const LOOP = 10.6;
const [TO_BILLING, SEND, TO_COLLECTIONS, RECORD, TO_DASHBOARD] = [0.9, 1.9, 4, 5.1, 7.8];
const REACH = 0.62; // how long the pointer takes

// Where the pointer rests, and then where it clicks, and when.
const REST = [640, 420];
const CLICKS = [[TO_BILLING, 96, 252], [SEND, 878, 72], [TO_COLLECTIONS, 108, 285], [RECORD, 1118, 31], [TO_DASHBOARD, 104, 186]];
const STOPS = [...CLICKS, [LOOP, ...REST]];

// 1 while a button is held down.
const pressed = (at, clock) => smooth(at - 0.08, at, clock) * (1 - smooth(at + 0.05, at + 0.22, clock));

function pointer(clock) {
  const next = STOPS.findIndex(([at]) => clock <= at);
  const [at, x, y] = STOPS[next];
  const [, fromX, fromY] = next ? STOPS[next - 1] : [0, ...REST];
  const share = smooth(at - REACH, at - 0.06, clock);
  const bow = Math.sin(share * Math.PI) * 22; // a hand moves in a slight curve
  const press = Math.max(...CLICKS.map(([time]) => pressed(time, clock)));
  c.save();
  c.translate(mix(fromX, x, share), mix(fromY, y, share) + bow);
  c.scale(2 - press * 0.35, 2 - press * 0.35);
  c.fillStyle = '#000';
  c.strokeStyle = '#fff';
  c.lineWidth = 1.5;
  c.lineJoin = 'round';
  const arrow = new Path2D('M0 0V17L4 13.2L6.8 19.4L9.5 18.2L6.8 12.2H12Z');
  c.stroke(arrow);
  c.fill(arrow);
  c.restore();
}

function laptop(context, clock) {
  use(context);
  const over = () => pointer(clock);
  const come = (at) => smooth(at + 0.05, at + 0.25, clock);
  if (clock > TO_DASHBOARD + 0.05) {
    browser('dashboard', come(TO_DASHBOARD), () => dashboard({ grown: settle(TO_DASHBOARD + 0.1, TO_DASHBOARD + 1.2, clock) }), over);
  } else if (clock > TO_COLLECTIONS + 0.05) {
    const at = RECORD + 0.1;
    browser('collections', come(TO_COLLECTIONS), () => collections({
      paid: settle(at, at + 0.9, clock),
      settled: smooth(at, at + 0.4, clock),
      glow: smooth(at, at + 0.25, clock) * (1 - smooth(at + 1.1, at + 2, clock)),
      press: pressed(RECORD, clock),
    }), over);
  } else if (clock > TO_BILLING + 0.05) {
    browser('billing', come(TO_BILLING), () => billing({ sent: smooth(SEND + 0.1, SEND + 0.5, clock), press: pressed(SEND, clock) }), over);
  } else browser('dashboard', 1, () => dashboard({ grown: 1 }), over);
}

/* ---------- The phone: Home ---------- */

function phone(context, clock) {
  use(context);
  const [width, height] = PHONE.size;
  c.fillStyle = GROUND;
  c.fillRect(0, 0, width, height);
  text('9:41', 50, 28, 16, INK, { align: 'center', weight: 600 });
  for (let i = 0; i < 4; i++) box(238 + i * 5, 31.5 - i * 2.4, 3.4, 3.6 + i * 2.4, 1, INK);
  box(264, 22.5, 24, 12, 4, INK);
  box(113, 13, 94, 28, 14, '#000');

  // The top bar: the building, and the bell.
  text('Elm Court', 16, 76, 15);
  icon(APP.bell, 294, 76, 20, INK);
  box(296, 66, 8, 8, 4, GREEN);
  across(0, 102, width);

  // The unit, and what it owes: nothing, then the dues of the month, then nothing again.
  text('Unit 3', 16, 133, 22, INK, { tracking: -0.028 });
  const [bill, pay] = [SEND + 0.35, RECORD + 0.35];
  const owes = smooth(bill, bill + 0.3, clock) * (1 - smooth(pay + 0.8, pay + 1.1, clock));
  const amount = DUES * settle(bill + 0.1, bill + 1, clock) * (1 - settle(pay, pay + 0.8, clock));
  fade(owes * 2 - 1, () => {
    text('You owe', 16, 168, 12, INK2);
    const end = text(figure(amount), 16, 193, 26, INK, { mono: true });
    text('USD', end + 6, 196, 13, INK3, { mono: true });
    text('Due 5 December', 16, 219, 14, INK2);
  });
  fade(1 - owes * 2, () => {
    text('Nothing owed', 16, 173, 22, INK, { tracking: -0.028 });
    text('Last payment 28 November', 16, 199, 14, INK2);
  });
  let y = mix(221, 241, owes);

  const row = (shape, words, meta, dot) => {
    const tall = meta ? 64 : 60;
    box(16, y, width - 32, tall, 6, CARD, LINE);
    icon(APP[shape], 43, y + (meta ? 24 : tall / 2), 20, INK3);
    text(words, 65, y + (meta ? 22 : tall / 2), 14);
    if (meta) text(meta, 65, y + 43, 13, INK3);
    if (dot) box(258, y + tall / 2 - 4, 8, 8, 4, GREEN);
    icon(APP.chevron, 282, y + tall / 2, 20, INK3);
    y += tall + 12;
  };
  row('pin', 'Water off Tuesday', 'Sam Lee · 2 December', true);
  row('bill', 'Full statement');

  // The phone's own tab bar.
  c.fillStyle = CARD;
  c.fillRect(0, 618, width, height);
  across(0, 618, width);
  [['home', 'Home'], ['requests', 'Requests'], ['news', 'News'], ['documents', 'Documents'], ['menu', 'Menu']].forEach(([shape, name], i) => {
    const x = 32 + i * 64;
    icon(APP[shape], x, 638, 23, i ? INK3 : GREEN, 1.75, !i);
    text(name, x, 661, 12, i ? INK3 : GREEN, { align: 'center', tracking: -0.02 });
  });
  box(106, 688, 108, 4.5, 2.5, INK);
}

/* ---------- For the film ---------- */

// `busy` is when something on the screen moves. In between, the last picture is still right.
export const LAPTOP = {
  size: [WIDE, TALL],
  sharp: 1.7,
  busy: [...STOPS.map(([at]) => [at - REACH, at + 0.6]), [RECORD, RECORD + 2.1], [TO_DASHBOARD, TO_DASHBOARD + 1.2]],
  paint: laptop,
};
export const PHONE = { size: [320, 700], sharp: 2.6, busy: [[SEND + 0.3, SEND + 1.4], [RECORD + 0.3, RECORD + 1.5]], paint: phone };
