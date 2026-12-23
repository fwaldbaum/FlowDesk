// Renders index.html frame by frame: node render.mjs <out.mp4> <poster.webp>  |  node render.mjs stills <dir>
import { createRequire } from 'module';
import { spawn, execFileSync } from 'child_process';
const { chromium } = createRequire('/opt/')('playwright');
const [out, poster] = process.argv.slice(2), FPS = 30;
const browser = await chromium.launch();
const pages = await Promise.all([0, 1, 2, 3].map(async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto('file://' + new URL('index.html', import.meta.url).pathname);
  await page.evaluate(() => document.fonts.ready);
  return page;
}));
const total = await pages[0].evaluate(() => window.TOTAL);
const shot = async (page, t) => { await page.evaluate((x) => window.seek(x), t); return page.screenshot({ type: 'jpeg', quality: 96 }); };
if (out === 'stills') {
  const fs = await import('fs');
  for (let i = 0; i < 12; i++) fs.writeFileSync(`${poster}/${String(i).padStart(2, '0')}.jpg`, await shot(pages[0], await pages[0].evaluate((k) => T[k].at + T[k][0] - 0.55, i)));
} else {
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round(total * FPS);
  for (let i = 0; i < n; i += 4) for (const jpg of await Promise.all(pages.map((p, k) => i + k < n && shot(p, (i + k) / FPS)))) if (jpg) ff.stdin.write(jpg);
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '2', '-i', out, '-frames:v', '1', '-vf', 'scale=960:-1', poster]);
}
console.log(total);
await browser.close();
