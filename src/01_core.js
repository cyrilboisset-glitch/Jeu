import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  low:    { dpr: 1.0, msaa: 0, bloom: 0.6, stars: 2500, dust: 220, nebula: 512,  planet: 512,  rocks: 150, debris: 90,  fire: 2, sparks: 900,  exhaust: 240, terrain: 110, props: .45 },
  medium: { dpr: 1.5, msaa: 0, bloom: 0.8, stars: 4500, dust: 420, nebula: 768,  planet: 1024, rocks: 260, debris: 180, fire: 3, sparks: 1800, exhaust: 420, terrain: 170, props: .75 },
  ultra:  { dpr: 2.0, msaa: 4, bloom: 1.0, stars: 8000, dust: 700, nebula: 1024, planet: 2048, rocks: 420, debris: 300, fire: 3, sparks: 3200, exhaust: 700, terrain: 240, props: 1 }
};
const MAX = QUALITY.ultra;
const settings = {
  quality: QUALITY[store.get('nd.quality')] ? store.get('nd.quality') : (isTouch ? 'medium' : 'ultra'),
  difficulty: store.get('nd2.difficulty') || 'normal', autofire: store.get('nd2.autofire') !== '0',
  invertY: store.get('nd2.invertY') === '1',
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

const sunLight = new THREE.DirectionalLight(0xffd2a8, 2.8);
const rimLight = new THREE.DirectionalLight(0xff2fbf, 1.3);
rimLight.position.set(-1, -0.2, -0.4);
const fillLight = new THREE.DirectionalLight(0x70eaff, 1.5);
fillLight.position.set(-0.4, 0.8, 1);
scene.add(sunLight, rimLight, fillLight, new THREE.AmbientLight(0x1c2740, 1.3));
const boomLight = new THREE.PointLight(0xff8a30, 0, 140, 1.4);     // toujours présente : évite les recompilations
actors.add(boomLight);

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

/* ============================================================ Post-traitement : bloom + étalonnage + tone mapping ACES */
const finalShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color() },
              uAberr: { value: 0 }, uWarp: { value: 0 }, uSlow: { value: 0 }, uDamage: { value: 0 }, uHeat: { value: 0 }, uFade: { value: 0 }, uGrade: { value: 0 }, uCB: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uFlash, uAberr, uWarp, uSlow, uDamage, uHeat, uFade; uniform int uGrade, uCB; uniform vec3 uFlashColor; varying vec2 vUv;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 d = vUv - .5; float r2 = dot(d,d);
      vec2 uv = vUv;
      if (uHeat > .01) uv += (vec2(n2(vUv*18.+uTime*9.), n2(vUv*18.-uTime*7.))-.5) * .012 * uHeat;
      vec2 off = d * (.0035 + .022*uAberr + .012*uWarp) * (r2*3.);
      vec3 col = vec3(texture2D(tDiffuse, uv+off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv-off).b);
      if (uWarp > .02) {                                  // flou radial de vitesse
        vec3 acc = col; float k = uWarp*.028*smoothstep(.02,.2,r2);
        for (int i=1;i<6;i++) acc += texture2D(tDiffuse, uv - d*k*float(i)).rgb;
        col = acc/6.;
      }
      float lum = dot(col, vec3(.2126,.7152,.0722));
      col = mix(col, vec3(lum)*vec3(.8,.95,1.25), uSlow*.45);
      col += uFlashColor * uFlash*uFlash * 1.5;
      col *= 1. - smoothstep(.16,.75,r2) * (.6 + .2*uSlow);
      col += vec3(1.,.02,.18) * uDamage * smoothstep(.07,.5,r2) * .55;
      if (uHeat > .01) {                                  // plasma d'entrée atmosphérique
        float a = atan(d.y, d.x + 1e-5);
        float flame = n2(vec2(a*9., length(d)*14. - uTime*13.))*.65 + n2(vec2(a*23., length(d)*30. - uTime*21.))*.35;
        float m = smoothstep(.02,.34,r2 + (flame-.5)*.18);
        col = mix(col, mix(vec3(1.,.16,.02), vec3(1.,.8,.45), flame*flame) * (1.+flame), m*uHeat*.92);
        col += vec3(1.,.4,.12) * uHeat*uHeat * .12;
      }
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
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898,78.233)))*43758.5453) - .5) / 160.;  // anti-banding
    }`
};
let composer = null, renderPass = null, bloom = null, finalPass = null, resScale = 1;
function buildComposer() {
  const current = renderPass ? renderPass.scene : scene;
  if (composer) { composer.passes.forEach(p => p.dispose && p.dispose()); composer.dispose(); }
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: Q.msaa });
  composer = new EffectComposer(renderer, target);
  renderPass = new RenderPass(current, camera);
  composer.addPass(renderPass);
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .62, .45, .98);
  const baseSetSize = bloom.setSize.bind(bloom), k = Q.bloom;
  bloom.setSize = (w, h) => baseSetSize(Math.max(64, Math.round(w * k)), Math.max(64, Math.round(h * k)));
  composer.addPass(bloom);
  finalPass = new ShaderPass(finalShader);
  composer.addPass(finalPass);
}
