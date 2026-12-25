/* ============================================================ Matériaux des ennemis et boss */
const C = {                       // couleurs de sommets : coques sombres, néons HDR
  H1: [.13, .145, .18], H2: [.36, .37, .40], H3: [.045, .048, .058], HR: [.30, .07, .06],
  CY: [.08, 1.7, 2.3], MG: [2.3, .1, 1.25], OR: [2.6, .8, .08], RD: [2.6, .14, .08], WH: [1.9, 1.8, 2.0], GN: [.15, 1.8, .8]
};
function hullMaterial(rim = [0, 0, 0], dens = 1, lights = 0) {   // l'excédent de couleur d'instance (> 1) devient un flash d'impact
  return hullShader(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .42, roughness: .44, envMapIntensity: 1.1 }), { dens, lights, rim, flash: true });
}
const neonMaterial = () => new THREE.MeshBasicMaterial({ vertexColors: true });
const bossNeon = neonMaterial();                      // néons des cuirassés : vus de très près, ils ne doivent pas tout brûler
bossNeon.color.setScalar(.3);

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
const eyeVert = /* glsl */`
  varying vec3 vP, vN, vV, vO;
  void main(){ vP = position; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = -mv.xyz; vO = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz - position; gl_Position = projectionMatrix*mv; }`;
function energyMaterial(a, b) {                          // plasma sous pression : filaments, croûte sombre, couronne
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uHit: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } },
    vertexShader: eyeVert,
    fragmentShader: /* glsl */`
      uniform float uT, uHit; uniform vec3 uA, uB; varying vec3 vP, vN, vV, vO; ${NOISE}
      void main(){
        vec3 rd = -normalize(vO), p = vP, col = vec3(0.); float tr = 1.;
        for (int i=0;i<5;i++) {                                   // quelques couches en profondeur
          vec3 q = p*2.1 + vec3(0.,uT*.35,0.); q += (noise(q*1.3 + uT*.5) - .5)*.9;
          float r = ridge(q, 4), k = smoothstep(.52,.86,r);
          col += tr*(uA*.30*r + uB*k*1.9 + vec3(1.,.85,.6)*k*k*k*1.6); tr *= .62 - k*.3; p += rd*.13;
        }
        float f = pow(1. - max(dot(normalize(vN), normalize(vV)), 0.), 2.5);
        gl_FragColor = vec4(col*.8 + uB*f*1.1 + vec3(uHit*1.1), 1.);
      }`
  });
}
function irisMaterial() {                                // un œil : cornée brillante, iris en creux, vaisseaux
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uHit: { value: 0 }, uCharge: { value: 0 } },
    vertexShader: eyeVert,
    fragmentShader: /* glsl */`
      uniform float uT, uHit, uCharge; varying vec3 vP, vN, vV, vO; ${NOISE}
      void main(){
        float R = length(vP); vec3 d = vP/R, v = normalize(vO), rf = refract(-v, d, .72);
        float a = acos(clamp(d.z,-1.,1.)), limb = smoothstep(.80,.92,a);
        vec3 q = d + rf*max((d.z - .60)/max(-rf.z, .25), 0.);          // point vu au fond, derrière la cornée
        float r = length(q.xy)/.72, ang = atan(q.y, q.x + 1e-5); vec2 u = vec2(cos(ang), sin(ang));
        float open = .30 + .05*sin(uT*.9) - uCharge*.14, pup = smoothstep(open, open + .045, r);
        float fib = noise(vec3(u*15., r*2.6 - uT*.12)), fib2 = noise(vec3(u*38., r*5.)), crypt = noise(vec3(u*6., r*7.));
        float m = fib*.6 + fib2*.4;
        vec3 ic = mix(vec3(1.5,.62,.12), vec3(.85,.05,.42), smoothstep(.34,.62,r)); ic = mix(ic, vec3(.05,.42,.62), smoothstep(.60,.96,r));
        ic *= (.10 + 1.7*m*m)*(1. - .55*smoothstep(.55,.75,crypt)); ic += vec3(2.4,1.1,.25)*exp(-pow((r-open-.05)*22.,2.))*(.4 + m);
        ic *= smoothstep(1.06,.88,r); ic = ic*pup + vec3(2.6,.35,.7)*uCharge*(1.-pup) + vec3(.10,.004,.03)*(1.-pup)*smoothstep(0.,open,r);
        vec3 s = d*3.; float vn = smoothstep(.72,.94, 1. - abs(noise(s*2.6 + noise(s*5.)*.8)*2.-1.))*smoothstep(1.6,.95,a);
        vec3 sc = mix(vec3(.040,.034,.042), vec3(.30,.02,.05), vn*.8) + vec3(.9,.06,.25)*vn*(.10 + .3*uCharge)*(.6 + .4*sin(uT*3. - a*9.));
        vec3 col = mix(ic, sc, limb); col *= 1. - .75*exp(-pow((a-.86)*16.,2.));
        vec3 n = normalize(vN), w = normalize(vV); float fr = .03 + .97*pow(1. - max(dot(n,w),0.), 5.);
        vec3 rl = reflect(-w, n); float sky = smoothstep(-.2,.9,rl.y);
        col += fr*mix(vec3(.05,.03,.08), vec3(.35,.42,.55), sky) + vec3(1.,.95,.9)*(pow(max(dot(rl, normalize(vec3(-.45,.62,.64))),0.), 420.)*7. + pow(max(dot(rl, normalize(vec3(.5,-.3,.8))),0.), 160.)*.35);
        gl_FragColor = vec4(col + vec3(uHit), 1.);
      }`
  });
}

