/*
 * Three pages of Strataform on the laptop: Billing, Collections and the Dashboard. The layout,
 * colours and words are the app's own. The building, its people and its figures are invented.
 */
import { WEB } from './icons.js';
import { AMBER, BLUE, CARD, GREEN, GROUND, INK, INK2, INK3, LINE, LINE2, RED, TINT, VIOLET, across, box, c, fade, icon, mark, mix, money, text, wash } from './paint.js';

export const [WIDE, TALL] = [1216, 790];
export const DUES = 528.52; // what unit 3 pays
const NOTCH = 30;
const HIGH = TALL - NOTCH;
const SIDE = 224;
const [LEFT, WIDTH] = [SIDE + 26, WIDE - SIDE - 52];
const RIGHT = LEFT + WIDTH;
const DARK = '#12110e';

const COSTS = [
  { name: 'Salaries', shape: 'person', cost: 600, colour: '#5b8def', supplier: 'Not applicable', day: 'Not applicable' },
  { name: 'Cleaning', shape: 'cleaning', cost: 240, colour: '#d29a3c', supplier: 'Acme Cleaning', day: 'Nov 14, 2026' },
  { name: 'Electricity', shape: 'meters', cost: 205.3, colour: '#27a35e', supplier: 'City Power', day: 'Nov 20, 2026' },
  { name: 'Maintenance', shape: 'requests', cost: 180, colour: '#c4b5fd', supplier: 'Acme Lifts', day: 'Nov 26, 2026' },
  { name: 'Water', shape: 'water', cost: 96, colour: '#0e9fb3', supplier: 'Blue Wave Water', day: 'Nov 10, 2026' },
];
const TOTAL = 1321.3;
const SHARE = 396.39; // what units 1 and 2 pay
const [OPERATING, RESERVE, CREDIT, PAYABLE] = [941.11, 1900, 120, 600];

/* ---------- Parts ---------- */

const card = (x, y, width, height) => box(x, y, width, height, 6, CARD, LINE);
const cardHead = (words, link, x, y, width, shape) => {
  text(words, x + 18, y + 26, 15);
  const end = x + width - 19;
  text(link, shape ? end - 14 : end, y + 26, 13, INK3, { align: 'right' });
  if (shape) icon(WEB[shape], end - 5, y + 26, 12, INK3, 2);
  across(x + 1, y + 50, width - 2);
};
const tag = (words, x, y, colour, width) => {
  box(x, y - 11, width, 22, 4, wash(colour));
  text(words, x + width / 2, y, 13, colour, { align: 'center' });
};
const tile = (shape, x, y, size, colour) => {
  box(x, y, size, size, 4, wash(colour));
  icon(WEB[shape], x + size / 2, y + size / 2, 16, colour);
};
// `press` goes from 0 to 1 and back while the button is held down.
const button = (words, shape, x, y, width, { filled = false, press = 0, tall = 34 } = {}) => {
  c.save();
  c.translate(x + width / 2, y);
  c.scale(1 - press * 0.06, 1 - press * 0.06);
  if (filled) box(-width / 2, -tall / 2, width, tall, 4, press > 0.4 ? '#cfcdc4' : '#e9e7df');
  else box(-width / 2, -tall / 2, width, tall, 4, CARD, LINE2);
  const size = tall < 30 ? 13 : 14;
  c.font = `400 ${size}px Geist, 'Host Grotesk', system-ui, sans-serif`;
  const long = c.measureText(words).width;
  icon(WEB[shape], -long / 2 - 3, 0, 14, filled ? DARK : INK, 2);
  text(words, -long / 2 + 10, 0, size, filled ? DARK : INK);
  c.restore();
};
const theme = (y) => {
  box(WIDE - 90, y - 17, 70, 34, 6, null, LINE);
  icon(WEB.sun, WIDE - 71, y, 14, INK3);
  box(WIDE - 55, y - 14, 32, 28, 4, CARD, LINE2);
  icon(WEB.moon, WIDE - 39, y, 14, INK);
};
const bar = (title, tall) => {
  c.fillStyle = TINT;
  c.fillRect(SIDE, 0, WIDE - SIDE, tall);
  across(SIDE, tall, WIDE - SIDE);
  text(title, 244, 26, 15);
};
// The words of two states, one after the other.
const either = (share, before, after) => {
  fade(1 - share * 2, before);
  fade(share * 2 - 1, after);
};

