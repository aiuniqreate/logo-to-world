// kit.js - shared parts for every world: noise, skies, light, wet floors, particles, final grade. MIT, AIUNIQreate.
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const LOOP = 8; // seconds; every movement below repeats exactly after this long
export const TAU = Math.PI * 2;
export const wave = (t, n = 1, phase = 0) => Math.sin((t / LOOP) * TAU * n + phase);

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; }
export function fbm(x, y, o = 5) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); const q = x * 1.62 + y * 1.2; y = y * 1.62 - x * 1.2; x = q + 5.3; a *= 0.5; } return s; }
export function ridge(x, y, o = 6) { let a = 0.5, s = 0, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, y) * 2 - 1); n *= n * w; w = Math.min(1, n * 1.8); s += a * n; const q = x * 1.62 + y * 1.2; y = y * 1.62 - x * 1.2; x = q + 5.3; a *= 0.5; } return s; }

export const GLSL = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.62,-1.2,1.2,1.62)*p+5.3;a*=.5;}return s;}`;

/** Add world-space surface detail to a standard material. `body` may change col (vec3), rough (float), glow (vec3). */
export function detail(mat, body, uniforms = {}, key = body) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    const decl = Object.entries(uniforms).map(([k, u]) => `uniform ${u.value?.isColor ? 'vec3' : u.value?.isVector3 ? 'vec3' : 'float'} ${k};`).join('\n');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;varying vec3 wN;varying vec3 oP;').replace('#include <begin_vertex>', `#include <begin_vertex>
      oP=position; vec4 dW=vec4(position,1.); vec3 dN=normal;
      #ifdef USE_INSTANCING
      dW=instanceMatrix*dW; dN=mat3(instanceMatrix)*dN;
      #endif
      wP=(modelMatrix*dW).xyz; wN=normalize(mat3(modelMatrix)*dN);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP;varying vec3 wN;varying vec3 oP;\n${decl}\n${GLSL}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 glow=vec3(0.); { vec3 col=diffuseColor.rgb; float rough=roughnessFactor; vec3 wn=normalize(wN);
        ${body}
        diffuseColor.rgb=col; roughnessFactor=clamp(rough,.03,1.); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow;');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** Gradient sky with an optional sun, drifting clouds and stars. All colours are linear-safe hex strings. */
export function sky(scene, { top, mid, low, sun = null, sunColor = '#fff2d8', sunSize = 0.9994, haze = 0.35, clouds = 0, cloudColor = '#ffffff', stars = 0 }) {
  const c = (x) => ({ value: new T.Color(x) });
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: c(top), mid: c(mid), low: c(low), sunC: c(sunColor), cloudC: c(cloudColor), sun: { value: sun ? sun.clone().normalize() : new T.Vector3(0, -1, 0) }, hasSun: { value: sun ? 1 : 0 }, sunSize: { value: sunSize }, haze: { value: haze }, clouds: { value: clouds }, stars: { value: stars }, ph: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,sunC,cloudC,sun;uniform float hasSun,sunSize,haze,clouds,stars,ph;${GLSL}
      void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(mid,top,smoothstep(0.,.62,y));c=mix(low,c,smoothstep(-.06,.2,y));
      float s=max(dot(n,sun),0.);
      if(stars>0.){vec3 a=n*190.;vec2 g=abs(n.y)>.7?a.xz:vec2(atan(n.x,n.z)*150.,n.y*190.);vec2 i=floor(g),f=fract(g)-.5;float r=h21(i);vec2 o=(vec2(h21(i+3.1),h21(i+7.7))-.5)*.7;float b=smoothstep(.985,1.,r);c+=stars*b*smoothstep(.16,.0,length(f-o))*mix(vec3(.6,.75,1.),vec3(1.,.85,.7),h21(i+1.7))*(1.+6.*step(.9985,r));}
      if(clouds>0.&&y>.015){vec2 q=n.xz/(y+.16);vec2 k=vec2(cos(ph),sin(ph))*.16;float f=fb(q*1.1+k+fb(q*2.2-k)*.9);float m=smoothstep(.46,.82,f)*smoothstep(.015,.2,y)*clouds;c=mix(c,mix(cloudC,sunC,pow(s,5.)*.75),m);}
      c+=hasSun*(sunC*haze*(pow(s,6.)*.45+pow(s,48.)*.9)+sunC*9.*smoothstep(sunSize,sunSize+.00022,s));
      gl_FragColor=vec4(c,1.);}`,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 48, 32), m); mesh.frustumCulled = false; mesh.renderOrder = -10; scene.add(mesh);
  return { mesh, update: (t) => { m.uniforms.ph.value = (t / LOOP) * TAU; } };
}

/** Image-based light from a list of glowing panels: [color, intensity, x, y, z, w, h]. */
export function environment(renderer, scene, base, panels, intensity = 1) {
  const s = new T.Scene(); s.background = new T.Color(base);
  for (const [c, k, x, y, z, w, h] of panels) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  const p = new T.PMREMGenerator(renderer); scene.environment = p.fromScene(s, 0.025).texture; scene.environmentIntensity = intensity; p.dispose();
}

export function sun(scene, color, intensity, pos, span = 12, map = 2048) {
  const l = new T.DirectionalLight(color, intensity); l.position.copy(pos); l.castShadow = true; l.shadow.mapSize.set(map, map);
  Object.assign(l.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: pos.length() * 2.4 }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; l.shadow.radius = 5; scene.add(l, l.target); return l;
}

/** Height-mapped ground. fn(x, z) -> height. */
export function terrain(fn, size, seg, material) {
  const g = new T.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, fn(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); const m = new T.Mesh(g, material); m.receiveShadow = true; m.castShadow = true; return m;
}

/** Real mirrored floor, broken up by puddles and ripples. */
export function wetFloor(scene, { size = 160, color = '#101116', strength = 1, puddle = 0.5, blur = 1, y = 0, res = 1024, tint = '#ffffff', gloss = 0 }) {
  const r = new Reflector(new T.PlaneGeometry(size, size), { textureWidth: res, textureHeight: res, multisample: 4, clipBias: 0.002 });
  const u = r.material.uniforms;
  r.material = new T.ShaderMaterial({
    uniforms: { ...u, base: { value: new T.Color(color) }, tint: { value: new T.Color(tint) }, k: { value: strength }, pud: { value: puddle }, bl: { value: blur }, gloss: { value: gloss }, ph: { value: 0 }, fogC: { value: new T.Color(scene.fog?.color ?? '#000') }, fogD: { value: scene.fog?.density ?? 0 } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 uvr;varying vec3 w;void main(){uvr=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 base,tint,fogC;uniform float k,pud,bl,ph,fogD,gloss;varying vec4 uvr;varying vec3 w;${GLSL}
      void main(){vec2 p=w.xz;float n=fb(p*.55),f=vn(p*38.)*.5+vn(p*91.)*.5;float wet=mix(smoothstep(.62-pud*.4,.72-pud*.4,n),1.,gloss);
      vec2 rip=vec2(vn(p*6.+vec2(cos(ph),sin(ph))*1.5),vn(p*6.+9.-vec2(sin(ph),cos(ph))*1.5))-.5;
      vec2 uv=uvr.xy/uvr.w+rip*.012*(1.-gloss)+(vec2(f,vn(p*47.))-.5)*.03*(1.-wet);
      float d=distance(w,cameraPosition),s=bl*mix(.030,.004,wet);vec3 c=vec3(0.);float tw=0.;
      for(int i=-4;i<=4;i++)for(int j=-1;j<=1;j++){float a=exp(-float(i*i)*.12);c+=a*texture2D(tDiffuse,uv+vec2(float(j)*.45,float(i))*s*.32).rgb;tw+=a;}c/=tw;
      vec3 v=normalize(cameraPosition-w);float fr=.12+.88*pow(1.-max(v.y,0.),3.);
      vec3 o=base*(.55+.9*f)*(1.-.45*wet*(1.-gloss))+c*tint*k*fr*mix(.32,1.,wet);
      o=mix(o,fogC,1.-exp(-fogD*fogD*d*d));gl_FragColor=vec4(o,1.);}`,
  });
  r.rotation.x = -Math.PI / 2; r.position.y = y; scene.add(r);
  return { mesh: r, update: (t) => { r.material.uniforms.ph.value = (t / LOOP) * TAU; } };
}

