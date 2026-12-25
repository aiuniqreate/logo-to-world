#!/usr/bin/env node
// capture.mjs - pictures and a seamless 8 second loop from any world. MIT, AIUNIQreate.
// node capture.mjs --logo mark.svg --world neon --still out.jpg [--at 1.2] [--size 1920x1080]
// node capture.mjs --logo mark.svg --world neon --video out.mp4 [--size 1080x1920] [--fps 30]
// node capture.mjs --logo mark.svg --all out-folder        one still of every world
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { args, build, WORLD_NAMES } from './build.mjs';

const o = args(process.argv.slice(2)), [W, H] = (o.size ?? '1920x1080').split('x').map(Number);
if (!W || !H || W % 2 || H % 2) { console.error('ERROR  --size needs two even numbers, like 1920x1080'); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'logo-world-'));
const gpu = process.platform === 'darwin' ? ['--use-angle=metal'] : [];
const open = async () => { const a = { headless: true, args: [...gpu, '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] }; for (const x of [{ channel: 'chrome' }, { channel: 'msedge' }, {}]) try { return await chromium.launch({ ...a, ...x }); } catch {} throw new Error('Chrome was not found. Install Google Chrome, or run: npx playwright-core install chromium'); };
const browser = await open(); let failed = false;
const load = async (world) => {
  const file = path.join(tmp, world + '.html'); const r = await build({ ...o, world, capture: true, out: file }); r.notes.forEach((n) => console.log('NOTE ', n));
  const p = await browser.newPage({ viewport: { width: 400, height: 300 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(pathToFileURL(file).href); await p.waitForFunction(() => window.__world || window.__error, null, { timeout: 90000 }); const bad = await p.evaluate(() => window.__error); if (bad) throw new Error(bad);
  await p.evaluate(([w, h]) => { window.__world.resize(w, h, 1); window.__world.frame(0); }, [W, H]);
  if (errs.length) throw new Error(errs[0].slice(0, 900)); return p;
};
const shot = async (p, t, type = 'image/jpeg') => Buffer.from((await p.evaluate(([t, type]) => { window.__world.frame(t); return window.__world.renderer.domElement.toDataURL(type, 0.94); }, [t, type])).split(',')[1], 'base64');
const save = (f, b) => { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(f, b); console.log('OK   ', f); };
try {
  if (o.all) { const dir = o.all === true ? 'worlds' : o.all; for (const w of WORLD_NAMES) { const p = await load(w); save(path.join(dir, w + '.jpg'), await shot(p, +(o.at ?? 1.2))); await p.close(); } }
  if (o.still || o.video) {
    const p = await load(o.world);
    if (o.still) save(o.still, await shot(p, +(o.at ?? 1.2), /png$/i.test(o.still) ? 'image/png' : 'image/jpeg'));
    if (o.video) {
      const fps = +(o.fps ?? 30), n = Math.round(8 * fps); fs.mkdirSync(path.dirname(path.resolve(o.video)), { recursive: true });
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', o.video], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((ok, no) => { ff.on('error', () => no(new Error('ffmpeg was not found. Install it, or use --still.'))); ff.on('close', (c) => (c ? no(new Error('ffmpeg failed')) : ok())); });
      done.catch(() => {}); ff.stdin.on('error', () => {});
      for (let i = 0; i < n; i++) { const b = await shot(p, i / fps); if (!ff.stdin.write(b)) await Promise.race([new Promise((r) => ff.stdin.once('drain', r)), done]); }
      ff.stdin.end(); await done; console.log('OK   ', o.video, `${n} frames, loops with no jump`);
    }
  }
} catch (e) { failed = true; console.error('ERROR ', e.message); }
await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(failed ? 1 : 0);
