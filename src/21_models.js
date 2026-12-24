/* ============================================================ Matériaux des ennemis et boss */
const C = {                       // couleurs de sommets : coques sombres, néons HDR
  H1: [.30, .31, .44], H2: [.62, .58, .68], H3: [.09, .09, .14], HR: [.42, .16, .26],
  CY: [.1, 2.3, 2.9], MG: [3.0, .12, 1.8], OR: [3.0, .95, .08], RD: [3.2, .2, .15], WH: [2.6, 2.4, 3.0], GN: [.2, 2.2, 1.0]
};
function hullMaterial(rim = [0, 0, 0], dens = 1, lights = 0) {   // liseré coloré ; l'excédent de couleur d'instance (> 1) devient un flash d'impact
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .72, roughness: .36 });
  addPanelLines(mat, dens, lights);
  const base = mat.onBeforeCompile;
  const uRim = { value: new THREE.Color(...rim) };
  mat.onBeforeCompile = sh => {
    base(sh);
    sh.uniforms.uRim = uRim;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += max(vColor.rgb - vec3(1.), vec3(0.)) + vColor.rgb*.07 + uRim * pow(max(1. - abs(dot(normal, normalize(vViewPosition))), 0.), 2.2);`);
  };
  mat.customProgramCacheKey = () => 'nd-hull';
  return mat;
}
const neonMaterial = () => new THREE.MeshBasicMaterial({ vertexColors: true });
const bossNeon = neonMaterial();                      // néons des cuirassés : vus de très près, ils ne doivent pas tout brûler
bossNeon.color.setScalar(.34);

function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.clearGroups();
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(color, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const model = (hull, neon) => ({ hull: mergeGeometries(hull), neon: mergeGeometries(neon) });
const ball = (r, x, y, z, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h).translate(x, y, z);
const hoop = (r, t, x, y, z, seg = 32) => new THREE.TorusGeometry(r, t, 6, seg).translate(x, y, z);

/* ---------- Ennemis (nez vers +Z, vers le joueur) ---------- */
function droneModel() {          // « Frelon »
  const h = [], n = [];
  const sec = [{ z: -.8, w: .12, h: .1, y: 0 }, { z: -.2, w: .36, h: .25, y: 0 }, { z: .4, w: .24, h: .18, y: 0 }, { z: 1.1, w: .02, h: .02, y: 0 }];
  h.push(paint(loft(sec), C.H2));
  enemyDetail(h, n, { sec, seed: 201, count: 34, size: .9, wings: [[[[.2, -.2], [1.2, -.55], [1.34, .8], [.95, .12], [.22, .4]], .045, 12]],
    nozzles: [[-.2, 0, -.72, .12], [.2, 0, -.72, .12]], cannons: [[-.62, -.07, 1.05, .65, .028], [.62, -.07, 1.05, .65, .028]] });
  for (const s of [-1, 1]) {
    h.push(paint(plate([[s*.2, -.2], [s*1.2, -.55], [s*1.34, .8], [s*.95, .12], [s*.22, .4]], .07), C.HR));
    h.push(paint(box(.07, .5, .42, s*.28, .24, -.45, -s*.5), C.H1));
    n.push(paint(bar([s*1.2, 0, -.55], [s*1.34, 0, .8], .04), C.MG));
    n.push(paint(bar([s*.24, .05, .38], [s*.94, .05, .13], .024), C.MG));
    h.push(paint(bar([s*.62, -.04, .1], [s*.62, -.07, .5], .03), C.H3));
  }
  n.push(paint(ball(.17, 0, .15, .46), C.MG), paint(hoop(.2, .02, 0, .15, .44, 18), C.OR));
  return model(h, n);
}
function fighterModel() {        // « Faucheur »
  const h = [], n = [];
  const sec = [{ z: -1.2, w: .28, h: .22, y: 0 }, { z: -.4, w: .66, h: .48, y: 0 }, { z: .55, w: .48, h: .38, y: .02 }, { z: 1.15, w: .12, h: .1, y: 0 }];
  h.push(paint(loft(sec), C.H1));
  enemyDetail(h, n, { sec, seed: 301, count: 60, size: 1.3, wings: [[[[.4, -.7], [1.75, -.4], [2.0, .5], [1.35, 2.0], [1.4, .6], [.45, .25]], .11, 26]],
    nozzles: [[-.3, 0, -1.2, .19], [.3, 0, -1.2, .19], [-1.05, -.14, -.35, .13], [1.05, -.14, -.35, .13]], cannons: [[-.72, -.2, 1.5, 1.0, .05], [.72, -.2, 1.5, 1.0, .05]] });
  h.push(paint(loft([{ z: -.7, w: .1, h: .1, y: .42 }, { z: 0, w: .24, h: .24, y: .48 }, { z: .5, w: .05, h: .05, y: .36 }]), C.H2));
  for (const s of [-1, 1]) {
    h.push(paint(plate([[s*.4, -.7], [s*1.75, -.4], [s*2.0, .5], [s*1.35, 2.0], [s*1.4, .6], [s*.45, .25]], .2), C.H2));
    h.push(paint(box(.09, 1.15, .7, s*1.72, .3, -.15, -s*.38), C.HR));
    h.push(paint(tube([[.001, -.5], [.14, -.4], [.16, .6], [.1, .8], [.001, .8]], s*1.05, -.14, .2, 10), C.H3));
    n.push(paint(bar([s*2.0, .05, .5], [s*1.37, .05, 1.96], .045), C.OR));
    n.push(paint(bar([s*1.76, .08, -.4], [s*2.0, .08, .5], .04), C.OR));
    n.push(paint(bar([s*1.95, .82, -.15], [s*1.6, -.1, -.15], .028), C.OR));
    n.push(paint(ball(.11, s*1.05, -.14, 1.02), C.RD));
    h.push(paint(bar([s*.45, -.12, .2], [s*.72, -.2, .9], .045), C.H3), paint(box(.08, .1, .7, s*.72, -.14, .7), C.H2));
    h.push(paint(tube([[.001, .1], [.17, .3], [.19, .75], [.1, .9]], s*.55, .05, -.5, 10), C.H2));
    n.push(paint(hoop(.19, .022, s*.55, .05, .15, 16), C.MG));
  }
  n.push(paint(ball(.24, 0, .14, .92), C.OR), paint(hoop(.27, .025, 0, .1, .98, 20), C.RD));
  for (let i = 0; i < 3; i++) h.push(paint(box(.5 - i * .09, .045, .06, 0, .46 - i * .01, -.55 - i * .16), C.H3));
  return model(h, n);
}
function bomberModel() {         // « Manta »
  const h = [], n = [];
  h.push(paint(plate([[0, 1.7], [1.4, 1.05], [3.4, -.2], [3.75, -1.25], [1.9, -.85], [.9, -1.7], [0, -1.35], [-.9, -1.7], [-1.9, -.85], [-3.75, -1.25], [-3.4, -.2], [-1.4, 1.05]], .28, 0, .06), C.H1));
  const sec = [{ z: -1.55, w: .55, h: .35, y: 0 }, { z: -.5, w: 1.15, h: .8, y: .05 }, { z: .7, w: .9, h: .64, y: 0 }, { z: 1.85, w: .22, h: .16, y: 0 }];
  h.push(paint(loft(sec), C.H2));
  const deck = [[.95, -1.4], [1.75, -.75], [3.45, -1.05], [3.2, -.3], [1.35, .9], [.95, .9]];
  enemyDetail(h, n, { sec, seed: 401, count: 90, size: 1.9, wings: [[deck, .17, 44], [deck, -.17, 20]],
    nozzles: [[-.34, .06, -1.55, .27], [.34, .06, -1.55, .27], [-1.55, -.16, -.68, .18], [1.55, -.16, -.68, .18]], cannons: [[-.55, -.34, 2.2, 1.2, .07], [.55, -.34, 2.2, 1.2, .07]] });
  for (const s of [-1, 1]) {                                     // tourelles dorsales, conduites et dérives
    h.push(paint(new THREE.CylinderGeometry(.27, .34, .16, 10).translate(s*1.35, .23, .15), C.H3), paint(new THREE.SphereGeometry(.22, 12, 6, 0, TAU, 0, Math.PI / 2).translate(s*1.35, .3, .15), C.H2));
    for (const dx of [-.07, .07]) h.push(paint(bar([s*1.35 + dx, .38, .2], [s*1.35 + dx, .38, .85], .035), C.H3));
    n.push(paint(ball(.06, s*1.35, .5, .12), C.RD), paint(hoop(.3, .02, 0, 0, 0, 20).rotateX(Math.PI / 2).translate(s*1.35, .32, .15), C.OR));
    h.push(paint(bar([s*.9, .2, -1.0], [s*2.6, .17, -.75], .05), C.H3), paint(bar([s*.6, .55, -1.0], [s*.75, .4, .6], .06), C.H3));
    h.push(paint(box(.1, .75, .8, s*3.25, .42, -.8, -s*.3), C.HR));
    n.push(paint(bar([s*3.36, .76, -1.15], [s*3.36, .76, -.45], .03), C.MG));
  }
  h.push(paint(loft([{ z: -.9, w: .2, h: .14, y: .8 }, { z: -.1, w: .46, h: .34, y: .9 }, { z: .7, w: .1, h: .08, y: .68 }]), C.H1));
  for (const s of [-1, 1]) {
    for (const x of [1.55, 2.55]) {
      h.push(paint(tube([[.001, -.8], [.22, -.6], [.26, .4], [.15, .9], [.1, 1.2], [.001, 1.2]], s*x, -.16, x > 2 ? -.5 : .15, 10), C.H3));
      n.push(paint(ball(.12, s*x, -.16, x > 2 ? .72 : 1.37), C.RD));
    }
    h.push(paint(box(.12, .8, .9, s*3.2, .35, -.8, -s*.35), C.HR));
    n.push(paint(bar([0, .18, 1.72], [s*1.4, .18, 1.06], .045), C.MG));
    n.push(paint(bar([s*1.4, .18, 1.06], [s*3.42, .18, -.2], .045), C.MG));
    n.push(paint(bar([s*3.42, .18, -.2], [s*3.74, .18, -1.22], .045), C.OR));
    n.push(paint(bar([s*.9, .17, -1.66], [s*1.9, .17, -.85], .04), C.OR));
    n.push(paint(bar([s*3.45, .72, -.8], [s*3.18, .02, -.8], .03), C.MG));
    n.push(paint(ball(.2, s*.45, 0, -1.55), C.OR), paint(box(.5, .06, .09, s*.75, .52, .72, -s*.3), C.CY));
  }
  n.push(paint(box(.75, .12, .12, 0, -.02, 1.86), C.RD), paint(hoop(.3, .04, 0, .42, 1.24, 24), C.MG), paint(ball(.17, 0, .42, 1.22), C.WH));
  return model(h, n);
}
function mineModel() {           // « Oursin »
  const h = [paint(new THREE.IcosahedronGeometry(.56, 0), C.H3)], n = [];
  const base = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = new Set(), up = new V3(0, 1, 0), v = new V3();
  for (let i = 0; i < base.count; i++) {
    v.fromBufferAttribute(base, i).normalize();
    const key = v.toArray().map(a => a.toFixed(2)).join();
    if (seen.has(key)) continue;
    seen.add(key);
    const q = new THREE.Quaternion().setFromUnitVectors(up, v);
    h.push(paint(new THREE.ConeGeometry(.14, .62, 6).translate(0, .8, 0).applyQuaternion(q), C.H2));
    n.push(paint(ball(.075, v.x * 1.13, v.y * 1.13, v.z * 1.13, 6, 5), C.RD));
  }
  n.push(paint(hoop(.66, .035, 0, 0, 0), C.OR), paint(hoop(.66, .035, 0, 0, 0).rotateY(Math.PI / 2), C.OR), paint(ball(.2, 0, 0, .5), C.RD));
  return model(h, n);
}
function missileModel() {        // nez vers -Z
  const h = [paint(tube([[.001, -.55], [.09, -.35], [.09, .4], [.001, .4]], 0, 0, 0, 8), C.H2),
             paint(box(.4, .025, .18, 0, 0, .28), C.H1), paint(box(.025, .4, .18, 0, 0, .28), C.H1)];
  const n = [paint(ball(.11, 0, 0, .44, 8, 6), C.OR), paint(hoop(.095, .02, 0, 0, -.2, 10), C.MG)];
  return model(h, n);
}

/* ---------- Shaders : bouclier hexagonal, noyau d'énergie, œil ---------- */
const fxVert = /* glsl */`
  varying vec3 vP, vN, vV;
  void main(){ vP = position; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`;
function shieldMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uI: { value: 0 }, uColor: { value: new THREE.Color(color) } },
    vertexShader: fxVert,
    fragmentShader: /* glsl */`
      uniform float uT, uI; uniform vec3 uColor; varying vec3 vP, vN, vV;
      float hexEdge(vec2 p){ vec2 r = vec2(1.,1.7320508), h = r*.5; vec2 a = mod(p,r)-h, b = mod(p-h,r)-h;
        vec2 g = abs(dot(a,a) < dot(b,b) ? a : b); return .5 - max(g.x, dot(g, normalize(r))); }
      void main(){
        vec3 d = normalize(vP);
        float e = smoothstep(.09, 0., hexEdge(vec2(atan(d.z, d.x + 1e-5)/6.2831853*30., d.y*9.)));
        float f = pow(max(1. - abs(dot(normalize(vN), normalize(vV))), 0.), 2.2);
        float pulse = .6 + .4*sin(d.y*11. - uT*10.);
        gl_FragColor = vec4(uColor * (f*1.7 + e*(.12+f)*1.6*pulse) * uI, 1.);
      }`
  });
}
function energyMaterial(a, b) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uHit: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } },
    vertexShader: fxVert,
    fragmentShader: /* glsl */`
      uniform float uT, uHit; uniform vec3 uA, uB; varying vec3 vP, vN, vV; ${NOISE}
      void main(){
        float n = noise(vP*2.6 + vec3(0., uT*1.4, uT)), n2 = noise(vP*6.5 - uT*2.6);
        float f = pow(max(1. - abs(dot(normalize(vN), normalize(vV))), 0.), 2.);
        vec3 col = mix(uA, uB, smoothstep(.35,.72,n)) * (.3 + 2.1*pow(n2,3.)) + uB*f*.9 + vec3(uHit*1.1);
        gl_FragColor = vec4(col, 1.);
      }`
  });
}
function irisMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uHit: { value: 0 }, uCharge: { value: 0 } },
    vertexShader: fxVert,
    fragmentShader: /* glsl */`
      uniform float uT, uHit, uCharge; varying vec3 vP, vN, vV; ${NOISE}
      void main(){
        vec3 d = normalize(vP);
        float a = acos(clamp(d.z,-1.,1.)), ang = atan(d.y, d.x + 1e-5);
        float fib = noise(vec3(cos(ang)*7., sin(ang)*7., a*9. - uT*2.));
        float iris = smoothstep(.95,.88,a), pupil = smoothstep(.2,.27,a - uCharge*.14);
        vec3 col = vec3(.02,.01,.05) + vec3(.1,.02,.2)*noise(d*6.+uT);
        vec3 ic = mix(vec3(1.,.12,.6), vec3(.05,.85,1.), smoothstep(.25,.85,a)) * (.35 + 2.6*pow(fib,2.));
        col = mix(col, ic, iris*pupil);
        float q1 = (a-.25)*16., q2 = (a-.95)*22.;
        col += vec3(2.5,1.2,.4) * exp(-q1*q1);
        col += vec3(.1,1.6,2.2) * exp(-q2*q2);
        col += vec3(3.,.5,1.5) * uCharge * (1.-pupil);
        gl_FragColor = vec4(col + vec3(uHit), 1.);
      }`
  });
}

/* ---------- Boss 1 : « LÉVIATHAN », cuirassé ---------- */
function meshPair(group, hull, neon, rim, dens, lights, glow) {
  const hm = hullMaterial(rim, dens, lights), mh = new THREE.Mesh(mergeGeometries(hull), hm), mn = new THREE.Mesh(mergeGeometries(neon), glow || neonMaterial());
  group.add(mh, mn);
  return hm;
}
function leviathanModel() {
  const h = [], n = [];
  h.push(paint(loft([{ z: -6.2, w: 1.3, h: .9, y: 0 }, { z: -3.5, w: 2.7, h: 1.85, y: .1 }, { z: 0, w: 2.4, h: 1.65, y: 0 }, { z: 2.3, w: 1.75, h: 1.2, y: 0 }, { z: 2.9, w: 1.3, h: .9, y: 0 }]), C.H1));
  h.push(paint(loft([{ z: -4.6, w: .7, h: .5, y: 1.9 }, { z: -2.6, w: 1.05, h: .95, y: 2.15 }, { z: -.6, w: .35, h: .25, y: 1.75 }]), C.H2));
  h.push(paint(loft([{ z: -4, w: .5, h: .4, y: -1.8 }, { z: -1.5, w: .9, h: .8, y: -1.9 }, { z: 1.4, w: .2, h: .15, y: -1.3 }]), C.HR));
  h.push(paint(hoop(1.55, .28, 0, 0, 3.0, 28), C.H2));
  for (const s of [-1, 1]) {
    h.push(paint(plate([[s*1.7, 1.6], [s*2.9, 1.9], [s*2.3, 4.2], [s*1.45, 6.0], [s*1.7, 3.6], [s*1.55, 2.6]], .75, -.1, .08), C.H2));    // mâchoires
    h.push(paint(plate([[s*2.0, -4.9], [s*7.7, -3.3], [s*8.4, -.7], [s*6.4, .1], [s*4.2, -.3], [s*2.1, 1.3]], .48, -.25, .08), C.H1));
    h.push(paint(plate([[s*2.4, -3.7], [s*6.8, -2.6], [s*6.9, -1.2], [s*2.4, -.4]], .34, .2, .06), C.HR));
    h.push(paint(box(.28, 2.9, 2.1, s*7.9, .9, -2.3, -s*.26), C.H2));
    h.push(paint(tube([[.001, -2.2], [.55, -1.8], [.62, 1.2], [.35, 1.9], [.001, 1.9]], s*6.9, -.35, -1.6, 12), C.H3));
    n.push(paint(bar([s*2.15, -.2, 1.36], [s*4.2, -.2, -.25], .07), C.MG), paint(bar([s*6.45, -.2, .16], [s*8.45, -.2, -.72], .07), C.MG));
    n.push(paint(bar([s*8.4, -.2, -.75], [s*7.75, -.2, -3.3], .06), C.OR), paint(bar([s*7.7, -.2, -3.35], [s*2.1, -.2, -4.95], .06), C.OR));
    n.push(paint(bar([s*2.9, .3, 1.95], [s*2.32, .3, 4.22], .065), C.RD), paint(bar([s*2.32, .3, 4.22], [s*1.47, .3, 6.02], .065), C.RD));
    n.push(paint(bar([s*7.55, 2.35, -1.4], [s*8.22, -.3, -1.3], .06), C.MG));
    n.push(paint(bar([s*1.1, 1.62, -.4], [s*2.0, 1.15, -3.4], .045), C.CY), paint(bar([s*2.4, .42, -.55], [s*6.6, .42, -1.3], .04), C.CY));
    h.push(paint(hoop(.42, .09, s*6.9, -.35, .34, 20), C.H2));
    n.push(paint(ball(.2, s*6.9, -.35, .34), C.OR), paint(hoop(.5, .045, s*6.9, -.35, .2, 20), C.MG), paint(hoop(.29, .025, s*6.9, -.35, .42, 18), C.OR));
    n.push(paint(ball(.3, s*1.45, -.12, 6.05), C.RD));
    for (let i = 0; i < 6; i++) n.push(paint(box(.16, .09, .1, s*(.95 - i*.06), 2.2 - i*.05, -2.4 + i*.36), C.CY));
    for (let i = 0; i < 4; i++) n.push(paint(ball(.3, s*(.55 + i*.55), .05 - (i % 2)*.5, -6.15 + i*.45), C.OR));
  }
  for (let i = 0; i < 70; i++) {                 // détails de coque (placement pseudo-aléatoire stable)
    const k = v => (Math.sin(i * v) * 43758.5453) % 1;
    const x = k(12.9) * 6, z = k(78.2) * 4 - 1.6;
    h.push(paint(box(.18 + Math.abs(k(3.7)) * .5, .1 + Math.abs(k(5.1)) * .25, .2 + Math.abs(k(9.3)) * .7, x, Math.abs(x) < 2 ? 1.55 : .12, z), i % 3 ? C.H3 : C.H2));
  }
  const group = new THREE.Group();
  meshPair(group, h, n, [.13, .01, .07], 1.1, .1, bossNeon);
  const turrets = [-1, 1].map(() => {
    const g = new THREE.Group(), th = [], tn = [];
    th.push(paint(new THREE.CylinderGeometry(1.15, 1.35, .7, 12).translate(0, -.5, 0), C.H2));
    th.push(paint(new THREE.SphereGeometry(.95, 14, 8, 0, TAU, 0, Math.PI / 2).translate(0, -.15, 0), C.HR));
    for (const x of [-.45, 0, .45]) {
      th.push(paint(tube([[.001, 0], [.14, 0], [.13, 1.5], [.19, 1.6], [.19, 1.9], [.001, 1.9]], x, .12, .3, 8), C.H3));
      tn.push(paint(ball(.11, x, .12, 2.22), C.RD));
    }
    tn.push(paint(hoop(1.2, .07, 0, 0, 0, 36).rotateX(Math.PI / 2).translate(0, -.14, 0), C.OR), paint(ball(.2, 0, .7, .45), C.MG));
    const mat = meshPair(g, th, tn, [.22, .065, .004], 1, 0, bossNeon);
    group.add(g);
    return { group: g, mat };
  });
  const coreMat = energyMaterial('#c0105a', '#ff8a20');
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 3), coreMat);
  core.position.z = 3.2;
  const rings = [0, 1].map(i => {
    const m = new THREE.Mesh(paint(new THREE.TorusGeometry(1.42 + i * .22, .05, 6, 48), i ? C.CY : C.MG), neonMaterial());
    core.add(m);
    return m;
  });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.15, 40, 26), shieldMaterial('#2fc8ff'));
  shield.position.z = 3.2;
  group.add(core, shield);
  return { group, turrets, core, coreMat, rings, shield };
}

/* ---------- Boss 2 : « ORACLE », anneau et œil ---------- */
function oracleModel() {
  const h = [], n = [];
  h.push(paint(hoop(2.35, .5, 0, 0, 0, 40), C.H1), paint(hoop(2.35, .2, 0, 0, -1.1, 40), C.H2));
  n.push(paint(hoop(2.88, .05, 0, 0, .05, 48), C.MG), paint(hoop(1.95, .06, 0, 0, .42, 48), C.CY));
  const up = new V3(0, 1, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + Math.PI / 8, dir = new V3(Math.cos(a), Math.sin(a), -.55).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    h.push(paint(new THREE.ConeGeometry(.45, 4.4, 5).translate(0, 4.4, 0).applyQuaternion(q), i % 2 ? C.H2 : C.HR));
    n.push(paint(new THREE.CylinderGeometry(.035, .035, 3.2, 5).translate(0, 4.2, .4).applyQuaternion(q), i % 2 ? C.CY : C.OR));
    n.push(paint(ball(.16, dir.x * 6.7, dir.y * 6.7, dir.z * 6.7), C.MG));
    h.push(paint(box(.5, .9, .9, Math.cos(a) * 2.7, Math.sin(a) * 2.7, -.3, a - Math.PI / 2), C.H3));
  }
  const group = new THREE.Group();
  meshPair(group, h, n, [.016, .16, .3], 1, .08, bossNeon);

  const rh = [paint(new THREE.TorusGeometry(5, .34, 8, 72), C.H2)], rn = [];
  for (const r of [4.55, 5.45]) rn.push(paint(new THREE.TorusGeometry(r, .04, 6, 96), r < 5 ? C.CY : C.MG));
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * TAU;
    rh.push(paint(box(.42, .7, .55, Math.cos(a) * 5, Math.sin(a) * 5, 0, a - Math.PI / 2), i % 4 ? C.H1 : C.HR));
    if (i % 2) rn.push(paint(ball(.09, Math.cos(a) * 5, Math.sin(a) * 5, .34, 6, 5), C.OR));
  }
  const ring = new THREE.Group(), spin = new THREE.Group();   // « ring » forme l'ellipse, « spin » tourne dedans
  ring.add(spin);
  meshPair(spin, rh, rn, [.016, .16, .3], 1, 0, bossNeon);
  const outer = new THREE.Mesh(paint(new THREE.TorusGeometry(7.6, .09, 6, 120), C.CY), bossNeon);
  group.add(ring, outer);

  const turrets = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group(), th = [], tn = [];
    th.push(paint(new THREE.OctahedronGeometry(1.05, 0), C.H1), paint(hoop(.95, .17, 0, 0, .1, 8), C.H2));
    th.push(paint(tube([[.001, 0], [.3, 0], [.22, 1.25], [.32, 1.35], [.001, 1.35]], 0, 0, .3, 8), C.H3));
    tn.push(paint(hoop(.95, .04, 0, 0, .3, 8), C.OR), paint(ball(.22, 0, 0, 1.7), C.RD), paint(hoop(.4, .04, 0, 0, 1.0, 16), C.MG));
    const mat = meshPair(g, th, tn, [.4, .02, .17], 1, 0, bossNeon);
    group.add(g);
    return { group: g, mat };
  });
  const coreMat = irisMaterial();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.75, 40, 28), coreMat);
  core.position.z = .5;
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.3, 40, 26), shieldMaterial('#ff3dc0'));
  shield.position.z = .5;
  group.add(core, shield);
  return { group, turrets, core, coreMat, ring, spin, outer, shield };
}