/** Looping particles. kind: 'rain' streaks, or soft 'dots' (snow, dust, plankton). */
export function particles(scene, { kind = 'dots', count = 3000, box = [30, 14, 30], center = [0, 6, 0], color = '#ffffff', size = 0.05, opacity = 0.6, turns = 1, drift = 0.6, up = false, seed = 3 }) {
  const R = rng(seed), g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.instanceCount = count;
  const a = new Float32Array(count * 4); for (let i = 0; i < a.length; i++) a[i] = R(); g.setAttribute('seed', new T.InstancedBufferAttribute(a, 4));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { u: { value: 0 }, box: { value: new T.Vector3(...box) }, ctr: { value: new T.Vector3(...center) }, col: { value: new T.Color(color) }, sz: { value: size }, op: { value: opacity }, turns: { value: turns }, drift: { value: drift }, rain: { value: kind === 'rain' ? 1 : 0 }, dir: { value: up ? 1 : -1 } },
    vertexShader: `attribute vec4 seed;uniform float u,sz,turns,drift,rain,dir;uniform vec3 box,ctr;varying vec2 v;varying float al;
      void main(){v=uv2();float n=turns+floor(seed.w*2.);vec3 p=(seed.xyz-.5)*box;float y=fract(seed.y+dir*u*n);p.y=(y-.5)*box.y;float a=u*6.28318*(1.+floor(seed.w*3.));p.xz+=drift*(1.-rain)*vec2(sin(a+seed.x*40.),cos(a+seed.z*40.));p+=ctr;
      vec4 c=viewMatrix*vec4(p,1.);al=smoothstep(0.,.08,y)*smoothstep(1.,.92,y)*smoothstep(.4,1.8,-c.z)*(.4+.6*seed.w);
      vec2 s=mix(vec2(sz*(.5+seed.w)),vec2(sz*.12,sz*7.*(.6+seed.w)),rain);c.xy+=position.xy*s;gl_Position=projectionMatrix*c;}`.replace('v=uv2()', 'v=position.xy*2.'),
    fragmentShader: 'uniform vec3 col;uniform float op,rain;varying vec2 v;varying float al;void main(){float a=mix(smoothstep(1.,.0,length(v)),(1.-abs(v.x))*(1.-v.y*v.y),rain);gl_FragColor=vec4(col,a*op*al);}' });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, update: (t) => { m.uniforms.u.value = t / LOOP; } };
}

