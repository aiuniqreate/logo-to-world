// worlds.js - six places a logo can live. Each returns { update(t), cam(t) -> [position, target], fov, finish, tone, exposure }.
import * as T from 'three';
import { LOOP, TAU, wave, rng, fbm, ridge, noise, detail, sky, environment, sun, terrain, wetFloor, particles } from './kit.js';
import { brandColor, lum } from './logo.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const std = (o) => new T.MeshStandardMaterial(o);
const phys = (o) => new T.MeshPhysicalMaterial(o);
// Keep the brand hue but stop near-black marks from vanishing on dark sets.
const lift = (c, min) => { const k = c.clone(), h = {}; k.getHSL(h); if (lum(k) < min) k.setHSL(h.h, h.s, Math.max(h.l, 0.62)); if (h.s < 0.08 && lum(c) < min) k.set('#f4f4f6'); return k; };
const brighten = (c, l = 0.6) => { const h = {}; c.getHSL(h); return new T.Color().setHSL(h.h, Math.min(1, h.s * 1.05), Math.max(l, h.l)); };
const place = (scene, logo, x, y, z) => { logo.position.set(x, y, z); scene.add(logo); return logo; };

/** Someone standing there, so the size of the logo reads at once. */
function person(scene, x, y, z, h = 0.36, coat = '#20242c') {
  const g = new T.Group(), m = std({ color: coat, roughness: 0.9 }), s = std({ color: '#c99a78', roughness: 0.8 });
  const add = (geo, mat, px, py, pz, rx = 0, rz = 0) => { const q = new T.Mesh(geo, mat); q.position.set(px, py, pz); q.rotation.set(rx, 0, rz); q.castShadow = true; g.add(q); };
  add(new T.CapsuleGeometry(0.07, 0.4, 6, 12), m, -0.085, 0.27, 0.03, -0.08); add(new T.CapsuleGeometry(0.07, 0.4, 6, 12), m, 0.085, 0.27, -0.03, 0.08);
  add(new T.CapsuleGeometry(0.17, 0.36, 8, 16), m, 0, 0.74, 0); add(new T.CapsuleGeometry(0.052, 0.4, 6, 10), m, -0.225, 0.72, 0, 0.06, -0.12); add(new T.CapsuleGeometry(0.052, 0.4, 6, 10), m, 0.225, 0.72, 0, -0.06, 0.12);
  add(new T.SphereGeometry(0.105, 18, 14), s, 0, 1.12, 0); add(new T.SphereGeometry(0.118, 18, 14, 0, TAU, 0, 1.7), m, 0, 1.135, 0, 0.35);
  g.scale.setScalar(h / 1.24); g.position.set(x, y, z); scene.add(g); return g;
}

