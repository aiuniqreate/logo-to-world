#!/usr/bin/env node
// build.mjs - logo in, one self-contained 3D web page out. MIT, AIUNIQreate.
// node build.mjs --logo mark.svg --world neon --out site/index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WORLD_NAMES = ['neon', 'peak', 'desert', 'orbit', 'reef', 'studio'];
const here = path.dirname(fileURLToPath(import.meta.url));

export function args(argv) { const o = {}; for (let i = 0; i < argv.length; i++) { if (!argv[i].startsWith('--')) continue; const k = argv[i].slice(2), v = argv[i + 1]; if (v === undefined || v.startsWith('--')) o[k] = true; else { o[k] = v; i++; } } return o; }

/** PNG or SVG file -> SVG string, with plain warnings about anything that will not survive. */
export async function readLogo(file) {
  const notes = [], ext = path.extname(file).toLowerCase();
  if (!fs.existsSync(file)) throw new Error(`Logo not found: ${file}`);
  if (ext === '.svg') {
    const svg = fs.readFileSync(file, 'utf8');
    if (/<text[\s>]/.test(svg)) notes.push('This SVG has live text. Convert it to outlines, or that text will be missing.');
    if (/<image[\s>]/.test(svg)) notes.push('This SVG has an embedded picture. Only real vector shapes become 3D.');
    if (/Gradient/.test(svg)) notes.push('Gradients become white. Set a flat fill colour on those shapes first.');
    return { svg, notes };
  }
  if (ext !== '.png') throw new Error('Use an .svg (best) or a .png with a clear background.');
  const { PNG } = await import('pngjs'), { default: Tracer } = await import('imagetracerjs');
  const png = PNG.sync.read(fs.readFileSync(file)), { width: w, height: h, data: d } = png;
  if (Math.min(w, h) < 200) notes.push('Small PNG: edges will look rough. Use an SVG or a PNG at least 1000 px wide.');
  // See-through or flat background -> remove it before tracing.
  let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 128) clear++;
  if (clear < 0.02 * w * h) {
    const at = (x, y) => (y * w + x) * 4, c = [0, 1, 2].map((q) => (d[at(1, 1) + q] + d[at(w - 2, 1) + q] + d[at(1, h - 2) + q] + d[at(w - 2, h - 2) + q]) / 4);
    for (let i = 0; i < d.length; i += 4) if (Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]) < 60) d[i + 3] = 0;
    notes.push('No transparency found, so the corner colour was treated as background.');
  }
  // Group the visible pixels into at most six flat colours.
  const count = new Map(); for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const k = [d[i], d[i + 1], d[i + 2]].map((v) => Math.min(255, Math.round(v / 24) * 24)).join(); count.set(k, (count.get(k) ?? 0) + 1); }
  const total = [...count.values()].reduce((a, b) => a + b, 0); if (!total) throw new Error('Nothing visible in this PNG.');
  const pal = []; for (const [k, n] of [...count].sort((a, b) => b[1] - a[1])) { const c = k.split(',').map(Number); if (n > total * 0.015 && pal.length < 6 && pal.every((p) => Math.hypot(...p.map((v, i) => v - c[i])) > 70)) pal.push(c); }
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) { d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0; continue; } let b = pal[0], m = 1e9; for (const p of pal) { const e = Math.hypot(p[0] - d[i], p[1] - d[i + 1], p[2] - d[i + 2]); if (e < m) { m = e; b = p; } } [d[i], d[i + 1], d[i + 2]] = b; d[i + 3] = 255; }
  const paths = Tracer.imagedataToTracedata({ width: w, height: h, data: d }, { colorsampling: 0, pal: [{ r: 0, g: 0, b: 0, a: 0 }, ...pal.map(([r, g, b]) => ({ r: Math.min(r, 255), g: Math.min(g, 255), b: Math.min(b, 255), a: 255 }))], ltres: 1, qtres: 1, pathomit: Math.max(8, (w * h) / 40000), rightangleenhance: false, blurradius: 0 });
  let out = '';
  paths.layers.forEach((layer, li) => { const c = paths.palette[li]; if (!c.a) return; layer.forEach((s) => { if (s.isholepath) return; const draw = (q) => `M${q.segments[0].x1} ${q.segments[0].y1}` + q.segments.map((g) => (g.type === 'Q' ? `Q${g.x2} ${g.y2} ${g.x3} ${g.y3}` : `L${g.x2} ${g.y2}`)).join('') + 'Z'; out += `<path fill="rgb(${c.r},${c.g},${c.b})" fill-rule="evenodd" d="${draw(s)}${s.holechildren.map((q) => draw(layer[q])).join('')}"/>`; }); });
  if (!out) throw new Error('Could not trace this PNG. Try an SVG.');
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${out}</svg>`, notes };
}

export async function build(o) {
  if (!WORLD_NAMES.includes(o.world)) throw new Error(`--world must be one of: ${WORLD_NAMES.join(', ')}`);
  if (!o.logo && !o.text) throw new Error('Give me --logo file.svg or --text "Your Name"');
  for (const k of ['brand', 'color']) if (o[k] && !/^#[0-9a-f]{6}$/i.test(o[k])) throw new Error(`--${k} must look like #ff7a3c`);
  const { build: esbuild } = await import('esbuild');
  const { svg, notes } = o.logo ? await readLogo(o.logo) : { svg: undefined, notes: [] };
  const cfg = { world: o.world, svg, text: svg ? undefined : String(o.text), font: svg ? undefined : JSON.parse(fs.readFileSync(path.join(here, 'fonts/helvetiker_bold.typeface.json'))), brand: o.brand, color: o.color, keepBackground: !!o['keep-background'], capture: !!o.capture };
  if (cfg.font) { const g = {}; for (const c of new Set(cfg.text + '?')) { if (!cfg.font.glyphs[c] && c !== ' ') throw new Error(`The built-in font has no "${c}". Use an SVG logo instead.`); g[c] = cfg.font.glyphs[c]; } cfg.font.glyphs = g; }
  const r = await esbuild({ stdin: { contents: `import {mount} from './src/main.js';mount(document.getElementById('world'),window.LOGO_WORLD).catch(e=>{document.body.classList.add('failed');window.__error=e.message;console.error(e)});`, resolveDir: here }, bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none' });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), name = o.title ?? o.text ?? path.parse(o.logo).name;
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)}</title>
<style>html,body{margin:0;height:100%;background:#08090d}.stage{position:relative;width:100%;height:100vh;height:100svh;overflow:hidden}#world{display:block;width:100%;height:100%}.failed .stage::after{content:"This device cannot show the 3D scene.";position:absolute;inset:0;display:grid;place-items:center;color:#fff;font:16px system-ui}</style>
<div class="stage"><canvas id="world" role="img" aria-label="${esc(name)} logo as a 3D scene"></canvas></div>
<script>window.LOGO_WORLD=${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script>
<!-- Made with logo-to-world (MIT) by AIUNIQreate. Uses three.js (MIT). -->
<script>${r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></html>`;
  if (o.out) { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, html); }
  return { html, notes, bytes: Buffer.byteLength(html) };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = args(process.argv.slice(2)); o.out ??= 'logo-world.html';
  try { const r = await build(o); r.notes.forEach((n) => console.log('NOTE ', n)); console.log(`OK    ${o.out}  ${(r.bytes / 1024).toFixed(0)} KB, one file, works offline`); } catch (e) { console.error('ERROR ', e.message); process.exit(1); }
}