const GRADE = { uniforms: { tDiffuse: { value: null }, vig: { value: 0.35 }, grain: { value: 0.035 }, seed: { value: 0 }, tint: { value: new T.Color(1, 1, 1) } },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float vig,grain,seed;uniform vec3 tint;varying vec2 v;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){vec2 d=v-.5;float r=dot(d,d);vec3 c=vec3(texture2D(tDiffuse,v+d*r*.004).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-d*r*.004).b);
    c*=1.-vig*smoothstep(.12,.72,r*1.5);c*=tint;c+=(h(gl_FragCoord.xy+seed)-.5)*grain*(1.-.6*c);gl_FragColor=vec4(c,1.);}` };

export function finish(renderer, scene, camera, { bloom = 0.4, radius = 0.6, threshold = 0.9, vignette = 0.35, grain = 0.03, tint = '#ffffff' }) {
  const size = renderer.getDrawingBufferSize(new T.Vector2());
  const rt = new T.WebGLRenderTarget(size.x, size.y, { type: T.HalfFloatType, samples: 4 });
  const c = new EffectComposer(renderer, rt); c.setPixelRatio(1); c.setSize(size.x, size.y);
  c.addPass(new RenderPass(scene, camera)); const b = new UnrealBloomPass(new T.Vector2(size.x, size.y), bloom, radius, threshold); c.addPass(b); c.addPass(new OutputPass());
  const g = new ShaderPass(GRADE); g.uniforms.vig.value = vignette; g.uniforms.grain.value = grain; g.uniforms.tint.value = new T.Color(tint); c.addPass(g);
  return { render: (t) => { g.uniforms.seed.value = Math.floor((t % LOOP) * 24) * 17.3; c.render(); }, resize: (w, h) => c.setSize(w, h) };
}