function neon({ scene, renderer, make, brand }) {
  const glow = brighten(brand), alt = new T.Color().setHSL((glow.getHSL({}).h + 0.45) % 1, 0.75, 0.55), R = rng(11);
  scene.fog = new T.FogExp2('#0d0f1d', 0.03); scene.background = new T.Color('#0d0f1d');
  environment(renderer, scene, '#04050a', [[glow, 5, 0, 5, -6, 9, 4], [alt, 3, -9, 4, 3, 3, 8], ['#8fa8ff', 1.4, 0, 12, 3, 14, 6]], 0.5);
  const logo = place(scene, make({ maxW: 6.6, maxH: 3.1, depth: 0.42, material: (c) => { const l = lift(c, 0.06); return std({ color: l.clone().multiplyScalar(0.25), emissive: l, emissiveIntensity: 0.95, roughness: 1, envMapIntensity: 0 }); } }), 0, 0, 0);
  logo.position.y = 3.55 - logo.userData.h / 2;
  const { w, h } = logo.userData;
  // The sign's frame and the cables that hold it.
  const steel = std({ color: '#23262e', metalness: 0.85, roughness: 0.42 });
  const bar = (x, y, z, sx, sy, sz) => { const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), steel); m.position.set(x, y, z); m.castShadow = true; scene.add(m); };
  const top = 3.55 + h / 2 + 0.34;
  bar(0, top, -0.2, w + 5, 0.1, 0.1); bar(0, 3.55, -0.24, w * 0.96, 0.07, 0.07);
  for (const x of [-0.42, -0.14, 0.14, 0.42]) bar(x * w, (top + 3.55 - h * 0.3) / 2, -0.26, 0.045, top - 3.55 + h * 0.3, 0.045);
  // Street walls: lit windows, brand-coloured strips, shopfronts.
  const wall = detail(std({ color: '#232631', roughness: 0.82 }), `
    vec2 g=abs(wn.x)>.5?wP.zy:wP.xy; float side=step(abs(wn.y),.5);
    col*=.62+.6*fb(g*vec2(1.4,.5)); vec2 c=vec2(g.x*1.05,g.y*.72); vec2 id=floor(c),f=fract(c);
    float win=step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.86)*side*step(1.7,wP.y); float r=h21(id+floor(wP.x*.13)*7.);
    float mull=step(.03,abs(f.x-.5)); vec3 wc=mix(vec3(1.,.62,.3),vec3(.5,.72,1.),step(.62,h21(id+4.)));
    float cur=.45+.55*smoothstep(.25,.8,f.y+.3*vn(c*9.)); col=mix(col,vec3(.03),win); rough=mix(rough,.12,win);
    glow=wc*win*mull*step(.74,r)*(.08+.55*pow(h21(id+9.),2.))*cur*exp(-max(0.,wP.y-7.)*.12);
    float shop=side*step(.35,wP.y)*step(wP.y,1.45)*step(.08,fract(g.x*.4)); glow+=shop*mix(vec3(1.,.55,.25),vec3(.3,.7,1.),h21(vec2(floor(g.x*.4),3.)))*(.07+.6*step(.6,h21(vec2(floor(g.x*.4),8.))))*(.35+.65*vn(g*vec2(7.,3.)));`);
  const box = new T.BoxGeometry(1, 1, 1);
  for (const s of [-1, 1]) for (let i = 0, z = 9; i < 12; i++) {
    const d = 3.6 + R() * 3, hh = 8 + R() * 15, m = new T.Mesh(box, wall), off = R() * 0.9;
    m.scale.set(6, hh, d); m.position.set(s * (8.3 + off), hh / 2, z - d / 2); m.receiveShadow = true; scene.add(m);
    if (R() > 0.22) { const c = [glow, alt, brighten(new T.Color('#ff9d5c'))][Math.floor(R() * 3)], sh = 1 + R() * 2.6, vert = R() > 0.4; const e = new T.Mesh(box, std({ color: '#000', emissive: c, emissiveIntensity: 1.5 + R() })); e.scale.set(0.12, vert ? sh : 0.16, vert ? 0.34 : sh * 0.8); e.position.set(s * (5.2 + off), 2.3 + R() * 4.4, z - d * (0.25 + R() * 0.5)); scene.add(e); const p = new T.PointLight(c, 6, 7, 2); p.position.copy(e.position); p.position.x -= s * 0.6; if (i < 5 && i % 2 === (s > 0 ? 0 : 1)) scene.add(p); }
    z -= d + 0.05;
  }
  const back = new T.Mesh(box, wall); back.scale.set(30, 26, 4); back.position.set(0, 13, -38); scene.add(back);
  for (const x of [-0.3, 0.3]) { const p = new T.PointLight(glow, 20, 20, 1.9); p.position.set(x * w, 1.7, 2.6); scene.add(p); }
  scene.add(new T.HemisphereLight('#53609a', '#20141f', 0.55));
  person(scene, 1.3, 0, 1.4, 0.92, '#14161c'); const um = new T.Mesh(new T.SphereGeometry(0.4, 28, 10, 0, TAU, 0, 1.15), phys({ color: glow, roughness: 0.3, transmission: 0.25, side: T.DoubleSide })); um.position.set(1.3, 0.78, 1.4); um.scale.y = 0.75; um.castShadow = true; scene.add(um);
  const floor = wetFloor(scene, { color: '#0b0c12', strength: 1.15, puddle: 0.62, blur: 1.1, res: 768 }), rain = particles(scene, { kind: 'rain', count: 2600, box: [18, 13, 22], center: [0, 6, 1], color: '#a9bdf0', size: 0.085, opacity: 0.23, turns: 10 });
  const glowMats = []; logo.traverse((m) => m.isMesh && glowMats.push(m.material));
  return { fov: 40, tone: T.NeutralToneMapping, exposure: 1.1, finish: { bloom: 0.16, radius: 0.62, threshold: 0.55, vignette: 0.45, grain: 0.035 },
    cam: (t) => [V(wave(t) * 1.15, 1.28 + 0.14 * wave(t, 1, 1.2), 11.2 + 0.35 * wave(t, 1, 2)), V(wave(t) * 0.12, 2.75, 0)], floorY: 0,
    update: (t) => { floor.update(t); rain.update(t); const f = 1 - 0.1 * Math.max(0, wave(t, 7)) * Math.max(0, wave(t, 3)); glowMats.forEach((m) => { m.emissiveIntensity = 0.95 * f; }); } };
}

