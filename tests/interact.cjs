// Real fingers, keys and the Save button. PW=<playwright> node tests/interact.cjs <pack.html>
const { chromium, webkit } = require(process.env.PW); const path = require('path'), fs = require('fs');
const url = 'file://' + encodeURI(path.resolve(process.argv[2])); let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + t); };
(async () => {
  for (const [name, type, opt] of [['Chrome', chromium, { channel: 'chrome' }], ['WebKit', webkit, {}]]) {
    const b = await type.launch(opt); console.log(name); const st = p => p.evaluate(() => __pack.state);
    { // keyboard only
      const c = await b.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true }), p = await c.newPage(); await p.goto(url); await p.waitForTimeout(1200);
      const tab = name === 'WebKit' ? 'Alt+Tab' : 'Tab'; await p.keyboard.press(tab); say(await p.evaluate(() => document.activeElement === document.querySelector('.front .hit')), 'Tab: the front card gets the focus first');
      await p.keyboard.press('Enter'); await p.waitForTimeout(700); say((await st(p)).open[0], 'Enter opens'); await p.keyboard.press('Space'); await p.waitForTimeout(700); say((await st(p)).turned[0], 'Space turns it over');
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(700); let s = await st(p); say(s.at === 1 && !s.turned[0], 'arrow: next card, the last one lies face up'); say(await p.evaluate(() => document.activeElement === document.querySelector('.front .hit')), 'the focus follows the front card');
      const seen = []; for (let i = 0; i < 6; i++) { await p.keyboard.press(tab); seen.push(await p.evaluate(() => document.activeElement === document.body ? 'page' : document.activeElement.textContent || document.activeElement.className)); } say(seen.includes('Next') && seen.includes('Back') && !seen.includes('Save'), 'Tab walks the buttons, hidden ones are skipped: ' + seen.join(', '));
      await p.evaluate(() => document.querySelector('.front .hit').focus()); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
      const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('.bar .save')]); const f = await d.path(), h = fs.readFileSync(f); say(h.readUInt32BE(16) === 1080 && h.readUInt32BE(20) === 1920, `Save: ${d.suggestedFilename()} ${h.readUInt32BE(16)}x${h.readUInt32BE(20)}, ${h.length >> 10} KB`); await c.close();
    }
    if (type === chromium) { // a real finger, through the browser's own touch input
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), cdp = await c.newCDPSession(p); await p.goto(url); await p.waitForTimeout(1200);
      const finger = async (x0, y0, x1, y1, ms = 160, end = 'touchEnd') => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] }); for (let i = 1; i <= 8; i++) { await p.waitForTimeout(ms / 8); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }] }); } await cdp.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] }); await p.waitForTimeout(700); };
      await finger(300, 420, 90, 425); let s = await st(p); say(s.at === 1 && !s.open[0] && !s.open[1], 'swipe left: next card, nothing opened by accident'); await finger(90, 420, 300, 415); s = await st(p); say(s.at === 0, 'swipe right: back');
      await finger(300, 420, 262, 422, 500); s = await st(p); say(s.at === 0 && !s.open[0], 'a small slow pull springs back'); await finger(90, 420, 320, 420); s = await st(p); say(s.at === 0, 'swipe right on the first card: stays');
      await p.touchscreen.tap(195, 420); await p.waitForTimeout(900); say((await st(p)).open[0], 'tap opens'); await p.touchscreen.tap(195, 420); await p.waitForTimeout(700); say((await st(p)).turned[0], 'tap turns');
      await finger(300, 420, 200, 420, 300, 'touchCancel'); s = await st(p); say(s.at === 0 && await p.evaluate(() => !document.querySelector('.held')), 'a call comes in mid-swipe: the card goes home');
      await p.locator('.bar .all').tap(); await p.waitForTimeout(900); const y = await p.evaluate(() => scrollY); await finger(195, 600, 195, 200, 250); say(await p.evaluate(() => scrollY) > y + 100 && (await st(p)).wide, 'all cards: a finger on a card scrolls the page'); await c.close();
    }
    await b.close();
  }
  console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
})();