/* ---------- Around every page ---------- */

const PLACES = [
  ['Main', 153, [['dashboard', 'Dashboard'], ['units', 'Units & residents'], ['billing', 'Billing'], ['collections', 'Collections'], ['treasury', 'Treasury'], ['payables', 'Payables'], ['levies', 'Levies']]],
  ['Building', 425, [['requests', 'Requests'], ['staff', 'Staff'], ['meters', 'Meters & utilities'], ['announcements', 'Announcements']]],
  ['Resources', 598, [['reports', 'Reports'], ['audit', 'Audit log']]],
];

function sidebar(page) {
  c.fillStyle = TINT;
  c.fillRect(0, 0, SIDE, HIGH);
  c.fillStyle = LINE;
  c.fillRect(SIDE - 1, 0, 1, HIGH);
  mark(16, 16, 18);
  text('Strataform', 42, 25, 20, INK, { weight: 500, tracking: -0.045 });
  box(141, 10, 32, 32, 6, CARD, LINE);
  icon(WEB.bell, 157, 26, 16, INK3);
  icon(WEB.help, 195, 26, 16, INK3);
  across(0, 51, SIDE);
  box(10, 62, 203, 56, 6, CARD, LINE);
  text('Elm Court', 21, 81, 13);
  text('Self managed · USD', 21, 100, 12, INK3);

  c.save();
  c.beginPath();
  c.rect(0, 119, SIDE, HIGH - 109 - 119);
  c.clip();
  for (const [group, y, places] of PLACES) {
    text(group, 12, y, 12, INK3);
    places.forEach(([shape, name], i) => {
      const at = y + 32 + i * 33;
      const here = shape === page;
      if (here) box(8, at - 16, 207, 32, 4, CARD, LINE2);
      icon(WEB[shape], 29, at, 16, here ? INK : INK3);
      text(name, 49, at, 14);
    });
  }
  c.restore();

  across(0, HIGH - 109, SIDE);
  icon(WEB.languages, 19, HIGH - 85, 14, INK3);
  box(34, HIGH - 100, 86, 30, 6, null, LINE);
  box(37, HIGH - 97, 34, 24, 4, CARD, LINE2);
  text('EN', 54, HIGH - 85, 12, INK, { align: 'center' });
  text('العربية', 95, HIGH - 86, 12, INK3, { align: 'center' });
  across(0, HIGH - 62, SIDE);
  box(12, HIGH - 46, 30, 30, 15, CARD);
  text('SL', 27, HIGH - 31, 12, INK, { align: 'center' });
  text('Sam Lee', 50, HIGH - 40, 13);
  text('Admin · President', 50, HIGH - 21, 12, INK3);
  icon(WEB.leave, 197, HIGH - 31, 14, INK3);
}

// `come` fades the page in, and `over` draws on top of everything, in the pixels of the app.
export function browser(page, come, inside, over) {
  c.fillStyle = '#000';
  c.fillRect(0, 0, WIDE, TALL);
  c.save();
  c.translate(0, NOTCH);
  c.fillStyle = GROUND;
  c.fillRect(0, 0, WIDE, HIGH);
  sidebar(page);
  fade(come, inside);
  over();
  c.restore();
  box(WIDE / 2 - 80, -10, 160, 38, 9, '#000'); // the notch
}

/* ---------- Billing ---------- */