function peak({ scene, renderer, make, brand }) {
  const s = V(-9, 5.2, -13), warm = '#ffc48e'; scene.fog = new T.FogExp2('#c9b3b8', 0.0085);
  const sk = sky(scene, { top: '#24487e', mid: '#86a6cc', low: '#f0c3a2', sun: s, sunColor: '#ffd9ae', haze: 0.6, clouds: 0.75, cloudColor: '#e8dbe2' });
  environment(renderer, scene, '#5c7ba6', [[warm, 8, -9, 4, -12, 10, 6], ['#a9c6ee', 1.6, 0, 14, 4, 24, 16], ['#dfe8f8', 0.9, 0, -8, 0, 30, 30]], 0.75);
  sun(scene, '#ffcf9f', 5.2, s.clone().multiplyScalar(2), 14); const fill = new T.DirectionalLight('#e8eeff', 2.3); fill.position.set(5, 5, 12); scene.add(fill);
  const height = (x, z) => { const r = Math.hypot(x, z + 1), flat = T.MathUtils.smoothstep(r, 4.5, 15), far = T.MathUtils.smoothstep(r, 16, 60), front = T.MathUtils.smoothstep(z, 6, 22); return (fbm(x * 0.35, z * 0.35) - 0.5) * 0.5 * (0.35 + flat) - flat * 1.4 - front * 3 + ridge(x * 0.028 + 4.2, z * 0.028 + 1.7, 7) * 34 * far * (1 - front * 0.9) - far * 8; };
  const snow = detail(std({ color: '#f3f6fc', roughness: 0.72 }), `
    float sl=1.-wn.y; float n=fb(wP.xz*.55+wP.y*.4); float rock=smoothstep(.34,.5,sl+(n-.5)*.34)*smoothstep(9.,20.,length(wP.xz));
    vec3 rc=mix(vec3(.13,.13,.16),vec3(.34,.31,.32),fb(vec2(wP.y*1.6,wP.x*.3+wP.z*.3))); col=mix(col,rc,rock); rough=mix(rough,.95,rock);
    float sp=step(.9965,h21(floor(wP.xz*70.)))*(1.-rock); glow=vec3(1.,.93,.85)*sp*.6; col*=.93+.12*vn(wP.xz*13.);`);
  scene.add(terrain(height, 220, 440, snow));
  const ice = (c) => { const l = lift(c, 0.02); return detail(phys({ color: l, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 1.3 }), `
    float cap=smoothstep(.45,.75,wn.y+(vn(wP.xz*9.)-.5)*.35); float base=smoothstep(.55,.0,wP.y+(fb(wP.xy*3.)-.5)*.9);
    float frost=smoothstep(.56,.8,fb(wP.xy*3.2)); col=mix(col,vec3(.94,.96,1.),max(cap,max(base,frost*.5))); rough=mix(rough,.75,max(cap,max(base,frost*.55)));`); };
  const logo = place(scene, make({ maxW: 7.4, maxH: 4, depth: 1.05, material: ice }), 0, -0.3, 0);
  const px = Math.min(logo.userData.w / 2 + 0.55, 3.9); person(scene, px, height(px, 2.6) + 0.0, 2.6, 0.5, new T.Color(brand).multiplyScalar(0.75));
  const fl = particles(scene, { count: 2600, box: [24, 11, 20], center: [0, 4, 4], color: '#ffffff', size: 0.05, opacity: 0.75, turns: 1, drift: 0.8 });
  return { fov: 36, tone: T.NeutralToneMapping, exposure: 0.8, finish: { bloom: 0.1, radius: 0.7, threshold: 0.95, vignette: 0.3, grain: 0.025 },
    cam: (t) => [V(2.1 + wave(t) * 1.5, 1.35 + 0.2 * wave(t, 1, 1), 13.6), V(0, 2.05, 0)], update: (t) => { sk.update(t); fl.update(t); } };
}