/* ---------- Coque et néons, avec leur ombre propre ---------- */
/* sommets identiques fusionnés (table de hachage sur les bits) : la carte graphique ne calcule chaque point qu'une fois */
function weldGeometry(g) {
  if (g.index) return g;
  const names = Object.keys(g.attributes), n = g.attributes.position.count, V = names.map(k => { const a = g.attributes[k].array; return new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4); }), W = V.map(v => v.length / n);
  let size = 1; while (size < n * 1.6) size *= 2; const table = new Int32Array(size).fill(-1), idx = new Uint32Array(n), keep = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let k = 0; k < V.length; k++) for (let c = 0, o = i * W[k]; c < W[k]; c++) h = Math.imul(h ^ V[k][o + c], 16777619) ^ h >>> 13;
    h = (h ^ h >>> 15) & size - 1;
    for (;;) { const j = table[h]; if (j < 0) { table[h] = m; keep[m] = i; idx[i] = m++; break; } let same = true; for (let k = 0; same && k < V.length; k++) for (let c = 0, a = i * W[k], b = keep[j] * W[k]; c < W[k]; c++) if (V[k][a + c] !== V[k][b + c]) { same = false; break; } if (same) { idx[i] = j; break; } h = h + 1 & size - 1; }
  }
  const out = new THREE.BufferGeometry(); names.forEach(k => { const a = g.attributes[k], w = a.itemSize, b = new a.array.constructor(m * w); for (let i = 0; i < m; i++) for (let c = 0; c < w; c++) b[i * w + c] = a.array[keep[i] * w + c]; out.setAttribute(k, new THREE.BufferAttribute(b, w, a.normalized)); });
  out.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : idx, 1)); return out;
}
/* un grand maillage découpé en blocs au sol : ce qui est hors champ, ou hors de la carte d'ombre, n'est plus calculé */
function splitMesh(mesh, cell) {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, P = g.attributes.position.array, n = P.length / 9, bins = new Map();
  for (let t = 0; t < n; t++) { const o = t * 9, k = Math.floor((P[o] + P[o + 3] + P[o + 6]) / 3 / cell) * 4096 + Math.floor((P[o + 2] + P[o + 5] + P[o + 8]) / 3 / cell); (bins.get(k) || bins.set(k, []).get(k)).push(t); }
  const parts = [...bins.values()].map(L => { const q = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { const w = a.itemSize * 3, b = new a.array.constructor(L.length * w); L.forEach((t, i) => { for (let c = 0; c < w; c++) b[i * w + c] = a.array[t * w + c]; }); q.setAttribute(k, new THREE.BufferAttribute(b, a.itemSize, a.normalized)); } const m = new THREE.Mesh(weldGeometry(q), mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.renderOrder = mesh.renderOrder; m.userData = { ...mesh.userData }; return m; });
  const hook = mesh.onBeforeRender, none = THREE.Object3D.prototype.onBeforeRender; if (hook !== none) for (const m of parts) m.onBeforeRender = () => { hook.call(mesh); for (const q of parts) q.onBeforeRender = none; };
  mesh.parent?.add(...parts); mesh.removeFromParent(); mesh.geometry.dispose(); return parts;
}
function meshPair(group, hull, neon, rim, dens, lights, glow) {
  const hm = hullMaterial(rim, dens, lights), hg = mergeGeometries(hull), mh = new THREE.Mesh(hg, hm), mn = new THREE.Mesh(mergeGeometries(neon), glow || neonMaterial());
  shadeWith(hg, mh);
  group.add(mh, mn);
  return hm;
}
