// A vertical film of the pack being opened, 30 frames a second however busy the computer is: the page lives on a clock this script moves,
// one frame per picture (timers, frames and running transitions alike).
// PW=<playwright> node tools/film.cjs <pack.html> <out.mp4> [seconds, for a short test]
const { chromium } = require(process.env.PW); const path = require('path'), { spawn } = require('child_process');
(async () => {
  const [file, out, limit = 1e9] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome' }), STEP = 1000 / 30;
  const c = await b.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true }), p = await c.newPage();
  await p.clock.install({ time: 0 }); await p.goto('file://' + encodeURI(path.resolve(file))); await p.clock.pauseAt(1000);
  const press = q => p.evaluate(q => document.querySelector(q).click(), q), N = await p.locator('.card').count();
  const plan = [[900, null]]; for (let i = 0; i < N; i++) { plan.push([i ? 1900 : 2500, () => press('.front .hit')]); if (i === 0 || i === 4) plan.push([2000, () => press('.front .hit')]); plan.push([i === N - 1 ? 1000 : 700, () => press('.next')]); }
  plan.push([2600, 'scroll']);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=1080:1920,format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  let n = 0, owed = 0; const t0 = Date.now();
  const tick = async () => {
    owed += STEP; const whole = Math.floor(owed); owed -= whole; await p.clock.runFor(whole);
    await p.evaluate(step => { for (const a of document.getAnimations()) { if (a.at === undefined) { a.pause(); a.at = 0; } a.at += step; if (a.at >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = a.at; } }, STEP);
    const pic = await p.screenshot({ type: 'jpeg', quality: 93 }); if (!ff.stdin.write(pic)) await new Promise(r => ff.stdin.once('drain', r)); n++;
  };
  loop: for (const [ms, act] of plan) {
    if (typeof act === 'function') await act();
    const frames = Math.round(ms / STEP); for (let i = 0; i < frames; i++) {
      if (act === 'scroll') await p.evaluate(k => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * k * k * (3 - 2 * k)), Math.min(1, i / (frames * .8)));
      await tick(); if (n * STEP >= limit * 1000) break loop;
    }
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(n, 'frames,', (n / 30).toFixed(1), 's of film, made in', ((Date.now() - t0) / 1000).toFixed(0), 's'); await b.close();
})();
