import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeGeometries as mergeRaw } from 'three/addons/utils/BufferGeometryUtils.js';

/* ============================================================ Outils */
const TAU = Math.PI * 2;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp;
const damp = THREE.MathUtils.damp;
const lerp = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;
const V3 = THREE.Vector3;
const Quat = THREE.Quaternion;
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString(LOCALE);
const fmtDist = d => d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(d < 10000 ? 1 : 0).replace('.', LANG === 'en' ? '.' : ',') + ' km';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* navigation privée */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* navigation privée */ } }
};
/* fusion tolérante : les pièces indexées et non indexées se mélangent, les coordonnées manquantes valent zéro */
function mergeGeometries(list) {
  const mixed = list.some(g => !g.index) && list.some(g => g.index), names = new Set(list.flatMap(g => Object.keys(g.attributes)));
  return mergeRaw(list.map(g => {
    const n = mixed && g.index ? g.toNonIndexed() : g;
    n.clearGroups();
    for (const k of names) if (!n.attributes[k]) n.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * (k === 'uv' ? 2 : 3)), k === 'uv' ? 2 : 3));
    return n;
  }));
}
/* générateur pseudo-aléatoire reproductible */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const isTouch = matchMedia('(pointer: coarse)').matches;
const vibrate = pattern => { try { navigator.vibrate?.(pattern); } catch { /* non disponible */ } };

/* ============================================================ Qualité et réglages */
const QUALITY = {
  low:    { dpr: 1.0, msaa: 0, bloom: 0.5, shade: 0, rays: 0, stars: 3000, dust: 220, nebula: 512,  planet: 512,  hero: 1024, rocks: 190, debris: 90,  fire: 2, fireSteps: 6, sparks: 900,  exhaust: 240, terrain: 120, props: .4, shadow: 0 },
  medium: { dpr: 1.5, msaa: 0, bloom: 0.6, shade: 7, rays: 8, stars: 6000, dust: 420, nebula: 1024, planet: 1024, hero: 2048, rocks: 360, debris: 180, fire: 3, fireSteps: 9, sparks: 1800, exhaust: 420, terrain: 190, props: .75, shadow: 1024 },
  ultra:  { dpr: 2.0, msaa: 4, bloom: 0.8, shade: 12, rays: 16, stars: 11000, dust: 700, nebula: 1536, planet: 1024, hero: 4096, rocks: 620, debris: 300, fire: 4, fireSteps: 14, sparks: 3200, exhaust: 700, terrain: 260, props: 1, shadow: 2048 }
};
const MAX = QUALITY.ultra;
const settings = {
  quality: QUALITY[store.get('nd.quality')] ? store.get('nd.quality') : (isTouch ? 'medium' : 'ultra'),
  difficulty: store.get('nd2.difficulty') || 'normal', autofire: store.get('nd2.autofire') !== '0',
  invertY: store.get('nd2.invertY') === '1', slide: (+store.get('nd12.slide') || 0) & 3,          // deux doigts ou molette : 0 vitesse, 2 altitude ; + 1 : sens inversé
  voice: store.get('nd2.voice') === '1',
  view: store.get('nd3.view') || 'chase', sens: +(store.get('nd3.sens') || 1), damageNumbers: store.get('nd3.dmgnum') !== '0'
};
let Q = QUALITY[settings.quality];
document.body.classList.toggle('touch', isTouch);

/* ============================================================ Rendu */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setClearColor(0x000000);
renderer.domElement.id = 'view3d';
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();                 // l'espace
const actors = new THREE.Group();                // vaisseaux, tirs et effets : suivent le joueur d'une scène à l'autre
scene.add(actors);
const camera = new THREE.PerspectiveCamera(62, 1, 1, 200000);

