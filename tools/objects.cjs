// Every object on one sheet, on the dark and the light card, at both ends of its sway. PW=<playwright> node tools/objects.cjs <pack.html> <out.png> [names]
const { chromium } = require(process.env.PW), path = require('path'), fs = require('fs');
(async () => {
  const [file, out, ...names] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1900, height: 900 } });
  p.on('pageerror', e => console.log('ERROR', e.message)); await p.goto('file://' + encodeURI(path.resolve(file)));
  await p.evaluate(names => {
    const { picture, print, GW, GH, C } = __pack.dev, all = names.length ? names : Shapes.names, box = document.createElement('div'); document.body.replaceChildren(box); document.body.style.cssText = 'background:#888;margin:4px;height:auto'; box.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px';
    for (const name of all) { const o = Shapes.get(name), group = document.createElement('figure'); group.style.cssText = 'margin:0;display:flex;gap:1px;font:12px Helvetica;flex-wrap:wrap;width:' + (names.length ? 1210 : 460) + 'px';
      for (const [dark, end] of [[1, 0], [0, 1], [1, -1]]) { const t = o.sway ? end * Math.PI / 2 / .55 : 0, c = document.createElement('canvas'), k = names.length ? .8 : .3; c.width = 500 * k * 2; c.height = 440 * k * 2; c.style.width = 500 * k + 'px'; const x = c.getContext('2d'); x.fillStyle = dark ? C.ink : C.paper; x.fillRect(0, 0, c.width, c.height); const pic = picture({ big: 'What', say: 'letters from the card', picture: { object: name } }, !!dark); pic.draw(t, 0); print(x, pic, GW * k * 2, GH * k * 2, dark ? C.table : C.ink, !!dark); group.append(c); }
      const cap = document.createElement('figcaption'); cap.textContent = name + ' ' + o.points.length; group.append(cap); box.append(group); }
  }, names);
  await p.screenshot({ path: out, fullPage: true }); await b.close();
})();
