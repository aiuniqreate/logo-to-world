// main.js - mounts one world on a canvas. MIT, AIUNIQreate.
import * as T from 'three';
import { buildLogo, brandColor } from './logo.js';
import { WORLDS } from './worlds.js';
import { finish, LOOP } from './kit.js';

export async function createWorld(canvas, cfg) {
  const world = WORLDS[cfg.world];
  if (!world) throw new Error(`Unknown world "${cfg.world}". Choose: ${Object.keys(WORLDS).join(', ')}`);
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!cfg.capture });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, 0.1, 400);
  const src = { svg: cfg.svg, text: cfg.text, font: cfg.font, color: cfg.color ?? '#ffffff', keepBackground: cfg.keepBackground };
  const probe = buildLogo({ ...src, material: () => new T.MeshBasicMaterial() });
  const brand = cfg.brand ? new T.Color(cfg.brand) : brandColor(probe.userData.colors, cfg.world === 'studio' ? '#a59c90' : '#ff7a3c');
  let logoW = 6;
  // Text with no colour of its own takes the brand colour.
  if (cfg.text && !cfg.color) src.color = '#' + brand.getHexString();
  const w = world({ scene, renderer, brand, make: (o) => { const g = buildLogo({ ...src, ...o }); logoW = g.userData.w; return g; } });
  renderer.toneMapping = w.tone; renderer.toneMappingExposure = w.exposure;
  let post, mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const resize = (cssW, cssH, ratio = 1) => {
    renderer.setPixelRatio(ratio); renderer.setSize(cssW, cssH, false); const a = cssW / cssH; camera.aspect = a;
    // Keep the whole logo in frame on tall screens by widening the lens, never by cropping it.
    const [p, l] = w.cam(0), fit = (logoW * 0.64) / p.distanceTo(l) / a;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.max(Math.tan(T.MathUtils.degToRad(w.fov) / 2), fit))); camera.updateProjectionMatrix();
    const s = renderer.getDrawingBufferSize(new T.Vector2()); if (post) post.resize(s.x, s.y); else post = finish(renderer, scene, camera, w.finish);
  };
  const frame = (t) => {
    t = ((t % LOOP) + LOOP) % LOOP; w.update(t); const [p, l] = w.cam(t);
    p.x += mouse.sx * 1.1; p.y += -mouse.sy * 0.45; camera.position.copy(p); camera.lookAt(l); post.render(t);
  };
  return { renderer, scene, camera, resize, frame, LOOP, brand: '#' + brand.getHexString(), mouse };
}

export async function mount(canvas, cfg) {
  const app = await createWorld(canvas, cfg);
  if (cfg.capture) { window.__world = app; return app; }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, host = canvas.parentElement;
  let ratio = Math.min(devicePixelRatio, 2), seen = true, slow = 0, last = 0;
  const fit = () => { app.resize(host.clientWidth, host.clientHeight, ratio); if (still) app.frame(1.2); };
  new ResizeObserver(fit).observe(host); fit();
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(canvas);
  if (still) return app;
  addEventListener('pointermove', (e) => { app.mouse.x = (e.clientX / innerWidth) * 2 - 1; app.mouse.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  const loop = (ms) => {
    requestAnimationFrame(loop); if (!seen || document.hidden) { last = 0; return; }
    // Drop resolution instead of dropping frames.
    if (last) { const d = ms - last; slow = d > 27 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 24 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); slow = 0; fit(); } } last = ms;
    app.mouse.sx += (app.mouse.x - app.mouse.sx) * 0.04; app.mouse.sy += (app.mouse.y - app.mouse.sy) * 0.04; app.frame(ms / 1000);
  };
  requestAnimationFrame(loop); return app;
}