/* Une seule source franche : le soleil. Le reste est de la lumière renvoyée par la planète voisine et par la nébuleuse. */
const sunDirW = { value: new V3(0, 0, 1) };                                         // direction du soleil, partagée avec les ombres douces
const shadeSteps = { value: 0 };
const beltHaze = { value: new THREE.Vector4(.34, .215, .135, 0) };                 // poussière de la Ceinture : couleur, présence autour de la caméra
const sunLight = new THREE.DirectionalLight(0xffe0bd, 3.6);
const rimLight = new THREE.DirectionalLight(0xff2fbf, .2);
rimLight.position.set(-1, -0.2, -0.4);
const fillLight = new THREE.DirectionalLight(0x70eaff, .4);
fillLight.position.set(-0.4, 0.8, 1);
const spaceAmbient = new THREE.AmbientLight(0x22304c, .55);
scene.add(sunLight, rimLight, fillLight, spaceAmbient);
const boomLight = new THREE.PointLight(0xff8a30, 0, 140, 1.4);     // toujours présente : évite les recompilations
actors.add(boomLight);
/* éclairs de tir et d'impact : une réserve fixe de lampes, dont le nombre ne dépend que de la qualité */
const flashLights = [[90, 1.5], [120, 1.5]].map(([reach, decay]) => { const l = new THREE.PointLight(0xffffff, 0, reach, decay); l.userData.fade = 18; actors.add(l); return l; });
function lightFlash(i, pos, r, g, b, power, fade = 18) {
  const l = flashLights[i]; if (!l.visible || l.intensity > power) return;
  l.position.copy(pos); l.color.setRGB(r, g, b); l.intensity = power; l.userData.fade = fade;
}
function updateFlashLights(dt) { for (const l of flashLights) l.intensity = l.intensity < .5 ? 0 : l.intensity * Math.exp(-l.userData.fade * dt); }

const tmp = new V3(), tmp2 = new V3(), tmp3 = new V3(), tmp4 = new V3();
const tmpQ = new Quat(), tmpQ2 = new Quat(), tmpM = new THREE.Matrix4();
const dummy = new THREE.Object3D();
const UP = new V3(0, 1, 0), FWD = new V3(0, 0, -1), ZP = new V3(0, 0, 1);

