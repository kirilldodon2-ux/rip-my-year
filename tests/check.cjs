// Behaves badly on purpose and counts what goes wrong. PW=<playwright> node tests/check.cjs <pack.html>
const { chromium, webkit } = require(process.env.PW); const path = require('path');
const url = 'file://' + encodeURI(path.resolve(process.argv[2])); let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + text); };
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }, desk = { viewport: { width: 1440, height: 900 } };
(async () => {
  for (const [name, type, opt] of [['Chrome', chromium, { channel: 'chrome' }], ['WebKit', webkit, {}]]) {
    const b = await type.launch(opt); console.log(name);
    for (const [size, ctx] of [['desk', desk], ['phone', phone], ['small phone', { ...phone, viewport: { width: 320, height: 568 } }], ['phone on its side', { ...phone, viewport: { width: 844, height: 390 } }], ['tablet', { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2 }]]) {
      const c = await b.newContext(ctx), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.on('request', r => /^(https?|wss?):/.test(r.url()) && errors.push('network ' + r.url()));
      await p.goto(url); await p.waitForTimeout(size === 'desk' ? 1100 : 60); const st = () => p.evaluate(() => __pack.state), hit = () => p.evaluate(() => document.querySelector('.front .hit').click());
      if (size !== 'desk') { await hit(); say((await st()).open[0], `${size}: the very first tap opens, 60 ms after loading`); }
      const fits = () => p.evaluate(() => { const r = [...document.querySelectorAll('.card:not(.gone) .hit, .bar button:not([hidden]):not(:disabled), .top')].map(e => e.getBoundingClientRect()), W = document.documentElement; return { wide: W.scrollWidth <= W.clientWidth, seen: r.every(q => q.left >= -W.clientWidth * .02 && q.right <= W.clientWidth * 1.04), over: (() => { const f = document.querySelector('.front .hit'), t = document.querySelector('.bar .next'); if (!f || t.hidden) return true; const a = f.getBoundingClientRect(), z = t.getBoundingClientRect(); return a.bottom * 1 + a.height * .05 <= z.top + 2 && a.top > 30; })() }; });
      await p.waitForTimeout(900); let f = await fits(); say(f.wide && f.seen && f.over, `${size}: nothing sticks out or covers the buttons ${JSON.stringify(f)}`);
      if (size === 'desk') {
        await hit(); await p.waitForTimeout(1500); await p.evaluate(() => { window.__n = 0; new MutationObserver(m => { for (const x of m) if ((x.oldValue || '').includes('near') !== x.target.className.includes('near')) __n++; }).observe(document.querySelector('.front'), { attributes: true, attributeOldValue: true, attributeFilter: ['class'] }); });
        const r = await p.evaluate(() => { const q = document.querySelector('.front .hit').getBoundingClientRect(); return [q.left, q.right, q.top, q.bottom]; }), cx = (r[0] + r[1]) / 2, cy = (r[2] + r[3]) / 2;
        for (const [edge, x, y] of [['left', r[0] + 2, cy], ['right', r[1] - 2, cy], ['top', cx, r[2] + 2], ['bottom', cx, r[3] - 2]]) { await p.mouse.move(4, 500); await p.waitForTimeout(250); await p.evaluate(() => { __n = 0; }); for (let i = 0; i < 30; i++) { await p.mouse.move(x + (i % 2) * .5, y); await p.waitForTimeout(25); } await p.mouse.move(4, 500); await p.waitForTimeout(250); const n = await p.evaluate(() => __n); say(n === 2, `pointer resting on the ${edge} edge: leans once, rests once (${n})`); }
      }
      // open, turn, hurry: taps every 40 ms, swipes, arrows
      for (let i = 0; i < 25; i++) { await hit(); await p.waitForTimeout(40); if (i % 6 === 5) await p.keyboard.press('ArrowRight'); if (i % 11 === 10) await p.keyboard.press('ArrowLeft'); }
      await p.waitForTimeout(1500); const calm = await p.evaluate(() => { const f = document.querySelector('.front'), s = __pack.state; if (!f) return { ok: true }; const v = [...f.querySelectorAll('.body > canvas:not([hidden])')].map(c => c.className || 'face').length; return { ok: s.open[s.at] ? (s.turned[s.at] ? v === 1 : v === 2) : f.classList.contains('sealed'), v, s }; }); say(calm.ok, `${size}: 25 hurried taps, the right side is up`);
      // light: at most one soft shadow per card, none on text, no filters or blends anywhere
      const light = await p.evaluate(() => { let filters = 0, worst = 0; for (const e of document.querySelectorAll('main *')) { const s = getComputedStyle(e); if (s.filter !== 'none' || s.mixBlendMode !== 'normal' || s.textShadow !== 'none' || (s.backdropFilter || 'none') !== 'none') filters++; } for (const q of document.querySelectorAll('.card')) worst = Math.max(worst, [q, ...q.querySelectorAll('*')].filter(e => getComputedStyle(e).boxShadow !== 'none').length); return { filters, worst }; }); say(!light.filters && light.worst <= 1, `${size}: one soft shadow per card, no filters, no blends`);
      const running = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && !a.effect.target?.closest('.front')).length); say(!running, `${size}: only the front card moves`);
      await p.evaluate(() => { if (!__pack.state.wide) document.querySelector('.bar .all').click(); }); await p.waitForTimeout(900); f = await fits(); say(f.wide && f.seen, `${size}: all cards on the table, the page itself scrolls`);
      say(!errors.length, `${size}: no errors, no network ${errors.slice(0, 2)}`); await c.close();
    }
    const c = await b.newContext({ ...phone, reducedMotion: 'reduce' }), p = await c.newPage(); await p.goto(url); await p.waitForTimeout(200); await p.evaluate(() => document.querySelector('.front .hit').click()); await p.waitForTimeout(120); say(await p.evaluate(() => __pack.state.open[0] && document.querySelector('.burst').hidden && !document.getAnimations().length), 'reduced motion: opens at once, nothing flies'); await c.close();
    const n = await b.newContext({ javaScriptEnabled: false }), q = await n.newPage(); await q.goto(url); const seen = await q.locator('main').innerText(), told = JSON.parse(await q.locator('#pack').textContent()).cards; say(told.every(c => seen.includes(c.big) && c.rows.every(r => seen.includes(r[1]))), 'without scripts: still a readable page'); await n.close(); await b.close();
  }
  console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
})();