// `sent` goes from 0 to 1 when the invoices go out.
export function billing({ sent, press }) {
  bar('Billing', 92);
  box(297, 18, 1, 16, 0, LINE);
  box(312, 10, 69, 31, 4, CARD, LINE2);
  text('Cycles', 346, 26, 14, INK, { align: 'center' });
  text('Budget', 419, 26, 14, INK3, { align: 'center' });
  box(470, 18, 1, 16, 0, LINE);
  box(483, 8, 172, 34, 6, null, LINE);
  icon(WEB.chevronLeft, 500, 25, 14, INK2);
  text('November 2026', 569, 25, 13, INK, { align: 'center' });
  icon(WEB.chevron, 638, 25, 14, LINE2);
  button('Lock November 2026 billing', 'lock', 667, 25, 226);
  button('Export', 'printer', 512, 67, 95);
  button('Open December 2026', 'plus', 615, 67, 187);
  button('Send invoices', 'send', 810, 67, 142, { filled: true, press });
  button('Save changes', 'save', 960, 67, 142);
  theme(67);

  const wide = (WIDTH - 42) / 4;
  const stat = (i, label, shape, colour) => {
    const x = LEFT + i * (wide + 14);
    card(x, 115, wide, 120);
    text(label, x + 18, 144, 13, INK3);
    tile(shape, x + wide - 50, 131, 32, colour);
    return x + 18;
  };
  text(money(TOTAL), stat(0, 'Total monthly cost', 'money', GREEN), 186, 20, INK, { mono: true });
  text('5', stat(1, 'Cost items', 'list', BLUE), 186, 20, INK, { mono: true });
  const units = stat(2, 'Units', 'building', VIOLET);
  text(' / 3', text('3', units, 186, 20, INK, { mono: true }), 187, 14, INK3, { mono: true });
  text('3 occupied · 0 vacant', units, 210, 12, INK2);
  const status = stat(3, 'Status', 'clock', sent > 0.5 ? BLUE : AMBER);
  either(sent, () => {
    text('Issued · not sent', status, 186, 20, AMBER, { tracking: -0.02 });
    text('invoices issued · recording payments', status, 208, 12, INK2);
  }, () => {
    text('Sent', status, 186, 20, BLUE, { tracking: -0.02 });
    text('3 invoices out', status, 208, 12, INK2);
  });

  card(LEFT, 251, WIDTH, 76);
  box(LEFT + WIDTH / 2, 252, 1, 74, 0, LINE);
  tile('money', LEFT + 19, 272, 34, GREEN);
  text('Cash the books opened with', LEFT + 65, 276, 13, INK3);
  text('from treasury', text('$2,120.00', LEFT + 65, 300, 15, INK, { mono: true }) + 6, 301, 12, INK3);
  tile('due', LEFT + WIDTH / 2 + 19, 272, 34, BLUE);
  text('Payment due date', LEFT + WIDTH / 2 + 65, 276, 13, INK3);
  either(sent, () => text('Set when invoices are sent', LEFT + WIDTH / 2 + 65, 300, 15), () => text('Dec 5, 2026', LEFT + WIDTH / 2 + 65, 300, 15));

  icon(WEB.table, LEFT + 7, 359, 14, INK);
  text('Cost items', LEFT + 21, 359, 14);
  icon(WEB.staff, LEFT + 117, 359, 14, INK3);
  text('Per-unit split', LEFT + 131, 359, 14, INK3);
  across(LEFT, 376, WIDTH);
  c.fillStyle = INK;
  c.fillRect(LEFT, 375, 90, 2);

  card(LEFT, 393, WIDTH, 400);
  const columns = [['Cost item', 19], ['Class', 182], ['Amount', 384, 'right'], ['Bill date', 402], ['Supplier', 512], ['Split by', 654]];
  for (const [words, x, align] of columns) text(words, LEFT + x, 412, 13, INK3, { align });
  across(LEFT + 1, 429, WIDTH - 2, LINE2);
  COSTS.forEach(({ name, shape, cost, colour, supplier, day }, i) => {
    const y = 458 + i * 58;
    tile(shape, LEFT + 19, y - 15, 30, colour);
    text(name, LEFT + 57, y, 14);
    text('Operating cost', LEFT + 182, y, 13, INK2);
    text(money(cost), LEFT + 384, y, 14, INK, { align: 'right', mono: true });
    text(day, LEFT + 402, y, 13, INK2);
    text(supplier, LEFT + 512, y, 13, INK2);
    box(LEFT + 654, y - 17, 176, 34, 4, CARD, LINE2);
    text('By shares', LEFT + 663, y, 14);
    icon(WEB.pencil, LEFT + 814, y, 12, INK3);
    icon(WEB.trash, LEFT + WIDTH - 36, y, 14, INK3);
    across(LEFT + 1, y + 29, WIDTH - 2);
  });
}