function instanced(geo, mat, n, parent = actors) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < n; i++) m.setColorAt(i, white);
  m.count = 0;
  parent.add(m);
  return m;
}
function commit(m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
function freeSlot(list) { for (const x of list) if (!x.alive) return x; return null; }

/* état des effets d'écran */
const fx = { trauma: 0, flash: 0, flashColor: new THREE.Color(1, .6, .3), aberr: 0, slow: 0, boom: 0, damage: 0, heat: 0, fade: 0, warp: 0 };

/* ============================================================ Post-traitement : anticrénelage, éclat du soleil, étalonnage, tone mapping ACES */
const finalShader = {
  uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color() },
              uAberr: { value: 0 }, uWarp: { value: 0 }, uSlow: { value: 0 }, uDamage: { value: 0 }, uHeat: { value: 0 }, uFade: { value: 0 }, uGrade: { value: 0 }, uCB: { value: 0 },
              uSunPos: { value: new THREE.Vector2(-9, -9) }, uSunI: { value: 0 }, uSunCol: { value: new THREE.Color(1, .75, .5) }, uAspect: { value: 1 }, uRays: { value: 0 }, uTone: { value: new V3(1, 1, 1) }, tAO: { value: null }, uAO: { value: 0 }, uSharp: { value: .55 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 uPx, uSunPos; uniform float uTime, uFlash, uAberr, uWarp, uSlow, uDamage, uHeat, uFade, uSunI, uAspect; uniform int uGrade, uCB, uRays;
    uniform vec3 uFlashColor, uSunCol, uTone; uniform sampler2D tAO; uniform float uAO, uSharp; varying vec2 vUv;
    float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    float nr(float a, float n, float y){ vec2 p = vec2((a*.15915494 + .5)*n, y), i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float x1 = mod(i.x + 1., n); return mix(mix(h2(i), h2(vec2(x1, i.y)), f.x), mix(h2(i+vec2(0,1)), h2(vec2(x1, i.y + 1.)), f.x), f.y); }     // bruit qui se referme après un tour
    vec3 tap(vec2 p){ vec3 c = max(texture2D(tDiffuse, p).rgb, 0.); return c/(1. + max(c.r, max(c.g, c.b))); }     // domaine compressé : les néons ne crénellent plus
    float lu(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
    vec3 smoothTap(vec2 p){
      vec3 m = tap(p);
      vec3 ta = tap(p + uPx*vec2(-1.,-1.)), tb = tap(p + uPx*vec2(1.,-1.)), tc = tap(p + uPx*vec2(-1.,1.)), td = tap(p + uPx); float a = lu(ta), b = lu(tb), c = lu(tc), d = lu(td), l = lu(m);
      vec3 crisp = max(m + clamp((m - (ta + tb + tc + td)*.25)*uSharp, -.035, .035), 0.);                                    // netteté mesurée, sans liseré
      float mn = min(l, min(min(a,b), min(c,d))), mx = max(l, max(max(a,b), max(c,d)));
      if (mx - mn < max(.022, mx*.09)) return crisp;
      vec2 dir = vec2((c+d) - (a+b), (a+c) - (b+d));
      dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((a+b+c+d)*.03, .0078)), -8., 8.) * uPx;
      vec3 A = .5*(tap(p - dir*.1667) + tap(p + dir*.1667)), B = A*.5 + .25*(tap(p - dir*.5) + tap(p + dir*.5));
      float lb = lu(B);
      return lb < mn || lb > mx ? A : B;
    }
    void main(){
      vec2 d = vUv - .5; float r2 = dot(d,d);
      vec2 uv = vUv;
      if (uHeat > .01) uv += (vec2(n2(vUv*18.+uTime*9.), n2(vUv*18.-uTime*7.))-.5) * .012 * uHeat;
      vec3 col = smoothTap(uv);
      float ab = .0012 + .02*uAberr + .012*uWarp;
      if (ab*r2 > .0004) { vec2 off = d*ab*r2*3.; col.r = mix(col.r, tap(uv+off).r, .85); col.b = mix(col.b, tap(uv-off).b, .85); }
      if (uWarp > .02) {                                  // flou radial de vitesse
        vec3 acc = col; float k = uWarp*.03*smoothstep(.015,.2,r2), j = h2(gl_FragCoord.xy + uTime);
        for (int i=1;i<6;i++) acc += tap(uv - d*k*(float(i) - j));
        col = acc/6.;
      }
      col = col / max(1. - max(col.r, max(col.g, col.b)), .004);
      if (uAO > 0.) { float ao = texture2D(tAO, uv).r, l0 = lu(col); ao = mix(ao, 1., smoothstep(.9, 2.6, l0)); col *= mix(vec3(1.), mix(vec3(ao*.92, ao*.95, ao), vec3(1.), ao*ao), uAO); }       // les recoins s'assombrissent, pas les néons
      if (uSunI > .002) {                                 // le soleil : masqué par tout ce qui passe devant lui
        vec2 sp = clamp(uSunPos, .004, .996); float vis = 0.;
        for (int i=0;i<5;i++) { float a = float(i)*1.2566; vis += smoothstep(1.1, 3.2, lu(max(texture2D(tDiffuse, sp + (i == 0 ? vec2(0.) : vec2(cos(a), sin(a)*uAspect)*.006)).rgb, 0.))); }
        vis *= .13*uSunI;
        vec2 q = (vUv - uSunPos)*vec2(uAspect, 1.); float l = length(q), an = atan(q.y, q.x);
        float burst = pow(max(0., 1. - l*1.5), 6.) * (.45 + .55*n2(vec2(an*9., 3.))) + pow(abs(cos(an*3.)), 260.)*exp(-l*7.)*.8;
        col += uSunCol * vis * (burst*.42 + exp(-abs(q.y)*150.)*exp(-abs(q.x)*2.6)*.5 + .010/(l*l*9. + .10));
        vec2 ax = (.5 - uSunPos)*vec2(uAspect, 1.); vec2 c0 = (vUv - .5)*vec2(uAspect, 1.);
        float g = 0.;                                     // reflets d'objectif, discrets
        vec3 gh = vec3(0.);
        for (int i=0;i<4;i++) { float f = float(i); float k = .35 + f*.42, rad = .035 + .045*fract(f*1.7 + .3);
          float dd = length(c0 - ax*k)/rad; gh += (smoothstep(1.,.82,dd)*(.25 + .75*smoothstep(.2,1.,dd))) * (i == 0 ? vec3(.2,.9,1.) : i == 1 ? vec3(1.,.35,.7) : i == 2 ? vec3(1.,.6,.2) : vec3(.3,.6,1.)); }
        col += gh * vis * .018;
        if (uRays > 0) {                                  // rais de lumière autour des silhouettes
          vec2 st = (uSunPos - vUv) / float(uRays) * .55; vec2 p = vUv + st*h2(gl_FragCoord.xy + uTime); float acc = 0., w = 1.;
          for (int i=0;i<16;i++) { if (i >= uRays) break; acc += min(max(lu(texture2D(tDiffuse, clamp(p, .002, .998)).rgb) - 1.4, 0.), 2.)*w; w *= .93; p += st; }
          col += uSunCol * acc / float(uRays) * .13 * uSunI * exp(-l*2.8);
        }
      }
      float lum = dot(col, vec3(.2126,.7152,.0722));
      col = mix(col, vec3(lum)*vec3(.8,.95,1.25), uSlow*.45);
      col += uFlashColor * uFlash*uFlash * 1.5;
      col *= 1. - smoothstep(.14,.72,r2*(.75 + .25*uAspect*.56)) * (.5 + .2*uSlow);
      col += vec3(1.,.02,.18) * uDamage * smoothstep(.07,.5,r2) * .55;
      if (uHeat > .01) {                                  // plasma d'entrée atmosphérique : langues de feu qui s'écoulent vers l'arrière
        float a = atan(d.y, d.x + 1e-5), rr = length(d);
        float f1 = nr(a, 44., rr*7. - uTime*9.), f2 = nr(a, 131., rr*15. - uTime*17.), f3 = nr(a, 345., rr*26. - uTime*31.);
        float flame = f1*.5 + f2*.32 + f3*.18;
        float m = smoothstep(.30,.92, rr*1.15 + (flame-.5)*.62);
        vec3 fire = mix(vec3(.55,.03,.01), vec3(1.6,.34,.05), smoothstep(.3,.62,flame)); fire = mix(fire, vec3(2.4,1.5,.8), smoothstep(.62,.86,flame));
        col = mix(col, fire*(.5 + 1.1*m), m*uHeat*.78);
        col += vec3(1.,.32,.08) * uHeat*uHeat * .07;
      }
      col = pow(max(col, 0.), uTone);
      col = mix(vec3(dot(col, vec3(.2126,.7152,.0722))), col, 1.06);
      col *= 1. - uFade;
      if (uGrade > 0) {                                   // filtres du mode photo
        float g = dot(col, vec3(.2126,.7152,.0722));
        if (uGrade == 1) col *= vec3(1.18, 1.0, .8);
        else if (uGrade == 2) col *= vec3(.8, 1.0, 1.25);
        else if (uGrade == 3) col = vec3(g) * 1.05;
        else if (uGrade == 4) col = mix(vec3(g) * vec3(1.15, .95, .72), col, .3) + vec3(.008, .004, 0.);
        else col = max(mix(vec3(g), col, 1.45), 0.) * 1.08;
      }
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      if (uCB > 0) {                                      // daltonisme : l'écart perdu est reporté sur les couleurs vues
        vec3 c = gl_FragColor.rgb, s;
        if (uCB == 1) s = vec3(dot(c, vec3(.567,.433,0.)), dot(c, vec3(.558,.442,0.)), dot(c, vec3(0.,.242,.758)));
        else if (uCB == 2) s = vec3(dot(c, vec3(.625,.375,0.)), dot(c, vec3(.7,.3,0.)), dot(c, vec3(0.,.3,.7)));
        else s = vec3(dot(c, vec3(.95,.05,0.)), dot(c, vec3(0.,.433,.567)), dot(c, vec3(0.,.475,.525)));
        vec3 e = c - s;
        c += uCB == 3 ? vec3(e.r + .7*e.b, e.g + .7*e.b, 0.) : vec3(0., .7*e.r + e.g, .7*e.r + e.b);
        gl_FragColor.rgb = clamp(c, 0., 1.);
      }
      float gl = dot(gl_FragColor.rgb, vec3(.333));
      gl_FragColor.rgb += (h2(gl_FragCoord.xy + fract(uTime)*91.) - .5) * (.006 + .016*gl*(1. - gl));                // grain fin, évite les bandes
    }`
};
/* occlusion ambiante : à demi-résolution depuis la profondeur, puis lissage qui respecte les contours ; l'image finale l'applique hors des sources de lumière */
Object.assign(QUALITY.low, { ao: 0 }); Object.assign(QUALITY.medium, { ao: 8 }); Object.assign(QUALITY.ultra, { ao: 14 });
const aoShared = { tDepth: { value: null }, uP: { value: new THREE.Vector4() }, uZ: { value: new THREE.Vector2() }, uTx: { value: new THREE.Vector2() } };
const AO_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', AO_DEPTH = 'float dist(vec2 u){ return uP.w/(textureLod(tDepth, u, 0.).r*2. - 1. + uP.z); }';
const aoMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...aoShared, uN: { value: 8 }, uFar: { value: new THREE.Vector2(500, 1500) }, uMaxR: { value: 30 } }, vertexShader: AO_VERT, fragmentShader: /* glsl */`
  varying vec2 vUv; uniform highp sampler2D tDepth; uniform vec4 uP; uniform vec2 uTx, uFar; uniform float uMaxR; uniform int uN; ${AO_DEPTH}
  vec3 at(vec2 u){ float z = dist(u); return vec3((u*2. - 1.)/uP.xy*z, -z); }
  void main(){
    vec3 p = at(vUv); float z = -p.z; if (z > uFar.y) { gl_FragColor = vec4(1., 1., 0., 1.); return; }
    vec3 l = p - at(vUv - vec2(uTx.x, 0.)), r = at(vUv + vec2(uTx.x, 0.)) - p, d = p - at(vUv - vec2(0., uTx.y)), t = at(vUv + vec2(0., uTx.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(t.z) ? d : t));
    float R = clamp(z*.085, .10, uMaxR), sr = R*uP.y/z*.5, a = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))*6.2831853, s = 0., N = float(uN);
    for (int i=0;i<16;i++) { if (i >= uN) break; float k = (float(i) + .5)/N, an = a + float(i)*2.39996; vec2 o = vec2(cos(an)*uP.x/uP.y, sin(an))*sr*(.08 + .92*k); vec3 v = at(vUv + o) - p; float vv = dot(v, v), vn = dot(v, n) - z*.0035 - .004;
      s += max(vn, 0.)*max(1. - vv/(R*R), 0.)/(vv/R + .012*R); }
    float ao = clamp(1. - s/N*2.1, 0., 1.); gl_FragColor = vec4(mix(ao, 1., smoothstep(uFar.x, uFar.y, z)), 0., 0., 1.); }` });
const aoBlurMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...aoShared, tAO: { value: null }, uFar: aoMat.uniforms.uFar }, vertexShader: AO_VERT, fragmentShader: /* glsl */`
  varying vec2 vUv; uniform highp sampler2D tDepth; uniform sampler2D tAO; uniform vec4 uP; uniform vec2 uTx, uFar; ${AO_DEPTH}
  void main(){ float z = dist(vUv), s = 0., w = 0.; if (z > uFar.y) { gl_FragColor = vec4(1.); return; } for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 o = vUv + vec2(x, y)*uTx*1.5; float k = exp(-abs(dist(o) - z)/(z*.02 + .01)*2.) + 1e-4; s += texture2D(tAO, o).r*k; w += k; } gl_FragColor = vec4(s/w); }` });
let aoA = null, aoB = null;
class AOPass extends Pass {
  constructor() { super(); this.needsSwap = false; const o = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; aoA = new THREE.WebGLRenderTarget(4, 4, o); aoB = new THREE.WebGLRenderTarget(4, 4, o); this.q = new FullScreenQuad(aoMat); }
  setSize(w, h) { w = Math.max(4, w >> 1); h = Math.max(4, h >> 1); aoA.setSize(w, h); aoB.setSize(w, h); aoShared.uTx.value.set(1 / w, 1 / h); }
  render(rd, write, read) {
    const e = camera.projectionMatrix.elements, before = rd.getRenderTarget(); aoShared.tDepth.value = read.depthTexture; aoShared.uP.value.set(e[0], e[5], e[10], e[14]);
    aoMat.uniforms.uN.value = Q.ao; const out = env !== 'surface' || renderPass.scene === scene; aoMat.uniforms.uFar.value.set(out ? 900 : 260, out ? 2600 : 1500); aoMat.uniforms.uMaxR.value = out ? 40 : 14;
    this.q.material = aoMat; rd.setRenderTarget(aoA); this.q.render(rd); aoBlurMat.uniforms.tAO.value = aoA.texture; this.q.material = aoBlurMat; rd.setRenderTarget(aoB); this.q.render(rd); rd.setRenderTarget(before);
    finalPass.uniforms.tAO.value = aoB.texture; finalPass.uniforms.uAO.value = 1;
  }
  dispose() { aoA.dispose(); aoB.dispose(); }
}
let composer = null, renderPass = null, bloom = null, finalPass = null, resScale = 1;
function buildComposer() {
  const current = renderPass ? renderPass.scene : scene;
  if (composer) { composer.passes.forEach(p => p.dispose && p.dispose()); composer.dispose(); }
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: Q.msaa });
  if (Q.ao || isAnime()) target.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  composer = new EffectComposer(renderer, target);
  renderPass = new RenderPass(current, camera);
  { const draw = renderPass.render.bind(renderPass); renderPass.render = (rd, write, read, ...o) => { airViews(read); draw(rd, write, read, ...o); airDone(); if (read.depthTexture) { const e = camera.projectionMatrix.elements; aoShared.tDepth.value = read.depthTexture; aoShared.uP.value.set(e[0], e[5], e[10], e[14]); } }; }      // voir 49_air.js
  composer.addPass(renderPass);
  if (Q.ao) { composer.addPass(new AOPass()); composer.addPass(new LensPass()); }
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .34, .72, 1.0);
  bloom.highPassUniforms.smoothWidth.value = .9;
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader      // un néon très vif ne doit pas noyer l'écran
    .replace('float v = luminance( texel.xyz );', 'texel.rgb *= min(1., 5. / max(max(texel.r, max(texel.g, texel.b)), .001));\n\t\t\tfloat v = luminance( texel.xyz );');
  const baseSetSize = bloom.setSize.bind(bloom), k = Q.bloom;
  bloom.setSize = (w, h) => baseSetSize(Math.max(64, Math.round(w * k)), Math.max(64, Math.round(h * k)));
  composer.addPass(bloom);
  finalPass = isAnime() ? toonPass() : new ShaderPass(finalShader);
  composer.addPass(finalPass);
  if (isAnime()) composer.addPass(toonSmooth());
}
