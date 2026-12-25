// logo.js - turns an SVG string or plain text into real 3D geometry. MIT, AIUNIQreate.
import * as T from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';

const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

function shapesFromSVG(svg, keepBackground) {
  const data = new SVGLoader().parse(svg);
  const layers = [];
  const all = new T.Box2();
  for (const path of data.paths) {
    const st = path.userData.style;
    if (st.fill && st.fill !== 'none' && st.fillOpacity !== 0) {
      const shapes = SVGLoader.createShapes(path);
      const box = new T.Box2();
      shapes.forEach((s) => s.getPoints(8).forEach((p) => box.expandByPoint(p)));
      if (!shapes.length || box.isEmpty()) continue;
      all.union(box);
      layers.push({ kind: 'fill', color: new T.Color().setStyle(/^url/.test(st.fill) ? '#ffffff' : st.fill), shapes, box });
    }
    if (st.stroke && st.stroke !== 'none' && st.strokeWidth > 0) {
      for (const sub of path.subPaths) {
        const pts = sub.getPoints(24);
        if (pts.length < 2) continue;
        const box = new T.Box2().setFromPoints(pts);
        all.union(box);
        layers.push({ kind: 'stroke', color: new T.Color().setStyle(st.stroke), pts, w: st.strokeWidth, box });
      }
    }
  }
  // A plain rectangle or tile behind the mark is a background, not part of the logo.
  if (!keepBackground && layers.length > 1) {
    const a = all.getSize(new T.Vector2()), f = layers[0], s = f.box.getSize(new T.Vector2());
    if (f.kind === 'fill' && s.x * s.y > 0.96 * a.x * a.y && f.shapes.length === 1 && !f.shapes[0].holes.length) {
      const area = Math.abs(T.ShapeUtils.area(f.shapes[0].getPoints(8)));
      if (area > 0.86 * s.x * s.y) layers.shift();
    }
  }
  return { layers, flip: true };
}

function shapesFromText(text, fontJson, color) {
  const shapes = new Font(fontJson).generateShapes(text, 100);
  return { layers: [{ kind: 'fill', color: new T.Color(color), shapes }], flip: false };
}

/** Returns a Group centred on x, standing on y = 0, front facing +z, fitted inside maxW x maxH. */
export function buildLogo({ svg, text, font, color = '#ffffff', maxW = 6, maxH = 3, depth = 0.5, bevel = 1, keepBackground = false, material }) {
  const { layers, flip } = svg ? shapesFromSVG(svg, keepBackground) : shapesFromText(text, font, color);
  if (!layers.length) throw new Error('No filled or stroked shapes found in this logo. Convert text to outlines and try again.');
  const probe = new T.Box2();
  for (const l of layers) (l.kind === 'fill' ? l.shapes.flatMap((s) => s.getPoints(8)) : l.pts).forEach((p) => probe.expandByPoint(p));
  const size = probe.getSize(new T.Vector2()), k = Math.min(maxW / size.x, maxH / size.y);
  const group = new T.Group();
  layers.forEach((l, i) => {
    const step = i * 0.035 * depth, d = (depth + step) / k;
    let geo;
    if (l.kind === 'fill') {
      const b = 0.035 * depth * bevel / k;
      geo = new T.ExtrudeGeometry(l.shapes, { depth: d - b, curveSegments: 20, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.7, bevelOffset: -b * 0.7, bevelSegments: 4 });
    } else {
      const closed = l.pts[0].distanceTo(l.pts.at(-1)) < 1e-3;
      const curve = new T.CurvePath();
      for (let j = 1; j < l.pts.length; j++) if (l.pts[j].distanceTo(l.pts[j - 1]) > 1e-6) curve.add(new T.LineCurve3(new T.Vector3(l.pts[j - 1].x, l.pts[j - 1].y, d / 2), new T.Vector3(l.pts[j].x, l.pts[j].y, d / 2)));
      geo = new T.TubeGeometry(curve, Math.min(600, l.pts.length * 6), l.w / 2, 14, closed);
      if (!closed) for (const p of [l.pts[0], l.pts.at(-1)]) { const c = new T.Mesh(new T.SphereGeometry(l.w / 2, 16, 12), material(l.color, i)); c.position.set(p.x, p.y, d / 2); c.castShadow = c.receiveShadow = true; group.add(c); }
    }
    const m = new T.Mesh(geo, material(l.color, i));
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  });
  const c = probe.getCenter(new T.Vector2());
  group.children.forEach((m) => { m.position.x -= c.x; m.position.y -= flip ? probe.max.y : probe.min.y; });
  const out = new T.Group();
  group.scale.set(k, flip ? -k : k, k);
  out.add(group);
  out.userData = { w: size.x * k, h: size.y * k, depth, colors: layers.map((l) => l.color) };
  return out;
}

/** The colour that stands for the brand: the most saturated one that is not near black or white. */
export function brandColor(colors, fallback = '#ff7a3c') {
  let best = null, score = 0.12;
  for (const c of colors) { const h = {}; c.getHSL(h); const s = h.s * (1 - Math.abs(h.l - 0.5) * 1.2); if (s > score) { score = s; best = c; } }
  return (best ?? new T.Color(fallback)).clone();
}
export { lum };
