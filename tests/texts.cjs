// How was every text set? Reads the engine's own record: nothing may be wider or taller than its box, nothing may get too small to read.
// PW=<playwright> node tests/texts.cjs <pack.html>...
const PW = require(process.env.PW), path = require('path');
const LEAST = { ask: 34, big: 60, say: 20, title: 26, source: 14.5, rows: 15, pack: 30 }; // card units, 500 across; a phone shows a card about 330 px wide
(async () => {
  let bad = 0;
  for (const engine of ['chromium', 'webkit']) {
    const b = await PW[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
    for (const file of process.argv.slice(2)) {
      const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
      await p.goto('file://' + encodeURI(path.resolve(file))); await p.waitForTimeout(900);
      const set = await p.evaluate(async () => { const n = document.querySelectorAll('.card').length; for (let i = 0; i < n; i++) __pack.still(i), __pack.still(i, 'back'); return __pack.set; });
      const least = {}, out = []; for (const s of set) { least[s.name] = Math.min(least[s.name] ?? 1e9, s.size); if (s.wide > 1.001 || s.tall > 1.001) out.push(s); }
      const small = Object.keys(LEAST).filter(k => !(least[k] >= LEAST[k])); if (out.length || small.length || errors.length) bad++;
      console.log(engine.padEnd(9), path.basename(file).padEnd(12), Object.entries(least).map(([k, v]) => `${k} ${v.toFixed(1)}`).join('  '), out.length ? 'OUT OF BOX ' + JSON.stringify(out.slice(0, 3)) : '', small.length ? 'TOO SMALL ' + small : '', errors.length ? errors : ''); await p.close();
    }
    await b.close();
  }
  console.log(bad ? `${bad} bad` : 'all good'); process.exit(bad ? 1 : 0);
})();