function desert({ scene, renderer, make, brand }) {
  const s = V(12, 4.4, -9); scene.fog = new T.FogExp2('#e6a877', 0.0125);
  const sk = sky(scene, { top: '#2f5f8d', mid: '#dca585', low: '#ffbf85', sun: s, sunColor: '#ffdc9c', sunSize: 0.9988, haze: 0.75, clouds: 0.35, cloudColor: '#ffd3b0' });
  environment(renderer, scene, '#8a6a55', [['#ffcb8a', 9, 12, 4, -9, 9, 6], ['#8fb0d8', 1.5, 0, 14, 0, 24, 24], ['#d89562', 1.1, 0, -9, 0, 30, 30]], 0.75);
  sun(scene, '#ffc284', 5.6, s.clone().multiplyScalar(2), 14); const fill = new T.DirectionalLight('#ffe9d2', 2.0); fill.position.set(-5, 6, 12); scene.add(fill);
  const dune = (x, z) => { const a = x * 0.09 + noise(x * 0.05, z * 0.05) * 3.4, d = Math.pow(1 - Math.abs(Math.sin(a + z * 0.045)), 1.6); const r = Math.hypot(x, z), k = T.MathUtils.smoothstep(r, 5, 24); return d * 6.2 * k + (fbm(x * 0.16, z * 0.16, 3) - 0.45) * 1.1 - T.MathUtils.smoothstep(z, 7, 18) * 2.2; };
  const sand = detail(std({ color: '#dc9a5d', roughness: 0.95 }), `
    float a=fb(wP.xz*.35)*5.; float rp=sin((wP.x*.8+wP.z*2.4+a)*5.2+fb(wP.xz*1.4)*6.); float nearK=exp(-distance(wP,cameraPosition)*.055);
    col*=1.+.13*rp*nearK; col*=.92+.16*fb(wP.xz*.6); col*=.96+.08*h21(floor(wP.xz*120.)); glow=vec3(1.,.85,.6)*step(.9975,h21(floor(wP.xz*60.)))*.35;`);
  scene.add(terrain(dune, 200, 420, sand));
  const gold = (c) => { const l = lift(c, 0.02), grey = l.getHSL({}).s < 0.1; return detail(phys({ color: grey ? '#e9b45c' : l, roughness: 0.27, metalness: grey ? 1 : 0.45, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 1.35 }), `
    float d=smoothstep(1.35,.1,wP.y+(fb(wP.xy*2.4)-.5)*1.5); float cap=smoothstep(.55,.85,wn.y)*.75; float s=max(d,cap); col=mix(col,vec3(.72,.42,.2),s*.8); rough=mix(rough+.18*fb(wP.xy*5.),.95,s);`); };
  const logo = place(scene, make({ maxW: 7.6, maxH: 4.3, depth: 1.15, material: gold }), 0, 0, 0);
  logo.position.y = dune(0, 0.6) - 0.1 * logo.userData.h; logo.rotation.set(-0.035, 0.05, 0.03);
  const px = -Math.min(logo.userData.w / 2 + 0.7, 3.9); person(scene, px, dune(px, 3), 3, 0.52, '#2c2530');
  const d = particles(scene, { count: 1500, box: [26, 5, 22], center: [0, 2.2, 3], color: '#ffd9a6', size: 0.035, opacity: 0.55, turns: 1, drift: 1.6, up: true });
  return { fov: 35, tone: T.NeutralToneMapping, exposure: 0.82, finish: { bloom: 0.11, radius: 0.75, threshold: 0.95, vignette: 0.32, grain: 0.03 },
    cam: (t) => [V(-2.4 + wave(t) * 1.5, 1.7 + 0.2 * wave(t, 1, 1), 14), V(0, 2.1, 0)], update: (t) => { sk.update(t); d.update(t); } };
}

