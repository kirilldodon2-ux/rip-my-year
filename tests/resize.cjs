// Turning the phone and stretching the window in the middle of a visit. PW=<playwright> node tests/resize.cjs <pack.html> [picture.png]
const PW = require(process.env.PW), path = require('path'); let bad = 0; const ok = (yes, what) => { console.log(yes ? '  ok  ' : '  BAD ', what); if (!yes) bad++; };
(async () => {
  for (const engine of ['chromium', 'webkit']) {
    const b = await PW[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {}), p = await b.newPage({ viewport: { width: 390, height: 844 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto('file://' + encodeURI(path.resolve(process.argv[2]))); await p.waitForTimeout(900); await p.locator('.front .hit').click(); await p.waitForTimeout(1500);
    const fits = () => p.evaluate(() => { const a = document.querySelector('.front .hit').getBoundingClientRect(), c = document.querySelector('.front .body canvas'), bar = document.querySelector('.bar').getBoundingClientRect(); return { inside: a.left >= -1 && a.right <= innerWidth + 1 && a.top >= -1 && a.bottom <= innerHeight + 1, wide: document.documentElement.scrollWidth <= innerWidth, sharp: c.width / a.width >= devicePixelRatio * .95, bar: bar.bottom <= innerHeight + 1 && bar.right <= innerWidth + 1, open: __pack.state.open[0] }; });
    for (const [w, h] of [[844, 390], [390, 844], [1440, 900], [320, 568]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(700); const f = await fits(); ok(Object.values(f).every(Boolean), `${engine} to ${w}x${h} ${JSON.stringify(f)}`); }
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(60); await p.locator('.next').click(); await p.waitForTimeout(900); await p.locator('.front .hit').click(); await p.waitForTimeout(1500);
    ok((await p.evaluate(() => __pack.state.at + ' ' + __pack.state.open[1])) === '1 true', `${engine} a tap right after turning the phone`); ok(!errors.length, `${engine} no errors ${errors}`);
    if (process.argv[3] && engine === 'webkit') await p.screenshot({ path: process.argv[3] }); await b.close();
  }
  console.log(bad ? `${bad} bad` : 'all good'); process.exit(bad ? 1 : 0);
})();
