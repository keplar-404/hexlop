// Playwright headless render → webm → mp4 (libx264) pipeline
// Usage: node record.mjs
//
// Tune these constants:
//   - VIEWPORT: canvas size (must match body width/height in index.html)
//   - DURATION_MS: recording duration in ms (add ~1s buffer past your last animation frame)
//   - OUT_NAME: output filename

import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const execp = promisify(exec);

// ================ Config ================
const VIEWPORT = { width: 1080, height: 1920 };   // 9:16 portrait (TikTok / Reels / Shorts)
// const VIEWPORT = { width: 1920, height: 1080 }; // 16:9 landscape (YouTube / web)
// const VIEWPORT = { width: 1080, height: 1080 }; // 1:1 square (Instagram feed)

const DURATION_MS = 16000;  // 15s animation + 1s first-frame buffer
const OUT_NAME = 'output.mp4';
const OUT_DIR = path.join(__dirname, 'out');
// ========================================

fs.mkdirSync(OUT_DIR, { recursive: true });

async function main() {
  console.log('▶ Launching Playwright Chromium (headless)…');
  const browser = await chromium.launch({ args: ['--disable-web-security'] });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    recordVideo: { dir: OUT_DIR, size: VIEWPORT },
  });
  const page = await context.newPage();
  const url = 'file://' + path.join(__dirname, 'index.html');
  console.log(`▶ Loading ${url}`);
  await page.goto(url, { waitUntil: 'load' });

  // Wait for every <img> to decode so we don't record empty image slots
  await page.evaluate(async () => {
    const imgs = Array.from(document.images);
    await Promise.all(
      imgs.map(img => img.complete ? Promise.resolve()
                                    : new Promise(r => { img.onload = img.onerror = r; }))
    );
  });

  console.log(`▶ Recording… ${DURATION_MS / 1000}s`);
  await page.waitForTimeout(DURATION_MS);

  await context.close();
  await browser.close();

  // Find the webm Playwright just wrote
  const webms = fs.readdirSync(OUT_DIR).filter(f => f.endsWith('.webm'));
  if (webms.length === 0) throw new Error('No webm produced');
  const webm = webms.map(f => ({ f, t: fs.statSync(path.join(OUT_DIR, f)).mtimeMs }))
                   .sort((a, b) => b.t - a.t)[0].f;
  const webmPath = path.join(OUT_DIR, webm);
  const mp4Path  = path.join(OUT_DIR, OUT_NAME);

  console.log('▶ Transcoding webm → mp4 (libx264)…');
  await execp(
    `ffmpeg -y -i "${webmPath}" -c:v libx264 -preset slow -crf 20 ` +
    `-pix_fmt yuv420p -movflags +faststart "${mp4Path}"`
  );
  fs.unlinkSync(webmPath);

  const sizeMB = (fs.statSync(mp4Path).size / 1024 / 1024).toFixed(2);
  console.log(`✓ Done: ${mp4Path}  (${sizeMB} MB)`);
}

main().catch(err => { console.error('❌', err); process.exit(1); });