/* ---------- Collections ---------- */

const PAID = [['Nov 28, 2026', 'REC-2026-0188', 'Jane Doe', DUES], ['Nov 27, 2026', 'REC-2026-0187', 'Sam Lee', SHARE], ['Nov 26, 2026', 'REC-2026-0186', 'Mary Roe', SHARE]];

// `paid` runs the figures, `settled` changes the words, and `glow` lights up what is new.
export function collections({ paid, settled, glow, press }) {
  bar('Collections', 51);
  button('Record payment', 'plus', WIDE - 178, 26, 158, { filled: true, press });

  const wide = (WIDTH - 42) / 4;
  const stat = (i, label, value, note, later = note) => {
    const x = LEFT + i * (wide + 14);
    card(x, 74, wide, 104);
    text(label, x + 17, 101, 13, INK3);
    text(money(value), x + 17, 130, 20, INK, { mono: true });
    either(settled, () => text(note, x + 17, 152, 12, INK2), () => text(later, x + 17, 152, 12, INK2));
  };
  stat(0, 'Owner receivables', DUES * (1 - paid), '1 owner', '0 owners');
  stat(1, 'Owner credit', CREDIT, '1 owner');
  stat(2, 'Received this month', TOTAL - DUES * (1 - paid), '2 payments in November 2026', '3 payments in November 2026');
  stat(3, 'Refunded this month', 0, 'None');

  card(LEFT, 194, WIDTH, 234);
  text('Receivables', LEFT + 18, 220, 15);
  text('Nov 28, 2026 (today)', RIGHT - 19, 219, 13, INK3, { align: 'right' });
  across(LEFT + 1, 244, WIDTH - 2);
  for (const [words, x] of [['Unit', 19], ['Owner', 95], ['Balance today', 330], ['Last payment', 520]]) text(words, LEFT + x, 262, 13, INK3);
  across(LEFT + 1, 280, WIDTH - 2, LINE2);
  fade(glow, () => box(LEFT + 1, 281, WIDTH - 2, 48, 0, '#3fd67333'));
  [['3', 'Jane Doe'], ['2', 'Sam Lee'], ['1', 'Mary Roe']].forEach(([unit, owner], i) => {
    const y = 305 + i * 49;
    const dot = (colour) => box(LEFT + 19, y - 3, 6, 6, 3, colour);
    text(unit, LEFT + 31, y, 14);
    text(owner, LEFT + 95, y, 14, INK2);
    if (i) {
      dot(i === 1 ? INK3 : GREEN);
      text(i === 1 ? 'Settled' : 'Owner credit $120.00', LEFT + 330, y, 14, i === 1 ? INK3 : GREEN);
      text(PAID[i][0], LEFT + 520, y, 13, INK3);
    } else {
      either(settled, () => {
        dot(RED);
        text(`Owes ${money(DUES)}`, LEFT + 330, y, 14, RED);
        text('Oct 30, 2026', LEFT + 520, y, 13, INK3);
      }, () => {
        dot(INK3);
        text('Settled', LEFT + 330, y, 14, INK3);
        text(PAID[0][0], LEFT + 520, y, 13, INK3);
      });
    }
    button('Record payment', 'plus', RIGHT - (i === 2 ? 277 : 153), y, 134, { tall: 28 });
    if (i === 2) button('Refund credit', 'plus', RIGHT - 136, y, 117, { tall: 28 });
    if (i < 2) across(LEFT + 1, y + 24, WIDTH - 2);
  });

  card(LEFT, 444, WIDTH, 340);
  text('Payments and refunds', LEFT + 18, 476, 15);
  text('By day received', RIGHT - 172, 476, 13, INK3, { align: 'right' });
  box(RIGHT - 164, 459, 145, 34, 4, CARD, LINE2);
  text('November 2026', RIGHT - 151, 476, 14);
  across(LEFT + 1, 507, WIDTH - 2);
  const columns = [['Day received', 19], ['Receipt', 151], ['Owner', 293], ['Method', 480], ['Amount', 720, 'right'], ['Status', 921, 'right']];
  for (const [words, x, align] of columns) text(words, LEFT + x, 525, 13, INK3, { align });
  across(LEFT + 1, 543, WIDTH - 2, LINE2);
  // The new receipt pushes the others down.
  const room = settled * 45;
  c.save();
  c.beginPath();
  c.rect(LEFT + 1, 544, WIDTH - 2, HIGH);
  c.clip();
  PAID.forEach(([day, receipt, owner, amount], i) => {
    const y = 567 + (i - 1) * 45 + room;
    fade(i ? 1 : settled, () => {
      if (!i) fade(glow, () => box(LEFT + 1, y - 22, WIDTH - 2, 44, 0, '#3fd67333'));
      text(day, LEFT + 19, y, 13);
      text(receipt, LEFT + 151, y, 13, INK2, { mono: true });
      text(owner, LEFT + 293, y, 14, INK2);
      text(i === 2 ? 'Cash' : 'Bank transfer', LEFT + 480, y, 14, INK2);
      text(money(amount), LEFT + 720, y, 14, INK, { align: 'right', mono: true });
      tag('Received', LEFT + 849, y, GREEN, 72);
      across(LEFT + 1, y + 22, WIDTH - 2);
    });
  });
  c.restore();
}

