/* The pack: sealed foil sachets that open one by one. Reads #pack, needs nothing else, never touches the network.
   Rules that keep it steady (each one answers a real bug, see README):
   - one state, one place() that turns it into positions; nothing waits for an animation before it accepts a tap
   - faces are printed once on canvases by one painter, so text cannot lose pieces and stills look like the screen
   - a flip is one flat element turned to its edge, swapped there, and turned back: no two faces share a 3D space
   - only transform and opacity move; only the front card is alive; movement depends on time, not on frame rate */
(() => {
  'use strict';
  const pack = JSON.parse(document.getElementById('pack').textContent), { colors: C, words: T, cards } = pack;
  const main = document.querySelector('main'), articles = [...main.querySelectorAll('.card')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const W = 500, H = 700, SW = 520, SH = 772, PIC = 430, COLS = 72, ROWS = 39, GW = W / COLS, GH = PIC / ROWS, CELLS = COLS * ROWS;
  const SANS = '"Helvetica Neue",Helvetica,Arial,"Liberation Sans",sans-serif', SERIF = '"Times New Roman",Times,"Liberation Serif",serif', MONO = 'ui-monospace,Menlo,Consolas,"Liberation Mono",monospace';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const canvas = (w, h) => { const c = el('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
  const random = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  let seed = 7; for (const ch of pack.title + pack.year) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;

  /* ---------- text: broken into lines and sized until it fits, whatever font the machine has ---------- */
  function lines(x, text, width) {
    const out = []; let line = '', glue = ''; // a line may also end after a hyphen, never inside a word
    for (const part of text.replace(/(\d) (?=\S)/g, '$1\u00a0').replace(/(\p{L}{2}[-\u2013\u2014/])(?=\p{L}{2})/gu, '$1\u200b').match(/[^ \u200b]+[ \u200b]*/g) || ['']) {
      const word = part.replace(/[ \u200b]+$/, ''), next = line + glue + word; if (line && x.measureText(next).width > width) { out.push(line); line = word; } else line = next; glue = part.endsWith(' ') ? ' ' : '';
    }
    out.push(line); return out;
  }
  const set = []; // how every block of text was set; the tests read it
  function fit(x, text, font, { width, height, size, lead = 1.2, even = 0, name = '' }) {
    for (let s = size; ; s -= Math.max(.5, s * .03)) {
      x.font = font(s); let L = lines(x, text, width);
      if (s > 8 && (L.length * s * lead > height || L.some(l => x.measureText(l).width > width) || (even && s > size * .7 && L.some(l => x.measureText(l).width < width * even)))) continue;
      if (L.length > 1 && x.measureText(L[L.length - 1]).width < width * .34) { let w = width; while (w > width * .5) { const n = lines(x, text, w - 6); if (n.length > L.length || n.some(l => x.measureText(l).width > w - 6)) break; w -= 6; } L = lines(x, text, w); }
      if (name) set.push({ name, size: s, wide: Math.max(...L.map(l => x.measureText(l).width)) / width, tall: L.length * s * lead / height });
      return { size: s, lines: L, height: L.length * s * lead, draw: (X, Y) => { x.font = font(s); L.forEach((l, i) => x.fillText(l, X, Y + s * .8 + i * s * lead)); } };
    }
  }

  /* ---------- foil: a sheet folded by chance, lit by one lamp from the upper left ---------- */
  function foil(w, h) {
    const r = random(seed), folds = Array.from({ length: 22 }, (_, i) => { const a = r() * Math.PI * 2; return [Math.cos(a), Math.sin(a), r() * .68, r(), (.1 + r() * .3) * (i < 5 ? 1.1 : .62)]; });
    const soft = Array.from({ length: 6 }, () => [r() * 30 - 15, r() * 30 - 15, r() * 6, .06 + r() * .08]), sheets = [0, 1].map(() => new ImageData(w, h)), table = rgb(C.table).map(v => v / 255);
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) {
      let x = i / h, y = j / h, a = 1, b = 0, c = 0, d = 1, gx = 0, gy = 0;
      for (const [nx, ny, cx, cy, amp] of folds) {
        const q = (x - cx) * nx + (y - cy) * ny, s = q < 0 ? -1 : 1, k = amp * s;
        gx += k * (nx * a + ny * c); gy += k * (nx * b + ny * d);
        if (q < 0) { x -= 2 * q * nx; y -= 2 * q * ny; const m = nx * a + ny * c, n = nx * b + ny * d; a -= 2 * nx * m; b -= 2 * nx * n; c -= 2 * ny * m; d -= 2 * ny * n; }
      }
      gx *= .5; gy *= .5;
      for (const [fx, fy, ph, amp] of soft) { const q = Math.cos(i / h * fx + j / h * fy + ph) * amp; gx += q * fx / 9; gy += q * fy / 9; }
      const v = j / h, edge = Math.min(v, 1 - v);
      if (edge < .052) { gx = Math.sin(i / w * SW / 9.5 * Math.PI * 2) * .62 + gx * .25; gy *= .25; } else if (edge < .058) gy = v < .5 ? .9 : -.9;
      const nz = 1 / Math.sqrt(1 + gx * gx + gy * gy), rx = -2 * nz * nz * gx, ry = -2 * nz * nz * gy;
      for (let s = 0; s < 2; s++) { // what this spot of foil mirrors: a pale room, the lamp, a dark corner, the table
        const m = rx * (s ? -.55 : .8) + ry * .6, lamp = clamp(1 - Math.hypot(rx - (s ? .45 : -.5), ry + .45) * 2.1), corner = ease(clamp((m - .22) * 2.6)), room = .7 + .13 * Math.sin(m * 11 + 1) - corner * .42;
        const l = clamp(room + ease(lamp) * .5, .2, 1), warm = clamp((ry - .1) * 1.1 + corner * .35, 0, .6), D = sheets[s].data;
        for (let q = 0; q < 3; q++) D[o + q] = 255 * l * mix(1, table[q], warm) * (q === 2 ? 1 : .985); D[o + 3] = 255;
      }
    }
    return sheets.map(s => { const c = canvas(w, h); c.getContext('2d').putImageData(s, 0, 0); return c; });
  }

  /* ---------- letters: an atlas per colour, and a ramp sorted by how much ink each sign really has in this font ---------- */
  const LETTERS = JSON.stringify([cards, T]).normalize('NFC').match(/\p{L}/gu).filter(ch => ch > '~');
  const SIGNS = [...new Set([...Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)), ...LETTERS])].slice(0, 250), number = new Map(SIGNS.map((s, i) => [s, i + 1])), atlases = new Map();
  const code = ch => number.get(ch) || 0; // 0 is an empty cell
  function atlas(color, w, h) {
    const key = color + w + 'x' + h; if (atlases.has(key)) return atlases.get(key);
    const aw = Math.ceil(w), ah = Math.ceil(h), c = canvas(aw * SIGNS.length, ah), x = c.getContext('2d');
    x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `700 ${h * 1.02}px ${MONO}`;
    SIGNS.forEach((s, i) => { x.save(); x.beginPath(); x.rect(i * aw, 0, aw, ah); x.clip(); x.fillText(s, i * aw + aw / 2, ah * .78); x.restore(); }); // no sign may reach into the next cell
    const a = { c, aw, ah }; atlases.set(key, a); return a;
  }
  const ink = (() => {
    const c = canvas(SIGNS.length * 16, 24), x = c.getContext('2d', { willReadFrequently: true }); x.font = `700 22px ${MONO}`; x.textAlign = 'center';
    SIGNS.forEach((s, i) => x.fillText(s, i * 16 + 8, 18));
    const d = x.getImageData(0, 0, c.width, 24).data, sum = new Float32Array(SIGNS.length);
    for (let i = 3, p = 0; i < d.length; i += 4, p++) sum[((p % c.width) / 16) | 0] += d[i];
    return sum;
  })();
  function ramp(text) {
    const own = [...new Set(text.normalize('NFC'))].filter(ch => /\p{L}/u.test(ch) && code(ch) && ink[code(ch) - 1] > ink[code('+') - 1] * 1.05).slice(0, 9);
    const set = [...new Set([...".,:;-~=+", ...own, ...'#%@&'])].map(code).sort((a, b) => ink[a - 1] - ink[b - 1]);
    return [0, ...set];
  }

  /* ---------- pictures: fill two small grids, `sign` (which letter) and `hot` (which of two colours) ---------- */
  function picture(card, dark) {
    const p = card.picture, sign = new Uint8Array(CELLS), hot = new Uint8Array(CELLS), R = ramp(card.big + card.say), top = R.length - 1;
    const put = (c, r, v, h = 0) => { if (c >= 0 && c < COLS && r >= 0 && r < ROWS) { sign[r * COLS + c] = v; hot[r * COLS + c] = h; } };
    const tone = v => R[clamp(Math.ceil(v * top), 0, top)], write = (c, r, s, h) => [...s].forEach((ch, i) => put(c + i, r, code(ch), h));
    if (p.object || p.cells) {
      const o = p.cells ? Shapes.drawn(p.cells, p.soft) : Shapes.get(p.object), depth = new Float32Array(CELLS), light = new Float32Array(CELLS), S = PIC * .5 * o.size;
      return { sign, hot, draw(t, look) {
        sign.fill(0); hot.fill(0); depth.fill(-9);
        const a = o.turn + (o.sway > 3 ? t * .55 : Math.sin(t * .55) * o.sway) + look * .5, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), cr = Math.cos(o.roll || 0), sr = Math.sin(o.roll || 0);
        const D = o.points.drift, gap = D ? .15 + .05 * Math.sin(t * .9) : 0;
        const project = (x, y, z) => { const x1 = x * ca + z * sa, z1 = z * ca - x * sa, y2 = y * cp - z1 * sp, z2 = z1 * cp + y * sp, x3 = x1 * cr - y2 * sr, y3 = y2 * cr + x1 * sr, f = 5 / (5 - z2); return [x3 * f, y3 * f, z2]; };
        for (const q of o.points) {
          let [x, y, z] = q; if (D) { const g = D[q[8]]; x += g[0] * gap; y += g[1] * gap; z += g[2] * gap; }
          const [X, Y, Z] = project(x, y, z), c = Math.floor((W / 2 + (X + (o.x || 0)) * S) / GW), r = Math.floor((PIC / 2 + 8 - (Y + o.y) * S) / GH);
          if (c < 0 || c >= COLS || r < 0 || r >= ROWS) continue; const i = r * COLS + c; if (Z <= depth[i]) continue;
          let nx = q[3] * ca + q[5] * sa, nz = q[5] * ca - q[3] * sa, ny = q[4] * cp - nz * sp; nz = nz * cp + q[4] * sp; const m = nx * cr - ny * sr; ny = ny * cr + nx * sr; nx = m;
          if (nz < 0) { if (!q[7] && !D) continue; nx = -nx; ny = -ny; nz = -nz; }
          const l = Math.max(0, nx * -.5 + ny * .62 + nz * .6), rim = Math.max(0, nx * .85 - nz * .35); depth[i] = Z; light[i] = clamp(((dark ? .13 : .07) + .74 * l * l + .14 * l + .5 * l ** 12 + (dark ? .75 * rim : 0)) * q[6], .02, 1); if (q[6] > 2) light[i] = .82;
        }
        for (let i = 0; i < CELLS; i++) { // whatever lies behind a nearer edge gives up one cell, so shapes stay apart
          if (depth[i] === -9) continue; const c = i % COLS, near = depth[i] + .17;
          if ((c && depth[i - 1] > near) || (c < COLS - 1 && depth[i + 1] > near) || (i >= COLS && depth[i - COLS] > near) || (i < CELLS - COLS && depth[i + COLS] > near)) continue;
          sign[i] = tone(dark ? .05 + light[i] * .95 : 1 - light[i] * .93);
        }
        if (o.steam) for (let k = 0; k < 3; k++) for (let j = 0; j < 26; j++) {
          const y = .5 + j / 26 * .62, [X, Y] = project((k - 1) * .24 + Math.sin(y * 7 - t * 1.5 + k * 2) * .07 * (j / 13), y, 0), c = Math.floor((W / 2 + (X + (o.x || 0)) * S) / GW), r = Math.floor((PIC / 2 + 8 - (Y + o.y) * S) / GH);
          if (r >= 0 && !sign[r * COLS + c]) put(c, r, tone(.36 * (1 - j / 30)));
        }
      } };
    }
    if (p.chart === 'year') return { sign, hot, draw(t) {
      sign.fill(0); hot.fill(0); let n = 0;
      for (let m = 0; m < 12; m++) {
        write(3, 2 + m * 3, T.months[m], 0);
        for (let d = 0, len = new Date(pack.year, m + 1, 0).getDate(); d < len; d++, n++) {
          const v = p.levels[n], mark = n === p.mark; if (v === ' ' || v == null) continue;
          const s = mark ? code('@') : tone(.1 + v / 9 * .8 + .07 * Math.sin(t * 1.6 - m * .5 - d * .25));
          for (let k = 0; k < 4; k++) put(7 + d * 2 + (k & 1), 2 + m * 3 + (k >> 1), s, +mark);
        }
      }
      if (p.mark >= 0) { const d = new Date(pack.year, 0, 1 + p.mark), c = 7 + (d.getDate() - 1) * 2, r = 2 + d.getMonth() * 3; for (let k = -1; k < 3; k++) { put(c + k, r - 1, code('-'), 1); put(c + k, r + 2, code('-'), 1); } for (const k of [0, 1]) { put(c - 1, r + k, code('|'), 1); put(c + 2, r + k, code('|'), 1); } }
    } };
    return { sign, hot, draw(t) { // one day, minute by minute
      sign.fill(0); hot.fill(0); const n = Math.ceil(p.marks.length / 60), step = Math.floor((ROWS - 2) / n), r0 = Math.floor((ROWS - n * step) / 2) + 1;
      for (let i = 0; i < p.marks.length; i++) {
        const r = r0 + ((i / 60) | 0) * step, c = 8 + i % 60, v = +p.marks[i], quiet = i > p.gap[0] && i < p.gap[1];
        if (i % 60 === 0) write(4, r, String(p.from + i / 60).padStart(2, '0'), 0);
        if (i === p.gap[0] || i === p.gap[1]) for (let k = 0; k < step - 1; k++) put(c, r + k, code('@'), 1);
        else if (v) for (let k = 0; k < step - 1; k++) put(c, r + k, tone(.62 + .16 * v + .1 * Math.sin(t * 1.4 + i * .09)), 0);
        else if (!quiet) put(c, r + step - 2, code('.'), 0);
        else if (((t * 9 + 4) | 0) % (p.gap[1] - p.gap[0] + 14) === i - p.gap[0]) put(c, r + step - 2, code('.'), 1);
      }
    } };
  }
  function print(x, pic, w, h, color, dark, was) {
    const A = atlas(color, w, h), B = atlas(dark ? C.paper : C.hot, w, h);
    for (let i = 0; i < CELLS; i++) {
      const now = pic.sign[i] | pic.hot[i] << 8; if (was) { if (was[i] === now) continue; }
      const c = i % COLS, r = (i / COLS) | 0, X = Math.round(c * w), Y = Math.round(r * h);
      if (was) { x.fillRect(X, Y, Math.round((c + 1) * w) - X, Math.round((r + 1) * h) - Y); was[i] = now; }
      const s = pic.sign[i]; if (s) { const a = pic.hot[i] ? B : A; x.drawImage(a.c, (s - 1) * a.aw, 0, a.aw, a.ah, X, Y, a.aw, a.ah); }
    }
  }

  /* ---------- painters: 500 x 700 units, the same for the screen and for the pictures to share ---------- */
  const dark = i => cards[i].last || i % 2 === 0, bold = s => `700 ${s}px ${SANS}`, plain = s => `400 ${s}px ${SANS}`, medium = s => `500 ${s}px ${SANS}`, book = s => `400 ${s}px ${SERIF}`;
  const lit = i => (dark(i) ? C.table : C.ink);
  function front(c, k, i) {
    const x = c.getContext('2d'), d = cards[i], pic = node[i].pic; x.fillStyle = dark(i) ? C.ink : C.paper; x.fillRect(0, 0, c.width, c.height);
    pic.draw(0, 0); print(x, pic, GW * k, GH * k, lit(i), dark(i));
    x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = dark(i) ? C.paper : C.ink; if ('letterSpacing' in x) x.letterSpacing = '-0.035em';
    // one line between the picture and the sentence; a word with a tail (y, g, p) moves up, or shrinks until it clears both
    const word = d.big.replace(/ /g, '\u00a0'); let size = 150, big, base; do { big = fit(x, word, bold, { width: 440, height: 140, size, lead: .9 }); x.font = bold(big.size); const m = x.measureText(word); base = Math.min(545, 561 - m.actualBoundingBoxDescent); size = big.size - 2; if (base - m.actualBoundingBoxAscent >= 434) break; } while (size > 20);
    set.push({ name: 'big', size: big.size, wide: x.measureText(word).width / 440, tall: 0 }); big.draw(26, base - big.size * .8);
    if ('letterSpacing' in x) x.letterSpacing = '-0.012em';
    fit(x, d.say, plain, { width: 436, height: 102, size: 27.5, lead: 1.2, name: 'say' }).draw(32, 571);
  }
  function back(c, k, i) {
    const x = c.getContext('2d'), d = cards[i]; x.fillStyle = C.paper; x.fillRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = x.strokeStyle = C.ink; x.lineWidth = 1;
    const head = fit(x, d.ask, book, { width: 436, height: 130, size: 42, lead: 1.08, name: 'title' }); head.draw(32, 34);
    const foot = fit(x, d.source, book, { width: 436, height: 110, size: 20, lead: 1.25, name: 'source' }), low = 668 - foot.height, room = low - 26 - (34 + head.height + 24);
    const lay = s => { // all rows in one size; a label may take several lines, a value never does
      x.font = book(s); let tall = 0; const out = d.rows.map(([what, value]) => { const w = 416 - x.measureText(value).width, L = lines(x, what, w); tall += w < 140 || L.some(l => x.measureText(l).width > w) ? 1e6 : L.length * s * 1.15 + s * .62; return [L, value]; });
      return { s, out, tall };
    };
    let r = lay(27); while (r.tall > room && r.s > 8) r = lay(r.s - .5);
    set.push({ name: 'rows', size: r.s, wide: 0, tall: r.tall / room }); let y = low - 26 - r.tall; const rule = () => { x.beginPath(); x.moveTo(32, y); x.lineTo(468, y); x.stroke(); };
    x.font = book(r.s); for (const [L, value] of r.out) { rule(); L.forEach((l, j) => x.fillText(l, 32, y + r.s * 1.12 + j * r.s * 1.15)); x.textAlign = 'right'; x.fillText(value, 468, y + r.s * 1.12); x.textAlign = 'left'; y += L.length * r.s * 1.15 + r.s * .62; }
    rule(); foot.draw(32, low);
  }
  function sachet(x) { // the outline: straight sides, saw-toothed ends
    const n = 40, s = SW / n; x.beginPath(); for (let i = 0; i <= n; i++) x.lineTo(i * s, i % 2 ? 0 : 7); for (let i = n; i >= 0; i--) x.lineTo(i * s, SH - (i % 2 ? 0 : 7)); x.closePath();
  }
  const LABEL = [48, 118, 424, 536];
  function sleeve(c, k, i, side) {
    const x = c.getContext('2d'), d = cards[i], [lx, ly, lw, lh] = LABEL; x.setTransform(k, 0, 0, k, 0, 0); x.save(); sachet(x); x.clip();
    x.imageSmoothingQuality = 'high'; x.save(); if (i % 2) { x.translate(0, SH); x.scale(1, -1); } x.drawImage(sheets[side], 0, 0, SW, SH); x.restore();
    if (side) { x.clearRect(lx, ly, lw, lh); x.restore(); return; }
    x.fillStyle = d.last ? C.ink : C.paper; x.fillRect(lx, ly, lw, lh); x.fillStyle = d.last ? C.table : C.ink; if ('letterSpacing' in x) x.letterSpacing = '-0.035em';
    fit(x, d.ask, medium, { width: lw - 52, height: lh - 130, size: 88, lead: 1, even: .42, name: 'ask' }).draw(lx + 26, ly + 28);
    if ('letterSpacing' in x) x.letterSpacing = '-0.01em'; x.font = medium(24); x.fillText(T.of.replace('{n}', i + 1).replace('{all}', cards.length), lx + 28, ly + lh - 30);
    x.restore();
  }

  /* ---------- the table ---------- */
  const node = cards.map((d, i) => {
    const card = articles[i], hit = el('button', 'hit'), body = el('div', 'body'), foilBox = el('div', 'sleeve'); hit.type = 'button';
    card.querySelector('.words').setAttribute('aria-hidden', 'true'); card.append(body, foilBox, hit); card.classList.add('sealed');
    return { i, card, hit, body, foilBox, pic: picture(d, dark(i)), front: null, back: null, open: false, turned: false, shown: false, flips: [] };
  });
  const live = el('canvas', 'live'), fx = el('canvas', 'burst'), say = el('p', 'words'), bar = el('div', 'bar'); fx.hidden = true; say.setAttribute('aria-live', 'polite');
  const button = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); bar.append(b); return b; };
  const prev = button('prev', T.back, () => go(-1)), save = button('save', T.save, () => share(at)), all = button('all', T.all, () => spread(!wide)), next = button('next', T.next, () => go(1));
  main.append(fx, bar, say); document.documentElement.classList.add('on');
  let at = 0, wide = false, w = 0, h = 0, dpr = 1, sheets = null;

  function measure() {
    const vw = document.documentElement.clientWidth, vh = main.clientHeight && !wide ? main.clientHeight : innerHeight;
    const nw = Math.round(Math.min(430, vw * .83, (vh - 176) / 1.54)), nd = Math.min(devicePixelRatio || 1, 3); if (nw === w && nd === dpr) return false;
    w = nw; h = w * 1.4; dpr = nd; main.style.setProperty('--w', w + 'px'); main.style.setProperty('--h', h + 'px'); return true;
  }
  /* prints a card's canvases when it is first needed, or again when its size changed */
  function ready(n) {
    const k = w * dpr / W, c = (fn, W0, H0, scale, ...a) => { const q = canvas(W0 * scale, H0 * scale); fn(q, scale, n.i, ...a); return q; };
    if (!n.open && !n.foil) { n.foil = c(sleeve, SW, SH, Math.min(k, 2 * w / W), 0); n.foilBox.replaceChildren(n.foil); }
    if (n.i === at && !n.open && !n.glint) { n.glint = c(sleeve, SW, SH, w / W, 1); n.glint.className = 'glint'; n.foilBox.append(n.glint); }
    if ((n.open || n.i === at) && !n.front) { n.front = c(front, W, H, k); n.back = c(back, W, H, k); n.body.replaceChildren(n.front, n.back); side(n); }
  }
  function side(n) { n.front.hidden = n.shown; n.back.hidden = !n.shown; if (live.parentNode === n.body) live.hidden = n.shown; }

  function place() {
    const vw = document.documentElement.clientWidth, vh = innerHeight, N = cards.length, X = vw / 2 - w / 2, roomy = vw >= 900;
    let tall = 0, spots;
    if (wide) {
      const cols = vw >= 900 ? Math.ceil(N / 2) : vw >= 600 ? 3 : 2, rows = Math.ceil(N / cols), gap = roomy ? 26 : 16, side = roomy ? 48 : 18;
      const cw = Math.min((vw - side * 2 - gap * (cols - 1)) / cols, roomy ? (vh - 190 - gap * 2) / rows / 1.54 : 999), row = cw * 1.54 + gap * .4; tall = 76 + row * rows + 92;
      const y0 = Math.max(76, (vh - 92 - row * rows) / 2);
      spots = i => { const r = (i / cols) | 0, inRow = r === rows - 1 ? N - cols * r : cols, x = vw / 2 + (i % cols - (inRow - 1) / 2) * (cw + gap); return [x - w / 2, y0 + row * (r + .5) - h / 2, ((i * 37) % 7 - 3) * .4, cw / w]; };
    } else {
      const Y = 64 + (main.clientHeight - 64 - 78 - h) / 2;
      spots = i => { const k = i - at; return k === 0 ? [X, Y, 0, 1] : k > 0 ? [X + Math.min(k, 3) * 5, Y + Math.min(k, 3) * 4, [0, 1.7, -1.4, 2.9][Math.min(k, 3)], 1] : roomy ? [vw / 2 - w / 2 - Math.min(vw * .34, w * 1.15), Y + h * .1, -7 + (i * 53 % 9), .52] : [-w * 1.5, Y + 30, -12, 1]; };
    }
    main.style.height = wide ? Math.max(tall, vh) + 'px' : '';
    node.forEach((n, i) => {
      const k = i - at, [x, y, r, s] = spots(i), c = n.card.classList, gone = !wide && (k > 3 || k < (roomy ? -3 : 0));
      n.card.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`; n.card.style.zIndex = wide ? 1 + i : k < 0 ? 30 + i : 20 - k;
      c.toggle('gone', gone); c.toggle('front', !wide && k === 0); c.toggle('sealed', !n.open); c.toggle('lit', wide || k === 0 || k === -1);
      n.card.inert = !wide && k !== 0; if (!gone) ready(n);
      const d = cards[i]; n.hit.setAttribute('aria-label', `${T.of.replace('{n}', i + 1).replace('{all}', N)}. ` + (!n.open ? `${d.ask} ${T.open}` : n.turned ? `${d.rows.map(q => q.join(' ')).join('. ')}. ${d.source}` : `${d.big} ${d.say}`));
      if (n.foilBox.hidden !== n.open) n.foilBox.hidden = n.open;
    });
    prev.hidden = save.hidden = next.hidden = wide; prev.disabled = at === 0; save.disabled = !node[at].open; all.textContent = wide ? T.one : T.all;
    awake();
  }

  /* ---------- actions: each one changes the state, then place() ---------- */
  function press(n) {
    if (wide) { at = n.i; spread(false); return; }
    if (n.i !== at) return;
    if (!n.open) { unseal(n); return; }
    if (performance.now() - n.openedAt > 500) turn(n); // the second half of a double tap must not hide what just opened
  }
  function unseal(n) {
    const box = n.hit.getBoundingClientRect(), foil = n.foil; ready(n); n.open = true; n.openedAt = performance.now(); n.foil = n.glint = null; alive(n, true);
    if (!calm.matches) burst(n, box, foil); place(); n.foilBox.replaceChildren(); say.textContent = `${cards[n.i].big} ${cards[n.i].say}`;
    setTimeout(() => { if (node[at + 1]) ready(node[at + 1]); }, 900);
  }
  async function turn(n) {
    n.turned = !n.turned; for (const a of n.flips.splice(0)) a.finish(); lean(n); place(); if (n.shown === n.turned) return;
    const go = (from, to, ms, easing) => { const a = n.body.animate([{ transform: `perspective(${w * 3.2}px) rotateY(${from}deg)` }, { transform: `perspective(${w * 3.2}px) rotateY(${to}deg)` }], { duration: calm.matches ? 0 : ms, easing }); n.flips = [a]; return a.finished; };
    const s = n.turned ? 1 : -1; await go(0, 90 * s, 170, 'cubic-bezier(.5,0,.9,.6)'); n.shown = n.turned; side(n); awake();
    if (!n.flips[0] || n.flips[0].playState === 'finished') go(-90 * s, 0, 260, 'cubic-bezier(.1,.5,.3,1)');
  }
  function go(step) {
    if (wide) return; const to = at + step; if (to < 0) return; if (to >= cards.length) { spread(true); return; }
    const focused = document.activeElement?.closest?.('.card'); if (node[at].turned) turn(node[at]); lean(node[at]); at = to; place(); if (focused) node[at].hit.focus({ preventScroll: true });
  }
  function spread(on) { if (node[at].turned) turn(node[at]); lean(node[at]); wide = on; place(); scrollTo({ top: 0, behavior: 'instant' }); if (!on) node[at].hit.focus({ preventScroll: true }); }

  /* pointer: the flat .hit receives everything, the .body inside only leans */
  let drag = null, look = 0;
  function lean(n, x = 0, y = 0) { const t = x || y ? `perspective(${w * 3.2}px) rotateX(${-y * 7}deg) rotateY(${x * 9}deg)` : ''; n.body.style.transform = n.foilBox.style.transform = t; look = x; if (!x && !y) n.card.classList.remove('near'); }
  for (const n of node) {
    n.hit.addEventListener('click', e => { if (n.moved && e.detail) { n.moved = false; return; } press(n); });
    n.hit.addEventListener('pointerdown', e => { n.moved = false; if (!wide && n.i === at && e.button === 0) drag = { n, id: e.pointerId, x: e.clientX, t: e.timeStamp, dx: 0, base: n.card.style.transform }; });
    n.hit.addEventListener('pointermove', e => {
      if (drag && drag.id === e.pointerId) {
        drag.dx = e.clientX - drag.x; if (!n.moved && Math.abs(drag.dx) < 9) return;
        if (!n.moved) { n.moved = true; n.hit.setPointerCapture(e.pointerId); n.card.classList.add('held'); lean(n); }
        n.card.style.transform = `translate(${drag.dx}px,0) ${drag.base} rotate(${drag.dx / 45}deg)`; return;
      }
      if (e.pointerType !== 'mouse' || calm.matches || wide || n.i !== at || n.flips.some(a => a.playState === 'running')) return;
      const x = clamp(e.offsetX / n.hit.offsetWidth) - .5, y = clamp(e.offsetY / n.hit.offsetHeight) - .5; n.card.classList.add('near'); lean(n, x, y); n.card.style.setProperty('--glint', clamp(.5 + x * 1.3).toFixed(2));
    });
    const drop = e => { if (!drag || drag.id !== e.pointerId) return; const { dx, t } = drag; drag = null; n.card.classList.remove('held'); if (!n.moved) return; const flick = Math.abs(dx) / Math.max(1, e.timeStamp - t) > .5 && Math.abs(dx) > 24, far = Math.abs(dx) > w * .24; if (e.type === 'pointerup' && (far || flick) && (dx < 0 || at > 0)) go(dx < 0 ? 1 : -1); else place(); };
    n.hit.addEventListener('pointerup', drop); n.hit.addEventListener('pointercancel', drop); n.hit.addEventListener('pointerleave', () => { if (!drag) lean(n); });
  }
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); });

  /* ---------- the one living picture, and the burst; one loop that sleeps when neither needs it ---------- */
  let alivePic = null, storm = null, raf = 0, seenLook = 0;
  function alive(n, fresh) {
    const k = w * Math.min(dpr, 2) / W; live.width = Math.round(GW * k) * COLS; live.height = Math.round(GH * k) * ROWS; live.hidden = n.shown; n.body.append(live);
    const r = random(n.i * 99 + 5), wait = Float32Array.from({ length: CELLS }, (_, i) => { const c = i % COLS / COLS - .5, q = (i / COLS | 0) / ROWS - .5; return .3 + Math.hypot(c, q) * .5 + r() * .22; });
    alivePic = { n, x: live.getContext('2d'), was: new Uint16Array(CELLS), start: performance.now(), wait, fresh: fresh && !calm.matches, last: -99 };
    alivePic.x.fillStyle = dark(n.i) ? C.ink : C.paper; alivePic.x.fillRect(0, 0, live.width, live.height); step(performance.now(), true);
  }
  function step(now, force) {
    const a = alivePic; if (!force && now - a.last < 40) return; a.last = now; const t = (now - a.start) / 1000, { sign, hot } = a.n.pic; seenLook = mix(seenLook, look, .25);
    a.n.pic.draw(calm.matches ? 0 : Math.max(0, t - (a.fresh ? .9 : 0)), seenLook);
    if (a.fresh) { if (t > 1.3) a.fresh = false; else for (let i = 0; i < CELLS; i++) { if (t < a.wait[i]) sign[i] = 0; else if (sign[i] && t < a.wait[i] + .13) { sign[i] = 1 + (Math.random() * 90 | 0); hot[i] = 1; } } }
    print(a.x, a.n.pic, live.width / COLS, live.height / ROWS, lit(a.n.i), dark(a.n.i), a.was);
  }
  function awake() {
    const n = node[at], want = !wide && n.open && !n.shown; if (want && (!alivePic || alivePic.n !== n)) alive(n, false); else if (!want && alivePic && (wide || alivePic.n !== n)) { live.remove(); alivePic = null; }
    if (!raf && !document.hidden && (storm || (want && !calm.matches))) raf = requestAnimationFrame(loop);
  }
  function loop(now) { raf = 0; if (storm && !storm(now)) { storm = null; fx.hidden = true; } if (alivePic && !alivePic.n.shown && !calm.matches) step(now); awake(); }
  document.addEventListener('visibilitychange', awake);

  /* the foil tears into shards, letters fly out of it, and some of them come back to print the picture */
  function burst(n, box, foil) {
    const small = innerWidth < 700, q = small ? Math.min(dpr, 1.5) : Math.min(dpr, 1.25), kind = n.i % 7, r = random((Math.random() * 1e9) | 0), x = fx.getContext('2d'), d = cards[n.i];
    fx.hidden = false; fx.width = innerWidth * q; fx.height = innerHeight * q; const cx = box.left + box.width / 2, cy = box.top + box.height / 2, start = performance.now();
    const sw = box.width * 1.04, sh = box.height * 1.103, sx = cx - sw / 2, sy = cy - sh / 2, nx = 7, ny = 11, P = [], size = clamp(box.width / 26, 11, 17);
    const fly = (px, py, light) => { // where a piece is t seconds after the tear; every card tears its own way
      const a = Math.atan2(py - cy, px - cx) + (r() - .5) * .5, far = Math.hypot(px - cx, py - cy) / box.width, u = (px - sx) / sw, v = (py - sy) / sh, s = box.width * (light ? 1.2 : 1), row = Math.floor(v * 11), z = r();
      const go = (vx, vy, g = 1.5, late = 0, k = 2.4) => t => { t = Math.max(0, t - late); const e = (1 - Math.exp(-k * t)) / k; return [px + vx * s * e, py + vy * s * e + g * s * t * t * .5]; };
      if (kind === 0) return go(Math.cos(a) * (1.2 + z * 2.6), Math.sin(a) * (1.2 + z * 2.6) - .8);
      if (kind === 1) { const w0 = 2.6 + z, r0 = Math.hypot(px - cx, py - cy); return t => { const b = a + w0 * t * 1.7, R = r0 + s * (t * .7 + t * t * 1.5); return [cx + Math.cos(b) * R, cy + Math.sin(b) * R * .9]; }; }
      if (kind === 2) return go((z - .5) * .9, -.5 - z * .7, 3.6, (1 - v) * .16);
      if (kind === 3) return go((row % 2 ? 1 : -1) * (2.4 + z * 1.6), -.1, .5, row * .018);
      if (kind === 4) return go((u - .5) * .9 + (z - .5) * .4, -1.7 - z * 2, .7, u * .16, 1.6);
      if (kind === 5) return go(Math.cos(a) * (1.8 + far * 2.4), Math.sin(a) * (1.8 + far * 2.4), .2);
      return t => { const e = clamp(t / .24), k = ease(e) * .8; if (t < .24) return [mix(px, cx, k), mix(py, cy, k)]; const p0 = [mix(px, cx, .8), mix(py, cy, .8)], m = (1 - Math.exp(-2.6 * (t - .24))) / 2.6, sp = 2 + z * 3.4; return [p0[0] + Math.cos(a) * sp * s * m, p0[1] + Math.sin(a) * sp * s * m]; };
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) P.push({ at: fly(sx + (i + .5) * sw / nx, sy + (j + .5) * sh / ny), src: [i * foil.width / nx, j * foil.height / ny, foil.width / nx, foil.height / ny], w: sw / nx + .6, h: sh / ny + .6, spin: (r() - .5) * 9, tumble: 5 + r() * 9, end: .75 + r() * .45 });
    const letters = [...new Set((d.big + d.say).normalize('NFC'))].map(code).filter(Boolean), inks = [C.ink, C.paper, C.hot].map(c => atlas(c, size * .62 * q, size * q)), home = [];
    n.pic.draw(0, 0); n.pic.sign.forEach((s, i) => { if (s) home.push(i); }); const pr = box.width / W;
    for (let i = 0, N = small ? 150 : 320; i < N; i++) {
      const px = box.left + r() * box.width, py = box.top + r() * box.height, back = i % 5 < 3 && home.length ? home[(r() * home.length) | 0] : -1;
      P.push({ at: fly(px, py, 1), s: letters[(r() * letters.length) | 0], a: inks[back >= 0 ? (dark(n.i) ? 2 : 0) : (r() * 3) | 0], end: .7 + r() * .6, home: back < 0 ? null : [box.left + (back % COLS + .5) * GW * pr, box.top + ((back / COLS | 0) + .5) * GH * pr], from: .22 + r() * .16 });
    }
    storm = now => {
      const t = (now - start) / 1000; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, fx.width, fx.height); let left = 0;
      for (const p of P) {
        if (t > p.end) continue; left++; let [X, Y] = p.at(t);
        if (p.src) { const f = Math.cos(t * p.tumble), grow = clamp((p.end - t) / .25); x.setTransform(q * Math.cos(p.spin * t) * f * grow, q * Math.sin(p.spin * t) * f * grow, -q * Math.sin(p.spin * t) * grow, q * Math.cos(p.spin * t) * grow, X * q, Y * q); x.drawImage(foil, ...p.src, -p.w / 2, -p.h / 2, p.w, p.h); continue; }
        x.setTransform(1, 0, 0, 1, 0, 0); if (p.home) { const e = ease(clamp((t - p.from) / (p.end - p.from))); X = mix(X, p.home[0], e); Y = mix(Y, p.home[1], e); }
        x.globalAlpha = clamp((p.end - t) / .2) * clamp(t / .06); x.drawImage(p.a.c, (p.s - 1) * p.a.aw, 0, p.a.aw, p.a.ah, X * q - p.a.aw / 2, Y * q - p.a.ah / 2, p.a.aw, p.a.ah); x.globalAlpha = 1;
      }
      return left > 0;
    };
  }

  /* ---------- a 1080 x 1920 picture of a card, by the same painters ---------- */
  function still(i, open = true) { // open: true = the front, 'back' = the back, false = still sealed
    const c = canvas(1080, 1920), x = c.getContext('2d'), k = 1.66, L = 125, Y = 372; x.fillStyle = C.table; x.fillRect(0, 0, 1080, 1920); if (!sheets) sheets = foil(FOIL[0], FOIL[1]);
    x.fillStyle = C.ink; x.font = medium(44); if ('letterSpacing' in x) x.letterSpacing = '-0.01em'; const year = x.measureText(pack.year).width; fit(x, pack.title, medium, { width: 1080 - L * 2 - year - 40, height: 60, size: 44, lead: 1, name: 'pack' }).draw(L, 300 - 44 * .8); x.font = medium(44); x.textAlign = 'right'; x.fillText(pack.year, 1080 - L, 300); x.textAlign = 'left';
    const s = canvas(SW * k, SH * k); sleeve(s, k, i, 0); const lay = (img, X, Y0, w0, h0, turn) => { x.save(); x.translate(X + w0 / 2, Y0 + h0 / 2); x.rotate(turn); x.shadowColor = C.shade; x.shadowBlur = 50; x.shadowOffsetX = 12; x.shadowOffsetY = 34; x.drawImage(img, -w0 / 2, -h0 / 2, w0, h0); x.restore(); };
    if (!open) { lay(s, L - 8, Y - 8, SW * k * .982, SH * k * .982, 0); return c; }
    const f = canvas(W * k, H * k); (open === 'back' ? back : front)(f, k, i); const g = canvas(W * k, H * k), y = g.getContext('2d'); y.beginPath(); y.roundRect ? y.roundRect(0, 0, g.width, g.height, 18 * k) : y.rect(0, 0, g.width, g.height); y.clip(); y.drawImage(f, 0, 0);
    lay(g, L, Y, W * k, H * k, 0); return c;
  }
  function share(i) {
    still(i).toBlob(async blob => {
      const name = `${pack.title} ${pack.year} ${i + 1}.png`.replace(/[^\p{L}\p{N}. -]/gu, ''), file = new File([blob], name, { type: 'image/png' });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, 'image/png');
  }

  /* ---------- start ---------- */
  const FOIL = [390, 579]; sheets = foil(FOIL[0], FOIL[1]);
  if (location.hash === '#stills') { document.body.replaceChildren(el('pre', '', JSON.stringify([still(0, false), ...cards.map((_, i) => still(i)), ...cards.map((_, i) => still(i, 'back'))].map(c => c.toDataURL('image/png'))))); return; }
  measure(); main.classList.add('still');
  node.forEach((n, i) => { n.card.style.transform = `translate(${main.clientWidth / 2 - w / 2}px,${-h * 1.4}px) rotate(${i % 2 ? 9 : -7}deg)`; });
  void main.offsetWidth; main.classList.remove('still');
  if (!calm.matches) node.forEach((n, i) => { n.card.style.transitionDelay = `${Math.max(0, Math.min(3, cards.length - 1) - i) * 90}ms`; });
  place(); setTimeout(() => { for (const n of node) n.card.style.transitionDelay = ''; main.classList.add('ready'); }, calm.matches ? 0 : 650);
  let later = 0; addEventListener('resize', () => { clearTimeout(later); later = setTimeout(() => {
    main.classList.add('still'); if (measure()) { for (const n of node) { n.foil = n.glint = n.front = n.back = null; if (!n.open) n.foilBox.replaceChildren(); } atlases.clear(); live.remove(); alivePic = null; }
    place(); void main.offsetWidth; main.classList.remove('still');
  }, 120); });
  window.__pack = { still, set, dev: { picture, print, GW, GH, C }, get state() { return { at, wide, open: node.map(n => n.open), turned: node.map(n => n.turned) }; } };
})();