function orbit({ scene, renderer, make, brand }) {
  const s = V(9, 4.6, -7), acc = brighten(brand, 0.55);
  const sk = sky(scene, { top: '#010208', mid: '#02030a', low: '#010208', stars: 1.1 });
  environment(renderer, scene, '#010103', [['#fff1dc', 22, 9, 4.6, -5, 4, 3], ['#ffffff', 7, -7, 5, 8, 6, 8], ['#ffffff', 2.2, 2, 3, 12, 12, 5], [acc, 3.4, -9, -2, -3, 4, 8], ['#4d8bff', 2.6, 0, -9, 3, 16, 8]], 0.95);
  const sl = sun(scene, '#fff1dd', 4.2, s.clone().multiplyScalar(2), 8); const rim = new T.DirectionalLight('#e6ecff', 3.4); rim.position.set(-6, 5, 9); scene.add(rim);
  // Planet: oceans, land, clouds, city lights on the night side, thin blue air.
  const U = { sun: { value: s.clone().normalize() }, ph: { value: 0 }, acc: { value: acc } }, C = V(-3, -24.5, -17), Rr = 22;
  const N3 = 'float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n3(p);p=p*2.07+3.1;a*=.5;}return s;}';
  const planet = new T.Mesh(new T.SphereGeometry(Rr, 192, 128), new T.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 n,w;void main(){n=normalize(position);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec3 n,w;uniform vec3 sun,acc;uniform float ph;${N3}
      void main(){vec3 v=normalize(cameraPosition-w);float d=dot(n,sun),day=smoothstep(-.12,.3,d);float l=f3(n*3.4+7.),land=smoothstep(.505,.53,l);
      vec3 g=mix(vec3(.05,.11,.045),vec3(.34,.25,.14),smoothstep(.52,.64,l+f3(n*14.)*.12));g=mix(g,vec3(.75),smoothstep(.62,.7,l));vec3 c=mix(vec3(.006,.028,.085)+.03*smoothstep(.45,.505,l),g,land);
      float sp=pow(max(dot(reflect(-sun,n),v),0.),38.)*(1.-land);float q=f3(n*5.+vec3(cos(ph),0.,sin(ph))*.05+f3(n*9.)*.7),cl=smoothstep(.6,.9,q);c=mix(c+vec3(1.,.82,.6)*sp*.7,vec3(.86,.9,.96),cl*.9);
      vec3 o=c*day*1.05;float ct=smoothstep(.62,.8,n3(n*60.))*smoothstep(.5,.75,n3(n*210.))*land*(1.-cl);o+=mix(vec3(1.,.6,.25),acc,.35)*ct*(1.-smoothstep(-.14,.06,d))*2.;
      float f=pow(1.-max(dot(n,v),0.),3.2);o+=vec3(.2,.48,1.)*f*(.12+1.5*smoothstep(-.25,.35,d));gl_FragColor=vec4(o,1.);}` }));
  planet.position.copy(C); planet.rotation.set(0.2, 0.7, 0.3); scene.add(planet);
  const air = new T.Mesh(new T.SphereGeometry(Rr * 1.035, 128, 96), new T.ShaderMaterial({ uniforms: U, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec3 n,w;void main(){n=normalize(position);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: 'varying vec3 n,w;uniform vec3 sun;void main(){vec3 v=normalize(cameraPosition-w);float f=pow(clamp(-dot(n,v)*3.4,0.,1.),2.4);gl_FragColor=vec4(vec3(.22,.5,1.)*f*(.1+1.3*smoothstep(-.3,.45,dot(n,sun))),1.);}' }));
  air.position.copy(C); scene.add(air);
  const logo = place(scene, make({ maxW: 6.6, maxH: 3.4, depth: 0.85, material: (c) => { const l = lift(c, 0.05), grey = l.getHSL({}).s < 0.1; return detail(phys({ color: l, metalness: grey ? 0.55 : 0.3, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 1.5 }), `vec2 g=abs(wn.z)>.6?oP.xy:oP.zy; rough+=.10*(vn(oP.xy*vec2(.7,.02))-.5);`); } }), 0, 0, 0);
  const piv = new T.Group(); scene.add(piv); piv.add(logo); logo.position.set(0, -logo.userData.h / 2, -0.42); piv.position.y = 0.55;
  const R = rng(5), rockG = new T.IcosahedronGeometry(1, 4), rp = rockG.attributes.position; for (let i = 0; i < rp.count; i++) { const v = V().fromBufferAttribute(rp, i).normalize(), k = 0.75 + 0.5 * fbm(v.x * 2 + v.z * 1.3 + 9, v.y * 2 + v.z + 4); rp.setXYZ(i, v.x * k, v.y * k * 0.8, v.z * k); } rockG.computeVertexNormals();
  const N = 90, rocks = new T.InstancedMesh(rockG, std({ color: '#6f675f', roughness: 0.95 }), N), rd = [...Array(N)].map(() => ({ p: V((R() - 0.5) * 34, (R() - 0.42) * 12, -3 - R() * 20), s: 0.04 + Math.pow(R(), 4) * 0.5, r: R() * 9, a: V(R() - 0.5, R() - 0.5, R() - 0.5).normalize() })); rocks.castShadow = false; scene.add(rocks);
  const M = new T.Matrix4(), Q = new T.Quaternion(), S = V();
  return { fov: 34, tone: T.NeutralToneMapping, exposure: 1.05, finish: { bloom: 0.15, radius: 0.7, threshold: 0.85, vignette: 0.35, grain: 0.03 },
    cam: (t) => [V(wave(t) * 1.4, 0.9 + 0.35 * wave(t, 1, 1.4), 12.4), V(0, 0.1, 0)],
    update: (t) => { sk.update(t); U.ph.value = (t / LOOP) * TAU; piv.rotation.set(0.05 * wave(t, 1, 0.6), 0.4 * wave(t, 1, 0.4), 0.02 * wave(t, 1, 2)); piv.position.y = 0.55 + 0.09 * wave(t, 1, 1); rd.forEach((r, i) => { M.compose(S.copy(r.p).setY(r.p.y + 0.12 * wave(t, 1, r.r)), Q.setFromAxisAngle(r.a, r.r + (t / LOOP) * TAU), V(r.s, r.s, r.s)); rocks.setMatrixAt(i, M); }); rocks.instanceMatrix.needsUpdate = true; } };
}

function reef({ scene, renderer, make, brand }) {
  const deep = '#04384f'; scene.fog = new T.FogExp2(deep, 0.047); scene.background = new T.Color(deep); const u = { ph: { value: 0 } };
  const sk = sky(scene, { top: '#2f9fb4', mid: '#0b5a75', low: '#04384f', sun: V(0.12, 1, -0.25), sunColor: '#d8fff6', haze: 0.8, sunSize: 0.9999 });
  environment(renderer, scene, '#053447', [['#d6fff6', 3.4, 0, 12, 0, 14, 14], ['#1d7d99', 1.4, 0, 0, 12, 24, 10], ['#0a4258', 0.9, 0, -9, 0, 30, 30]], 0.9);
  sun(scene, '#dcfff6', 1.7, V(3, 20, 6), 12); const fr = new T.DirectionalLight('#f4fffb', 2.6); fr.position.set(-3, 5, 12); scene.add(fr);
  const CAU = `vec2 cq=wP.xz*.85+wP.y*.22; float ca=0.; for(int i=0;i<3;i++){float fi=float(i);vec2 o=vec2(cos(ph+fi*2.1),sin(ph+fi*2.1))*.35;cq+=vec2(vn(cq*1.3+o),vn(cq*1.3+4.-o))*.9;ca+=1.-abs(vn(cq*(1.5+fi*.55)+o)*2.-1.);} ca=pow(ca/3.,9.)*2.4*smoothstep(-.1,.7,wn.y+.45); float dd=exp(-distance(wP,cameraPosition)*.05);`;
  const bed = (x, z) => (fbm(x * 0.2, z * 0.2, 5) - 0.5) * 1.5 + T.MathUtils.smoothstep(Math.hypot(x, z), 7, 26) * 2.6 * fbm(x * 0.09 + 3, z * 0.09);
  scene.add(terrain(bed, 100, 300, detail(std({ color: '#b59a74', roughness: 0.95 }), `${CAU} col*=.72+.5*fb(wP.xz*2.2); col*=1.+.1*sin((wP.x+wP.z*2.+fb(wP.xz)*4.)*5.); glow=vec3(.55,1.,.9)*ca*.2*dd;`, u, 'reef-bed')));
  const logo = place(scene, make({ maxW: 6.8, maxH: 3.7, depth: 0.95, material: (c, i) => detail(phys({ color: lift(c, 0.05), roughness: 0.32, metalness: 0.25, clearcoat: 0.5, envMapIntensity: 1.2 }), `${CAU} float g=smoothstep(.62,.9,fb(wP.xy*3.1+3.)*.8+.62*exp(-max(0.,wP.y)*1.5)); float cap=smoothstep(.4,.8,wn.y)*.6; col=mix(col,mix(vec3(.12,.24,.12),vec3(.45,.36,.24),vn(wP.xy*8.)),max(g*.75,cap)); rough=mix(rough,.95,max(g,cap)); glow=vec3(.6,1.,.92)*ca*.42*dd;`, u, 'reef-logo') }), 0, 0, 0);
  logo.position.y = -0.38; logo.rotation.set(-0.05, -0.05, 0.035);
  const R = rng(21), M = new T.Matrix4(), Q = new T.Quaternion(), X = V(), S = V();
  // Coral and rocks along the bottom.
  const cor = new T.CylinderGeometry(0.025, 0.05, 1, 7, 6).translate(0, 0.5, 0), nC = 520, cm = new T.InstancedMesh(cor, detail(std({ color: '#fff', roughness: 0.8 }), `${CAU} col*=.6+.6*oP.y; glow=vec3(.5,1.,.9)*ca*.16*dd;`, u, 'reef-coral'), nC); cm.castShadow = true;
  const pal = [brighten(brand, 0.5), new T.Color('#ff7f6b'), new T.Color('#ffb95e'), new T.Color('#c77bd6')]; let n = 0;
  while (n < nC) { const a = R() * TAU, r = 3.4 + R() * 9, cx = Math.cos(a) * r * 1.15, cz = Math.sin(a) * r * 0.7 - 1; if (cz > 5 || (Math.abs(cx) < 3.7 && cz > -1.2 && cz < 3)) continue; const c = pal[Math.floor(R() * 4)], hh = 0.35 + R() * 0.9; for (let j = 0; j < 16 && n < nC; j++, n++) { Q.setFromEuler(new T.Euler((R() - 0.5) * 1.1, R() * 6, (R() - 0.5) * 1.1)); const s = hh * (0.5 + R() * 0.7); M.compose(X.set(cx + (R() - 0.5) * 0.35, bed(cx, cz) - 0.08, cz + (R() - 0.5) * 0.35), Q, S.set(1.6, s, 1.6)); cm.setMatrixAt(n, M); cm.setColorAt(n, c.clone().multiplyScalar(0.6 + R() * 0.5)); } }
  scene.add(cm);
  // A school of fish that swims right round the logo once per loop.
  const fg = new T.SphereGeometry(0.1, 12, 8).scale(2.1, 0.95, 0.42), tail = new T.ConeGeometry(0.09, 0.17, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.25).translate(-0.27, 0, 0);
  const merged = new T.BufferGeometry(); { const a = fg.toNonIndexed(), b = tail.toNonIndexed(); for (const k of ['position', 'normal']) merged.setAttribute(k, new T.BufferAttribute(new Float32Array([...a.attributes[k].array, ...b.attributes[k].array]), 3)); }
  const nF = 150, fish = new T.InstancedMesh(merged, std({ color: '#fff', roughness: 0.3, metalness: 0.35 }), nF); fish.castShadow = true; fish.frustumCulled = false; const fd = [...Array(nF)].map((_, i) => { fish.setColorAt(i, (R() > 0.55 ? pal[0] : pal[2]).clone().lerp(new T.Color('#fff'), R() * 0.4)); return { a: (R() + R()) * 1.25, r: 5 + (R() - 0.5) * 1.9, y: 2.5 + (R() - 0.5) * 1.6, w: R() * 6, s: 0.36 + R() * 0.3 }; }); scene.add(fish);
  // Light shafts.
  const shaft = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: u, vertexShader: 'varying vec2 v;varying float k;void main(){v=uv;k=float(gl_VertexID/4);k=modelMatrix[3].x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float ph;varying vec2 v;varying float k;void main(){float e=smoothstep(0.,.5,v.x)*smoothstep(1.,.5,v.x);gl_FragColor=vec4(vec3(.55,1.,.92)*e*smoothstep(0.,.75,v.y)*(.05+.03*sin(ph+k*3.)),1.);}' });
  for (let i = 0; i < 13; i++) { const m = new T.Mesh(new T.PlaneGeometry(0.7 + R() * 1.6, 15), shaft); m.position.set((i - 6) * 1.7 + R(), 5.6, -5 + R() * 7); m.rotation.z = -0.2 + R() * 0.1; scene.add(m); }
  const pl = particles(scene, { count: 1300, box: [20, 9, 18], center: [0, 3.6, 3], color: '#c8fff2', size: 0.03, opacity: 0.6, turns: 1, drift: 0.5, up: true });
  const E = new T.Euler();
  return { fov: 40, tone: T.NeutralToneMapping, exposure: 0.95, finish: { bloom: 0.1, radius: 0.8, threshold: 0.9, vignette: 0.42, grain: 0.03 },
    cam: (t) => [V(-1 + wave(t) * 1.5, 1.75 + 0.25 * wave(t, 1, 1), 11), V(0, 1.75, 0)],
    update: (t) => { sk.update(t); pl.update(t); u.ph.value = (t / LOOP) * TAU; fd.forEach((f, i) => { const a = f.a + (t / LOOP) * TAU; X.set(Math.cos(a) * f.r, f.y + 0.95 * Math.sin(a) + 0.2 * Math.sin(a * 2 + 1) + 0.05 * wave(t, 4, f.w), Math.sin(a) * f.r * 0.75); E.set(0, -a - Math.PI / 2 + 0.16 * wave(t, 12, f.w), 0); M.compose(X, Q.setFromEuler(E), S.setScalar(f.s)); fish.setMatrixAt(i, M); }); fish.instanceMatrix.needsUpdate = true; } };
}

function studio({ scene, renderer, make, brand }) {
  const h = brand.getHSL({}), wall = new T.Color().setHSL(h.h, Math.min(0.62, h.s * 0.75), 0.74), dark = new T.Color().setHSL(h.h, Math.min(0.6, h.s * 0.75), 0.55); scene.background = wall.clone();
  environment(renderer, scene, wall.clone().multiplyScalar(0.45), [['#ffffff', 9, -6, 7, 5, 4, 6], ['#ffffff', 6, 7, 5, 3, 2, 8], ['#ffffff', 3.5, 0, 10, -2, 10, 3], [dark, 1.6, 0, 1, -9, 16, 6]], 0.85);
  sun(scene, '#fff6ea', 2.6, V(-5, 9, 7), 9); scene.add(new T.HemisphereLight('#ffffff', wall, 0.45));
  const pts = [new T.Vector2(0, 0), new T.Vector2(7, 0), new T.Vector2(8.6, 0.25), new T.Vector2(9.7, 1), new T.Vector2(10.3, 2.4), new T.Vector2(10.5, 5), new T.Vector2(10.5, 16)];
  const cyc = new T.Mesh(new T.LatheGeometry(new T.SplineCurve(pts).getPoints(60), 96), std({ color: wall, roughness: 0.85, side: T.DoubleSide, envMapIntensity: 0.5 })); cyc.receiveShadow = true; cyc.scale.set(2.2, 1, 1.75); cyc.position.z = 1; scene.add(cyc);
  const logo = make({ maxW: 5.4, maxH: 2.9, depth: 0.8, bevel: 1.7, material: (c) => { const dk = lum(c) < 0.03; return phys({ color: dk ? '#17171b' : c, roughness: 0.16, metalness: dk ? 0.5 : 0.04, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.25 }); } });
  const rad = Math.max(1.9, logo.userData.w / 2 + 0.55), pm = phys({ color: wall.clone().lerp(new T.Color('#fff'), 0.45), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  for (const [r, y, hh] of [[rad + 0.5, 0.14, 0.28], [rad, 0.4, 0.24]]) { const m = new T.Mesh(new T.LatheGeometry([[0, hh / 2], [r - 0.06, hh / 2], [r - 0.018, hh / 2 - 0.018], [r, hh / 2 - 0.06], [r, -hh / 2], [0, -hh / 2]].map(([a, b]) => new T.Vector2(a, b)).reverse(), 128), pm); m.position.y = y; m.castShadow = m.receiveShadow = true; scene.add(m); }
  const ring = new T.Mesh(new T.TorusGeometry(rad + 0.01, 0.022, 12, 160).rotateX(Math.PI / 2), std({ color: '#f1cf92', metalness: 1, roughness: 0.2 })); ring.position.y = 0.52; scene.add(ring);
  const piv = new T.Group(); piv.add(logo); logo.position.set(0, 0, -0.4); piv.position.y = 0.525; scene.add(piv);
  const R = rng(8), balls = [...Array(9)].map((_, i) => { const r = 0.1 + R() * 0.3, m = new T.Mesh(new T.SphereGeometry(r, 48, 32), i % 3 === 0 ? std({ color: '#f1cf92', metalness: 1, roughness: 0.16 }) : phys({ color: i % 3 === 1 ? dark : '#ffffff', roughness: 0.2, clearcoat: 1 })); const s = i % 2 ? 1 : -1; m.position.set(s * (rad + 0.5 + R() * 1.7), 0.8 + R() * 3, -1.6 + R() * 1.6); m.castShadow = true; m.receiveShadow = true; m.userData = { y: m.position.y, p: R() * 6 }; scene.add(m); return m; });
  return { fov: 32, tone: T.NeutralToneMapping, exposure: 0.95, finish: { bloom: 0.07, radius: 0.5, threshold: 1, vignette: 0.16, grain: 0.012 },
    cam: (t) => [V(wave(t) * 1.3, 2.7 + 0.2 * wave(t, 1, 1), 12.2), V(0, 1.72, 0)], update: (t) => { piv.rotation.y = 0.34 * wave(t, 1, 0.5); balls.forEach((b) => { b.position.y = b.userData.y + 0.14 * wave(t, 1, b.userData.p); }); } };
}

export const WORLDS = { neon, peak, desert, orbit, reef, studio };
export { brandColor };
