/* Pictures. An object is a cloud of points with normals, made from a few solids; the engine turns and prints it as text.
   A chart is a grid of marks taken from the owner's file. Units: about 1 = half the picture's height. */
const Shapes = (() => {
  'use strict';
  const TAU = Math.PI * 2, STEP = .031;
  const list = () => { const p = []; p.add = (x, y, z, nx, ny, nz, tone = 1, open = 0) => p.push([x, y, z, nx, ny, nz, tone, open]); return p; };

  /* a profile [[radius, height], ...] turned around the upright axis */
  function lathe(p, prof, { tone = 1, open = 0, at = [0, 0, 0], from = 0, to = TAU, wave = null } = {}) {
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], len = Math.hypot(r1 - r0, y1 - y0), n = Math.max(1, Math.ceil(len / STEP));
      const nr = (y1 - y0) / (len || 1), ny = (r0 - r1) / (len || 1); // a profile drawn upwards faces outwards
      for (let k = 0; k < n; k++) {
        const t = (k + .5) / n, r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t, m = Math.max(1, Math.ceil((to - from) * r / STEP));
        for (let j = 0; j < m; j++) {
          const a = from + (to - from) * (j + .5) / m, q = wave ? wave(a, r, y) : null, rr = r * (q ? q[0] : 1);
          p.add(at[0] + Math.cos(a) * rr, at[1] + y + (q ? q[1] : 0), at[2] + Math.sin(a) * rr, Math.cos(a + (q ? q[2] : 0)) * nr, ny, Math.sin(a + (q ? q[2] : 0)) * nr, tone * (q && q[3] != null ? q[3] : 1), open);
        }
      }
    }
  }
  /* a round tube along a path given as t in 0..1 */
  function tube(p, path, radius, { tone = 1 } = {}) {
    const N = 400, pts = Array.from({ length: N + 1 }, (_, i) => path(i / N)); let run = STEP;
    for (let i = 0; i < N; i++) {
      const a = pts[i], b = pts[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1e-9; run += L;
      if (run < STEP) continue; run = 0;
      const t = d.map(v => v / L), up = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
      let u = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const l = Math.hypot(...u); u = u.map(v => v / l);
      const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const R = typeof radius === 'function' ? radius(i / N) : radius, m = Math.max(5, Math.ceil(TAU * R / STEP));
      for (let j = 0; j < m; j++) { const c = Math.cos(j / m * TAU), s = Math.sin(j / m * TAU), n = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s]; p.add(a[0] + n[0] * R, a[1] + n[1] * R, a[2] + n[2] * R, ...n, tone); }
    }
  }
  const ball = (p, at, R, o) => lathe(p, Array.from({ length: 13 }, (_, i) => [Math.sin(i / 12 * Math.PI) * R, Math.cos(i / 12 * Math.PI) * R]), { ...o, at });
  /* a flat wall of a cut: from the axis outwards at one angle */
  function wall(p, a, r, y0, y1, side, tone) {
    for (let y = y0 + STEP / 2; y < y1; y += STEP) for (let q = STEP / 2; q < r; q += STEP) p.add(Math.cos(a) * q, y, Math.sin(a) * q, -Math.sin(a) * side, 0, Math.cos(a) * side, tone(y));
  }
  /* a flat face from a corner along two edges; tone may depend on the place, 0..1 both ways */
  function face(p, o, u, v, tone = 1, open = 0) {
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, a = Math.ceil(Math.hypot(...u) / STEP), b = Math.ceil(Math.hypot(...v) / STEP);
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const s = (i + .5) / a, t = (j + .5) / b, q = typeof tone === 'function' ? tone(s, t) : tone; if (q !== null) p.add(o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t, n[0] / l, n[1] / l, n[2] / l, q, open); }
  }
  /* a box; tones are given per side, tilt leans it back around its lower back edge */
  function box(p, [x, y, z], [w, h, d], { tone = 1, tilt = 0, ...side } = {}) {
    const a = x - w / 2, b = y - h / 2, c = z - d / 2, from = p.length, of = k => side[k] ?? tone;
    face(p, [a, b, c + d], [w, 0, 0], [0, h, 0], of('front')); face(p, [a + w, b, c], [-w, 0, 0], [0, h, 0], of('back'));
    face(p, [a, b + h, c + d], [w, 0, 0], [0, 0, -d], of('top')); face(p, [a, b, c], [w, 0, 0], [0, 0, d], of('bottom'));
    face(p, [a + w, b, c + d], [0, 0, -d], [0, h, 0], of('right')); face(p, [a, b, c], [0, 0, d], [0, h, 0], of('left'));
    if (tilt) { const cs = Math.cos(tilt), sn = Math.sin(tilt); for (let i = from; i < p.length; i++) { const q = p[i], Y = q[1] - b, Z = q[2] - c; q[1] = b + Y * cs + Z * sn; q[2] = c + Z * cs - Y * sn; const ny = q[4]; q[4] = ny * cs + q[5] * sn; q[5] = q[5] * cs - ny * sn; } }
  }
  /* any flat outline given thickness: `inside(x, y)`; `puff` swells it like a cushion */
  function plate(p, inside, depth, { tone = 1, puff = 0, z = 0, fine = puff } = {}) {
    const G = STEP * (fine ? .62 : 1), N = Math.ceil(1.15 / G), S = 2 * N + 1, far = new Float32Array(S * S).fill(0), at = (i, j) => (i < 0 || j < 0 || i >= S || j >= S ? 0 : far[j * S + i]), k = i => (i - N) * G;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (inside(k(i), k(j))) far[j * S + i] = 1;
    const E = []; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (at(i, j) && (!at(i - 1, j) || !at(i + 1, j) || !at(i, j - 1) || !at(i, j + 1))) E.push([i, j]);
    if (puff) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (far[j * S + i]) { let m = 99; for (const e of E) m = Math.min(m, Math.hypot(i - e[0], j - e[1])); far[j * S + i] = 1e-3 + m * G; }
    const up = (i, j) => (puff ? depth * Math.sqrt(1 - (1 - Math.min(1, at(i, j) / puff)) ** 2) : depth);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      if (!at(i, j)) continue; const x = k(i), y = k(j), h = up(i, j), g = typeof tone === 'function' ? tone(x, y) : tone;
      let gx = 0, gy = 0; if (puff) { gx = (up(i - 1, j) - up(i + 1, j)) / G / 2; gy = (up(i, j - 1) - up(i, j + 1)) / G / 2; } const l = Math.hypot(gx, gy, 1);
      p.add(x, y, z + h, gx / l, gy / l, 1 / l, g); p.add(x, y, z - h, gx / l, gy / l, -1 / l, g);
    }
    for (const [i, j] of E) { let nx = 0, ny = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (!at(i + a, j + b)) { nx += a; ny += b; } const l = Math.hypot(nx, ny) || 1, d = puff ? 0 : depth; for (let h = -d; h <= d; h += G) p.add(k(i), k(j), z + h, nx / l, ny / l, 0, typeof tone === 'function' ? .8 : tone); }
  }
  /* breaks any object into pieces that drift apart and settle back */
  function shatter(p, n, seed = 5) {
    let s = seed; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const seeds = Array.from({ length: n }, () => p[(r() * p.length) | 0].slice(0, 3));
    for (const q of p) { let best = 9, k = 0; seeds.forEach((c, i) => { const d = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]); if (d < best) { best = d; k = i; } }); q[8] = k; }
    p.drift = seeds.map(c => { const l = Math.hypot(c[0], c[1] + .1, c[2]) || 1; return [c[0] / l, (c[1] + .1) / l + .15, c[2] / l]; });
    return p;
  }

  const cup = (full = true) => {
    const p = list();
    lathe(p, [[.36, -.5], [.5, -.42], [.62, -.1], [.68, .38], [.7, .42]]);
    lathe(p, [[.66, .42], [.63, .2]], { open: 1, tone: .8 });
    if (full) lathe(p, [[.63, .24], [0, .24]], { tone: .3 }); else lathe(p, [[.3, -.44], [0, -.44]], { open: 1, tone: .8 });
    tube(p, t => { const a = -1.25 + t * 2.6; return [.62 + Math.cos(a) * .3, .02 + Math.sin(a) * .27, 0]; }, .06);
    return p;
  };

  const OBJECTS = {
    cup: { make: () => cup(), pitch: .4, turn: -.25, sway: .45, size: 1.04, y: -.16, x: -.12, steam: true },
    'broken cup': { make: () => shatter(cup(false), 7, 12), pitch: .4, turn: -.25, sway: .4, size: 1, y: .02, x: -.12 },
    cake: {
      make: () => { // one slice, cut side to the viewer: sponge, cream, sponge, cream, and a cherry
        const p = list(), a = .4, R = 1.62, cream = y => (Math.abs(y - .03) < .06 || y > .35) ? 9 : .42; // 9 = pale from any side
        lathe(p, [[R, -.36], [R, .45]], { from: -a, to: a }); lathe(p, [[R, .45], [0, .45]], { from: -a, to: a, tone: 1.05 });
        wall(p, a, R, -.36, .45, 1, cream); wall(p, -a, R, -.36, .45, -1, cream);
        ball(p, [1.2, .6, 0], .19, { tone: .62 });
        for (const q of p) q[0] -= .92;
        return p;
      }, pitch: .5, turn: .72, sway: .3, size: 1.02, y: 0,
    },
    umbrella: {
      make: () => {
        const p = list(), ribs = 8, prof = Array.from({ length: 15 }, (_, i) => { const a = i / 14 * 1.32; return [Math.sin(a) * 1.02, Math.cos(a) * .82 - .28]; });
        lathe(p, prof.slice().reverse(), { open: 1, wave: (a, r) => { const f = Math.abs(((a / TAU * ribs) % 1) - .5) * 2, k = r * r; return [1 - .07 * k * (1 - f), .1 * k * (1 - f), (((a / TAU * ribs) % 1) - .5) * -.5 * r, f > .93 ? .35 : ((a / TAU * ribs) | 0) % 2 ? .72 : 1.08]; } });
        tube(p, t => t < .75 ? [0, .66 - t / .75 * 1.5, 0] : [.14 - Math.cos((t - .75) * 4 * Math.PI) * .14, -.84 - Math.sin((t - .75) * 4 * Math.PI) * .16, 0], .034);
        return p;
      }, pitch: -.32, roll: .42, turn: .2, sway: .6, size: 1, y: .06,
    },
    rings: { // sways only: edge-on, a ring and a ring make a cross
      make: () => {
        const p = list(), R = .56;
        tube(p, t => [Math.cos(t * TAU) * R - .34, Math.sin(t * TAU) * R, 0], .085);
        tube(p, t => [Math.cos(t * TAU) * R + .34, Math.sin(t * TAU) * R * .5, Math.sin(t * TAU) * R * .86], .085, { tone: .85 });
        return p;
      }, pitch: .25, turn: .3, sway: .42, size: 1.05, y: .02,
    },
    bicycle: {
      make: () => {
        const p = list(), wheel = (x, y) => { tube(p, t => [x + Math.cos(t * TAU) * .46, y + Math.sin(t * TAU) * .46, 0], .045); ball(p, [x, y, 0], .07); };
        const bar = (a, b, r = .04) => tube(p, t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], r), back = [-.62, -.4, 0], front = [.68, -.4, 0], feet = [-.06, -.42, 0], seat = [-.26, .26, 0], head = [.46, .3, 0];
        wheel(-.62, -.4); wheel(.68, -.4); bar(back, feet); bar(feet, seat); bar(seat, head); bar(head, feet); bar(back, [-.24, .2, 0]); bar([.42, .46, 0], front); bar(seat, [-.3, .42, 0]);
        box(p, [-.31, .46, 0], [.34, .07, .16]); bar([.42, .5, -.26], [.42, .5, .26]); bar([.42, .5, .26], [.26, .46, .3]); bar([.42, .5, -.26], [.26, .46, -.3]); lathe(p, [[.12, 0], [0, 0]], { at: [-.06, -.42, .05], tone: .4 }); bar([-.06, -.42, .08], [.08, -.62, .08], .025); return p;
      }, pitch: .12, turn: -.3, sway: .35, size: .88, y: .14, x: -.03,
    },
    cat: {
      make: () => { // sits and looks at you
        const p = list(), ear = s => { for (let i = 0; i < 26; i++) for (let j = 0; j <= i; j++) { const t = i / 26, u = (i ? j / i - .5 : 0) * t; p.add(s * (.22 + u * .3) + s * (1 - t) * .06, .92 - t * .34, .12 + Math.abs(u) * -.1, s * .3, .2, .92, Math.abs(u) < t * .24 && t > .4 ? .3 : 1); p.add(s * (.22 + u * .3) + s * (1 - t) * .06, .92 - t * .34, .06, s * .3, .2, -.92, 1); } };
        lathe(p, [[0, -.94], [.48, -.92], [.54, -.74], [.46, -.36], [.32, .02], [.24, .2]]); lathe(p, Array.from({ length: 17 }, (_, i) => { const a = Math.PI - i / 16 * Math.PI; return [Math.sin(a) * .39, .42 + Math.cos(a) * .32]; }), {}); ear(1); ear(-1);
        for (const s of [1, -1]) { ball(p, [s * .16, .48, .345], .085, { tone: .02 }); ball(p, [s * .17, -.86, .5], .13); } ball(p, [0, .33, .385], .05, { tone: .02 });
        tube(p, t => [.44 + Math.sin(t * 2.6) * .34, -.84 + t * .74, -.1 + Math.cos(t * 3) * .1], t => .085 * (1 - t * .35)); return p;
      }, pitch: .08, turn: -.15, sway: .5, size: 1, y: 0,
    },
    heart: { make: () => { const p = list(); plate(p, (x, y) => { x /= .78; y = (y + .06) / .78; return (x * x + y * y - 1) ** 3 - x * x * y ** 3 < 0; }, .36, { puff: .5 }); return p; }, pitch: .1, turn: 0, sway: .7, size: 1, y: 0 },
    star: { make: () => { const p = list(); plate(p, (x, y) => { const a = (Math.atan2(x, y) / TAU * 5 + 10) % 1, q = Math.abs(a - .5) * 2, R = .98; return Math.hypot(x, y + .06) < R * .5 / (.5 + (1 - q) * .62 + .0); }, .26, { puff: .4 }); return p; }, pitch: .1, turn: 0, roll: .1, sway: .7, size: 1, y: 0 },
    moon: { make: () => { const p = list(); plate(p, (x, y) => Math.hypot(x, y) < .92 && Math.hypot(x - .42, y - .16) > .74, .3, { puff: .3 }); return p; }, pitch: .1, turn: 0, sway: .6, size: 1, y: 0, x: .1 },
    house: {
      make: () => {
        const p = list(), w = .62, d = .5, e = .1, win = (s, t, x, y, W = .2, H = .26) => Math.abs(s - x) < W / 2 && Math.abs(t - y) < H / 2;
        box(p, [0, -.36, 0], [w * 2, .84, d * 2], { front: (s, t) => (win(s, t, .3, .28, .24, .58) ? .1 : win(s, t, .7, .52, .32, .42) ? (Math.abs(s - .7) < .035 || Math.abs(t - .52) < .05 ? 9 : .12) : 9), right: (s, t) => (win(s, t, .3, .55) || win(s, t, .7, .55) ? .2 : .95), left: (s, t) => (win(s, t, .5, .55) ? .2 : .95) });
        for (const s of [1, -1]) face(p, [0, .62, s * (d + e)], [s * (w + e), -.62, 0], [0, 0, -s * (d + e) * 2], (a, b) => ((a * 5) % 1 < .3 ? .12 : .4));
        for (const s of [1, -1]) face(p, [-w * s, .06, d * s], [w * 2 * s, 0, 0], [0, .56, 0], (a, b) => (Math.abs(a - .5) * 2 < 1 - b ? 9 : null));
        box(p, [.36, .56, -.12], [.16, .44, .16], { tone: .8 }); return p;
      }, pitch: .3, turn: -.55, sway: .45, size: 1, y: -.02,
    },
    key: { make: () => { const p = list(); tube(p, t => [Math.cos(t * TAU) * .3 - .62, Math.sin(t * TAU) * .3, 0], .085); tube(p, t => [-.3 + t * 1.3, 0, 0], .075); box(p, [.86, -.2, 0], [.12, .3, .1]); box(p, [.62, -.16, 0], [.1, .22, .1]); return p; }, pitch: .2, turn: 0, roll: .5, sway: .6, size: 1.05, y: 0 },
    envelope: {
      make: () => {
        const p = list(), front = (s, t) => { const m = Math.min(s, 1 - s), flap = 1 - m * 1.16, fold = m * .9; return Math.abs(t - flap) < .045 ? .08 : t < flap && Math.abs(t - fold) < .03 && t < .4 ? .3 : t > flap ? .8 : 9; };
        box(p, [0, 0, 0], [1.7, 1.12, .07], { front, back: 1, tone: .5 }); return p;
      }, pitch: .2, turn: -.25, roll: -.1, sway: .5, size: 1.02, y: 0,
    },
    clock: {
      make: () => {
        const p = list(), hand = (x, y, a, l) => { const X = x * Math.sin(a) + y * Math.cos(a), Y = x * Math.cos(a) - y * Math.sin(a); return X > -.06 && X < l && Math.abs(Y) < .035; };
        plate(p, (x, y) => Math.hypot(x, y) < .74, .2, { tone: (x, y) => { const r = Math.hypot(x, y), a = (Math.atan2(x, y) / TAU * 12 + 12.5) % 1; return r > .64 ? .7 : hand(x, y, -.96, .34) || hand(x, y, 1.05, .5) ? .06 : r > .5 && r < .59 && Math.abs(a - .5) < .13 ? .1 : 9; } });
        for (const s of [1, -1]) { ball(p, [s * .46, .74, 0], .23); tube(p, t => [s * (.46 + t * .16), -.6 - t * .28, 0], .055); } tube(p, t => [Math.cos(Math.PI * t) * .3, .82 + Math.sin(Math.PI * t) * .16, 0], .035); return p;
      }, pitch: .12, turn: -.3, sway: .5, size: .92, y: -.04,
    },
    laptop: {
      make: () => {
        const p = list(), rows = [.82, .5, .66, 0, .74, .38, .58, .3];
        box(p, [0, -.52, .12], [1.62, .07, 1.04], { top: (s, t) => (s > .06 && s < .94 && t > .42 && t < .92 ? ((s * 13) % 1 < .22 || (t * 11) % 1 < .3 ? 1 : .22) : Math.abs(s - .5) < .16 && t > .08 && t < .34 ? .55 : 1) });
        box(p, [0, .02, -.4], [1.62, 1.04, .05], { tilt: .3, front: (s, t) => { if (s < .05 || s > .95 || t < .07 || t > .94) return .9; const k = (.9 - t) / .1, i = Math.floor(k), a = (s - .12) / .78; return i >= 0 && k % 1 < .55 && a > 0 && a < rows[i] ? 9 : .14; } }); return p;
      }, pitch: .32, turn: -.4, sway: .4, size: .98, y: .06,
    },
    book: { make: () => { const p = list(), page = (s, t) => ((t * 1 + s * 9) % 1 < .3 ? .55 : 9), cover = (s, t) => (s < .1 ? .3 : s > .26 && s < .84 && ((t > .68 && t < .74) || (t > .58 && t < .64 && s < .66)) ? 9 : .7); box(p, [0, 0, 0], [1.14, 1.56, .3], { front: cover, back: .7, left: .5, right: (s, t) => (s < .12 || s > .88 ? .5 : (s * 7) % 1 < .3 ? .5 : 9), top: (s, t) => (t < .12 || t > .88 || s < .05 ? .5 : (t * 7) % 1 < .3 ? .5 : 9) }); return p; }, pitch: .3, turn: -.55, roll: -.08, sway: .4, size: 1, y: 0 },
    bulb: { make: () => { const p = list(); lathe(p, [[.2, -.42], [.25, -.3], [.46, -.02], [.56, .22], [.54, .46], [.42, .68], [.22, .82], [0, .86]]); lathe(p, [[0, -.92], [.1, -.9], [.17, -.82], [.21, -.8], [.21, -.42]], { wave: (a, r, y) => [1 + .05 * Math.sin(y * 48), 0, 0, Math.sin(y * 48) > 0 ? .75 : .28] }); return p; }, pitch: .2, turn: 0, roll: .3, sway: .5, size: .98, y: .02 },
    bottle: { make: () => { const p = list(); lathe(p, [[0, -.95], [.32, -.95], [.36, -.9], [.36, -.62]]); lathe(p, [[.365, -.62], [.365, .0]], { tone: 9 }); lathe(p, [[.36, 0], [.36, .16], [.28, .36], [.13, .52], [.125, .74]], { tone: .8 }); lathe(p, [[.16, .74], [.16, .96], [0, .97]], { tone: .4 }); face(p, [-.14, -.42, .372], [.28, 0, 0], [0, .06, 0], .1); face(p, [-.14, -.28, .372], [.28, 0, 0], [0, .06, 0], .1); return p; }, pitch: .18, turn: 0, roll: .16, sway: .5, size: 1, y: 0 },
    plant: {
      make: () => {
        const p = list(); lathe(p, [[.26, -.94], [.36, -.42], [.42, -.42], [.43, -.28]], { tone: .72 }); lathe(p, [[.42, -.28], [0, -.3]], { tone: .25 });
        for (let k = 0; k < 9; k++) { const a = k * 2.4, tall = 1.24 - k * .07, out = .22 + k * .062; for (let i = 0; i < 60; i++) { const t = i / 59, w = Math.sin(Math.min(1, t * 1.04) * Math.PI) ** .8 * .15, r = out * t * t * 1.5 + .03, y = -.3 + tall * (t - .32 * t * t * (.5 + k * .09)); for (let s = -1; s <= 1; s += STEP / .15) { const ca = Math.cos(a), sa = Math.sin(a); p.add(ca * r - sa * s * w, y + Math.abs(s) * .03, sa * r + ca * s * w, ca * -.5 - sa * s * .5, .8, sa * -.5 + ca * s * .5, Math.abs(s) < .14 ? .35 : 1, 1); } } }
        return p;
      }, pitch: .22, turn: 0, sway: .7, size: 1, y: -.02,
    },
    coins: { make: () => { const p = list(), T = .2, pile = (x, z, n) => { for (let i = 0; i < n; i++) { const at = [x + Math.sin(i * 2.7 + x * 9) * .05, -.72 + i * T, z]; lathe(p, [[.42, 0], [.42, .05]], { at, tone: .12 }); lathe(p, [[.42, .05], [.42, T]], { at, tone: 1.1 }); lathe(p, [[.42, T], [.34, T]], { at }); lathe(p, [[.34, T], [.3, T]], { at, tone: .3 }); lathe(p, [[.3, T], [0, T]], { at, tone: .85 }); } }; pile(-.5, 0, 7); pile(.42, -.2, 4); pile(.36, .72, 2); return p; }, pitch: .42, turn: 0, sway: .4, size: .98, y: .04 },
    suitcase: { make: () => { const p = list(), strap = (s, t) => (Math.abs(s - .24) < .045 || Math.abs(s - .76) < .045 ? .22 : Math.abs(s - .5) < .1 && t > .84 ? .2 : 1); box(p, [0, -.14, 0], [1.6, 1.1, .42], { front: strap, back: strap, top: (s, t) => (Math.abs(s - .24) < .045 || Math.abs(s - .76) < .045 ? .22 : .8) }); tube(p, t => [Math.cos(Math.PI * t) * .26, .42 + Math.min(.2, Math.sin(Math.PI * t) * .3), 0], .045); return p; }, pitch: .25, turn: -.45, sway: .4, size: .98, y: -.02 },
    parcel: { make: () => { const p = list(), tape = (s, t) => (Math.abs(s - .5) < .07 ? 9 : .72); box(p, [0, -.05, 0], [1.3, .96, 1.1], { top: tape, front: (s, t) => (Math.abs(s - .5) < .07 && t > .66 ? 9 : s > .62 && s < .92 && t > .1 && t < .36 ? ((t * 14) % 1 < .4 ? .12 : 9) : .85), tone: .8 }); return p; }, pitch: .45, turn: -.55, sway: .4, size: .96, y: 0 },
    shirt: { make: () => { const p = list(); plate(p, (x, y) => { const a = Math.abs(x); if (y < .66 && y > -.86 && a < .5 && !(y > .5 && Math.hypot(x, y - .74) < .24)) return true; const u = a - .5; return u >= -.02 && u < .44 && y < .66 - u * .62 && y > .22 - u * .5 + Math.max(0, u - .3) * .3; }, .09, { puff: .22 }); return p; }, pitch: .12, turn: 0, sway: .6, size: 1, y: .08 },
  };
  const cache = new Map();
  const get = name => { if (!cache.has(name)) cache.set(name, { ...OBJECTS[name], points: OBJECTS[name].make() }); return cache.get(name); };
  /* a drawing that came with the pack: runs of cells on the fine grid; d is a dark detail, p a pale one, m the body */
  function drawn(cells, soft) {
    const flat = cells.replace(/([ dmp])(\d+)/g, (_, c, n) => c.repeat(+n)), G = STEP * .62, N = 60, S = 2 * N + 1, at = (x, y) => flat[(N - Math.round(y / G)) * S + Math.round(x / G) + N] ?? ' ';
    const darker = (flat.match(/d/g) || []).length >= (flat.match(/p/g) || []).length, tones = { m: darker && flat.includes('d') ? 1.55 : flat.includes('p') ? .7 : 1.1, d: .07, p: 9 }, p = list();
    plate(p, (x, y) => at(x, y) !== ' ', soft ? .2 : .1, { tone: (x, y) => tones[at(x, y)] ?? 1, puff: soft ? .26 : 0, fine: 1 });
    return { points: p, pitch: .12, turn: 0, sway: .55, size: 1, y: 0 };
  }
  return { get, drawn, names: Object.keys(OBJECTS) };
})();