/* ---------- The dashboard ---------- */

// `grown` goes from 0 to 1 while the figures of the month draw themselves.
export function dashboard({ grown }) {
  bar('Dashboard', 51);
  box(327, 18, 1, 16, 0, LINE);
  tag('Collecting', text('November 2026', 338, 26, 13, INK2) + 10, 26, GREEN, 74);
  theme(26);

  let y = 74;
  card(LEFT, y, WIDTH, 174);
  c.fillStyle = GREEN;
  c.beginPath();
  c.moveTo(LEFT + 25, y + 26);
  c.lineTo(LEFT + 31, y + 30);
  c.lineTo(LEFT + 25, y + 34);
  c.fill();
  text('Nobody owes', LEFT + 37, y + 30, 13, GREEN);
  text('by owners today apart from levies', text('$0.00 owed', LEFT + 25, y + 61, 26) + 7, y + 61, 26, INK3);
  text(money(TOTAL), text('Received this month:', LEFT + 25, y + 89, 14) + 4, y + 89, 14, INK2);
  text('Owner credit', LEFT + 25, y + 121, 13, INK3);
  text(money(CREDIT), LEFT + 25, y + 143, 14, INK2, { mono: true });
  text('Refunded this month', LEFT + 129, y + 121, 13, INK3);
  text('$0.00', LEFT + 129, y + 143, 14, INK2, { mono: true });
  button('Record payment', 'plus', RIGHT - 182, y + 88, 158, { filled: true });

  y += 174 + 15;
  const half = Math.floor((WIDTH - 14) / 2);
  card(LEFT, y, half, 220);
  cardHead('Receivables', 'View all', LEFT, y, half);
  const end = LEFT + half - 19;
  const balance = end - 110 - 12 - 150;
  for (const [words, x, align] of [['Unit', LEFT + 19], ['Owner', LEFT + 95], ['Balance today', balance], ['Last payment', end, 'right']]) text(words, x, y + 68, 13, INK3, { align });
  across(LEFT + 1, y + 86, half - 2, LINE2);
  PAID.forEach(([day, , owner], i) => {
    const at = y + 108 + i * 44.5;
    text(`${3 - i}`, LEFT + 19, at, 14);
    text(owner, LEFT + 95, at, 14, INK2);
    text(i < 2 ? 'Settled' : 'Owner credit $120.00', balance, at, 14, i < 2 ? INK3 : GREEN);
    text(day, end, at, 13, INK3, { align: 'right' });
    if (i < 2) across(LEFT + 1, y + 130 + i * 44, half - 2);
  });

  const right = RIGHT - half;
  card(right, y, half, 220);
  cardHead('Expenses', 'Add', right, y, half, 'plus');
  let from = 0;
  c.lineWidth = 11.5;
  c.lineCap = 'butt';
  COSTS.forEach(({ name, cost, colour }, i) => {
    const to = from + (cost / TOTAL) * Math.PI * 2;
    const shown = Math.min(to - 0.043, grown * Math.PI * 2);
    if (shown > from) {
      c.strokeStyle = colour;
      c.beginPath();
      c.arc(right + 79, y + 135, 47.8, from - Math.PI / 2, shown - Math.PI / 2);
      c.stroke();
    }
    from = to;
    const at = y + 79 + i * 28;
    box(right + 163, at - 4, 8, 8, 2, colour);
    text(name, right + 179, at, 13);
    text(`${Math.round((cost / TOTAL) * 100)}%`, right + half - 78, at, 12, INK3, { align: 'right', mono: true });
    text(money(cost), right + half - 17, at, 13, INK, { align: 'right', mono: true });
  });
  text(money(TOTAL), right + 79, y + 135, 14, INK, { align: 'center', mono: true });

  y += 220 + 14;
  card(LEFT, y, WIDTH, 205);
  const cash = OPERATING + RESERVE + CREDIT;
  const inner = [LEFT + 19, RIGHT - 19];
  text('Cash', inner[0], y + 27, 13, INK3);
  text(money(mix(cash - DUES, cash, grown)), inner[0], y + 56, 26, INK, { mono: true });
  text('Net assets', inner[1], y + 35, 13, INK3, { align: 'right' });
  text(money(OPERATING + RESERVE - PAYABLE), inner[1], y + 60, 20, GREEN, { align: 'right', mono: true });
  across(LEFT + 1, y + 87, WIDTH - 2);
  let x = inner[0];
  let key = inner[0];
  for (const [name, value, colour] of [['Operating fund', OPERATING, GREEN], ['Reserve fund', RESERVE, BLUE], ['Owner credit', CREDIT, VIOLET]]) {
    const long = ((inner[1] - inner[0]) * value * grown) / cash;
    if (long > 3) box(x, y + 104, long - 2, 10, 2, colour);
    x += long;
    box(key, y + 132, 8, 8, 2, colour);
    key = text(name, key + 14, y + 136, 13, INK3) + 6;
    key = text(money(value), key, y + 136, 13, INK, { mono: true }) + 28;
  }
  across(LEFT + 1, y + 161, WIDTH - 2);
  text('$0.00', text('Receivables', inner[0], y + 184, 14, INK3) + 8, y + 184, 14, INK, { mono: true });
  text('Treasury', inner[1] - 14, y + 184, 13, INK3, { align: 'right' });
  icon(WEB.arrow, inner[1] - 5, y + 184, 12, INK3, 2);

  // The next row, as far as the window shows it.
  y += 205 + 15;
  const wide = Math.round((WIDTH * 2) / 3);
  card(LEFT, y, wide, 200);
  cardHead('Recent activity', 'View all', LEFT, y, wide, 'arrow');
  card(LEFT + wide + 14, y, WIDTH - wide - 14, 200);
  text('Needs you', LEFT + wide + 32, y + 26, 15);
}
