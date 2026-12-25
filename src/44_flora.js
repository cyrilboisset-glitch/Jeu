/* ============================================================ Végétation : feuillages découpés dans une image peinte au chargement,
   arbres lointains en images de synthèse (une par inclinaison), herbe qui accompagne la caméra */
const flatTex = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
const noWood = flatTex(0, 0, 0, 255), siteMask = { value: flatTex(255, 0, 255, 255) }, woodMask = { value: noWood };       // abords de la base (herbe, terre battue, ombre) ; couvert forestier
const SITE_HALF = 210;

/* ---------- Planche de feuillages : quatre motifs (rameau de conifère, bouquet de feuilles, palme, fougère) ---------- */
const leafAtlas = (() => {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S * 2;
  const g = c.getContext('2d'), r = seeded(77), R = (a, b) => a + r() * (b - a);
  const tone = (v, warm = 0) => { const k = Math.max(0, Math.min(1.25, v)); return `rgb(${Math.min(255, 120 * k * (1 + warm * .5)) | 0},${Math.min(255, 168 * k) | 0},${Math.min(255, 82 * k * (1 - warm * .4)) | 0})`; };
  const cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 2) * S + 2, (i >> 1) * S + 2, S - 4, S - 4); g.clip(); g.translate((i % 2) * S, (i >> 1) * S); f(); g.restore(); };
  const line = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const leaf = (x, y, a, l, w, v, warm) => {                   // une feuille : limbe pointu, moitié claire, nervure
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = tone(v, warm); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .4, -w, l, 0); g.quadraticCurveTo(l * .4, w, 0, 0); g.fill();
    g.fillStyle = tone(v * 1.22, warm); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .4, -w, l, 0); g.closePath(); g.fill();
    g.strokeStyle = tone(v * .7, warm); g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .9, 0); g.stroke(); g.restore();
  };
  g.lineCap = 'round';
  cell(0, () => {                                              // rameau : axe horizontal, ramilles en V, aiguilles serrées
    const twig = (x0, y0, a, L, n) => {
      const ca = Math.cos(a), sa = Math.sin(a); line(x0, y0, x0 + ca * L, y0 + sa * L, 3, '#4a3a26');
      for (let i = 0; i < n; i++) { const t = (i + r()) / n, x = x0 + ca * L * t, y = y0 + sa * L * t; for (const s of [-1, 1]) { const b = a + s * R(.5, .95), l = R(20, 34) * (1.05 - t * .45); line(x, y, x + Math.cos(b) * l, y + Math.sin(b) * l, R(1.8, 3), tone(R(.45, .8) + t * .32)); } }
    };
    line(4, 256, 500, 262, 8, '#4a3a26');
    for (let k = 0; k < 2; k++) for (let i = 0; i < 17; i++) { const t = (i + .5 * k) / 17, L = 215 * Math.pow(1 - t, .75) * (t < .12 ? .55 + t * 3.6 : 1) + 24; for (const s of [-1, 1]) twig(6 + t * 470, 256 + t * 6, s * R(.72, .98) * (1 - t * .35), L * R(.82, 1.05), Math.round(L / 6.5)); }
    twig(380, 260, .02, 126, 26);
  });
  cell(1, () => {                                              // bouquet : rameaux rayonnants couverts de feuilles, du fond vers l'avant
    for (let k = 0; k < 3; k++) for (let i = 0; i < 15; i++) {
      const a = i / 15 * TAU + R(-.2, .2), L = R(120, 232) * (1 - k * .16), bend = R(-.5, .5), n = 9; let x = 256, y = 256, b = a;
      if (k === 0) line(256, 256, 256 + Math.cos(a) * L * .8, 256 + Math.sin(a) * L * .8, 4, '#4b3a26');
      for (let q = 0; q < n; q++) { x += Math.cos(b) * L / n; y += Math.sin(b) * L / n; b += bend / n; if (q > 1) for (const s of [-1, 1]) leaf(x, y, b + s * R(.4, 1.1), R(38, 60), R(13, 20), .40 + k * .17 + R(-.08, .18), R(-.1, .3)); }
      leaf(x, y, b, 48, 16, .6 + k * .17, .1);
    }
  });
  cell(2, () => {                                              // palme : folioles longues le long d'une nervure
    for (let i = 0; i < 62; i++) { const t = i / 61, x = 8 + t * 480, y = 256 + Math.sin(t * 3) * 6, L = 205 * Math.pow(Math.sin(Math.min(1, t * 1.15 + .10) * Math.PI * .93), .55) + 12; for (const s of [-1, 1]) leaf(x, y, s * (1.05 - t * .62) + R(-.07, .07), L * R(.86, 1.05), 8.5, .52 + R(-.12, .24) + (s > 0 ? .1 : 0), .12); }
    line(4, 256, 492, 256, 7, '#8a8a4a');
  });
  cell(3, () => {                                              // fougère et herbes hautes, dressées
    for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .27 + R(-.06, .06), L = R(330, 470) * (1 - Math.abs(i - 4) * .07); let x = 256 + (i - 4) * 5, y = 508, b = a; const n = 26;
      for (let q = 0; q < n; q++) { const nx = x + Math.cos(b) * L / n, ny = y + Math.sin(b) * L / n; line(x, y, nx, ny, 4 * (1 - q / n) + 1, tone(.5)); x = nx; y = ny; b += (i - 4) * .010; if (q > 2) for (const s of [-1, 1]) leaf(x, y, b + s * 1.12, 62 * Math.sin(Math.PI * Math.pow(q / n, .62)) + 7, 7, .5 + q / n * .3 + R(-.1, .15), .05); } }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
})();
const leafUV = (i, u, v) => [(i % 2) * .5 + (.006 + u * .988) * .5, 1 - (i >> 1) * .5 - .5 + (.006 + v * .988) * .5];

/* ---------- Assemblage : cartes de feuillage et troncs, normales gonflées vers l'extérieur ---------- */
function floraKit() {
  const pos = [], nrm = [], col = [], uv = [], idx = [];
  const kit = {
    /* bande de feuillage : pts = axe, wid = demi-largeur, side = travers ; v = ombre interne */
    strip(cellId, pts, wid, side, nor, shade, flip = false) {
      const b = pos.length / 3, n = pts.length;
      pts.forEach((p, i) => { const t = i / (n - 1), w = wid(t), s = side(t), N = nor(p, t); for (const k of [-1, 1]) { pos.push(p.x + s.x * w * k, p.y + s.y * w * k, p.z + s.z * w * k); nrm.push(N.x, N.y, N.z); const c = shade(t, k, p); col.push(c, c, c); uv.push(...leafUV(cellId, flip ? k * .5 + .5 : t, flip ? t : k * .5 + .5)); } });
      for (let i = 0; i < n - 1; i++) idx.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2);
    },
    trunk(pts, rad, c, seg = 7) {
      const b = pos.length / 3; pts.forEach((p, i) => { const r = rad[i]; for (let k = 0; k <= seg; k++) { const a = k / seg * TAU; pos.push(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r); nrm.push(Math.cos(a), .1, Math.sin(a)); const v = c * (.7 + (k % 2) * .5); col.push(-v, v, v); uv.push(.9, .5); } });
      for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < seg; k++) { const q = b + i * (seg + 1) + k; idx.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2); }
    },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
  };
  return kit;
}
const unitN = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; };
function pineTree(seed) {                                      // conifère : verticilles de rameaux retombants, flèche au sommet
  const k = floraKit(), r = seeded(seed), T = 13, H = 15.5;
  k.trunk([new V3(0, -1, 0), new V3(0, 3, 0), new V3(0, H * .7, 0), new V3(0, H, 0)], [.42, .30, .14, .02], .55, 6);
  for (let i = 0; i < T; i++) {
    const f = i / (T - 1), y = 1.9 + f * (H - 3.2), R = 3.7 * Math.pow(1 - f, .82) + .55, n = Math.round(lerp(8, 4, f));
    for (let q = 0; q < n; q++) {
      const a = (q + i * .41 + (r() - .5) * .55) / n * TAU, L = R * (.78 + r() * .42), dr = lerp(.42, .10, f) * (.8 + r() * .5), ca = Math.cos(a), sa = Math.sin(a), tw = (r() - .5) * .7;
      const p = t => new V3(ca * L * t, y + L * (.16 * t - dr * t * t) + (r() - .5) * .02, sa * L * t);
      k.strip(0, [p(0), p(.36), p(.70), p(1)], () => L * .40 + .14, () => ({ x: -sa * Math.cos(tw), y: Math.sin(tw), z: ca * Math.cos(tw) }), (v, t) => unitN(ca * (.35 + t * .5), .62, sa * (.35 + t * .5)), t => (.30 + .80 * Math.pow(t, .8)) * lerp(.72, 1.08, f));
    }
  }
  for (let q = 0; q < 3; q++) { const a = q / 3 * Math.PI, c = Math.cos(a), s = Math.sin(a); k.strip(0, [new V3(0, H - 2.6, 0), new V3(0, H + 1.1, 0)], () => .62, () => ({ x: c, y: 0, z: s }), () => ({ x: 0, y: 1, z: 0 }), t => .7 + t * .4); }
  return k.done();
}
function oakTree(seed) {                                       // feuillu : charpente, puis bouquets sur les masses du houppier
  const k = floraKit(), r = seeded(seed), blobs = [];
  k.trunk([new V3(0, -1, 0), new V3(.05, 1.2, 0), new V3(.12, 3.6, .1), new V3(.1, 6.4, .1)], [.62, .42, .34, .14], .6, 7);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? 1.5 + r() * 1.2 : 0, b = new V3(Math.cos(a) * d, i ? 5 + r() * 2.8 : 8.4, Math.sin(a) * d); blobs.push([b, 1.7 + r() * .7]); k.trunk([new V3(.1, 2.6 + i * .3, .05), b], [.17, .03], .5, 4); }
  for (const [b, R] of blobs) for (let i = 0; i < 9; i++) {
    const v = unitN(r() - .5, r() - .32, r() - .5), c = new V3(b.x + v.x * R * .72, b.y + v.y * R * .62, b.z + v.z * R * .72), s = 1.25 + r() * .55, a = r() * TAU;
    const u = unitN(-v.z + .01, (r() - .5) * .6, v.x), w = unitN(v.y * u.z - v.z * u.y, v.z * u.x - v.x * u.z, v.x * u.y - v.y * u.x), ux = { x: u.x * Math.cos(a) + w.x * Math.sin(a), y: u.y * Math.cos(a) + w.y * Math.sin(a), z: u.z * Math.cos(a) + w.z * Math.sin(a) }, wx = { x: w.x * Math.cos(a) - u.x * Math.sin(a), y: w.y * Math.cos(a) - u.y * Math.sin(a), z: w.z * Math.cos(a) - u.z * Math.sin(a) };
    const p = t => new V3(c.x + ux.x * s * (t * 2 - 1) - v.x * (t - .5) ** 2 * 1.4, c.y + ux.y * s * (t * 2 - 1) - v.y * (t - .5) ** 2 * 1.4, c.z + ux.z * s * (t * 2 - 1) - v.z * (t - .5) ** 2 * 1.4);
    k.strip(1, [p(0), p(.5), p(1)], () => s, () => wx, q => unitN(q.x * .9, (q.y - 5.4) * .9 + 1.2, q.z * .9), (t, side, q) => .42 + .66 * smooth(q.y, 4, 10) + .10 * v.y);
  }
  return k.done();
}
function palmTree(seed) {                                      // palmier : stipe arqué, couronne de palmes
  const k = floraKit(), r = seeded(seed), lean = 1.9, H = 10, tr = [], rad = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; tr.push(new V3(lean * t * t, -1 + (H + 1) * t, .3 * Math.sin(t * 3))); rad.push(lerp(.36, .17, t) * (i % 2 ? 1 : .9)); }
  k.trunk(tr, rad, .8, 6);
  const top = tr[8];
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4 + r() * .3, up = i < 6 ? .95 : i < 12 ? .55 : .10, L = 4.3 + r() * .9, ca = Math.cos(a), sa = Math.sin(a), tw = (r() - .5) * .8;
    const p = t => new V3(top.x + ca * L * t * (1 - t * .12), top.y + L * (up * t - (.62 + up * .35) * t * t), top.z + sa * L * t * (1 - t * .12));
    k.strip(2, [p(0), p(.28), p(.55), p(.8), p(1)], () => 1.0, t => ({ x: -sa * Math.cos(tw), y: Math.sin(tw), z: ca * Math.cos(tw) }), (v, t) => unitN(ca * .4, .8, sa * .4), t => (.45 + .65 * t) * (i < 12 ? 1 : .72));
  }
  return k.done();
}
function fernClump(seed, cards = 3, s = 1) {
  const k = floraKit(), r = seeded(seed);
  for (let i = 0; i < cards; i++) { const a = i / cards * Math.PI + r() * .3, c = Math.cos(a), q = Math.sin(a); k.strip(3, [new V3(0, -.05, 0), new V3(0, .95 * s, 0)], () => .55 * s, () => ({ x: c, y: 0, z: q }), () => ({ x: 0, y: 1, z: 0 }), t => .35 + t * .85, true); }
  return k.done();
}

/* ---------- Matière commune : lumière qui traverse les feuilles, ombre du relief, ciel ---------- */
const LEAF_LIGHT = (() => {                                     // dans la boucle du soleil : relief, nuages, puis lumière au travers du limbe
  const src = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= lfOcc.x*ndCloudShade(vW);');
  const a = src.indexOf('NUM_DIR_LIGHTS > 0'), b = src.indexOf('RE_Direct(', a);
  return src.slice(0, b) + 'reflectedLight.directDiffuse += directLight.color*lfTr*RECIPROCAL_PI*(pow(max(dot(-geometryViewDir, directLight.direction), 0.), 3.)*1.5 + .30*max(-dot(geometryNormal, directLight.direction) + .35, 0.));\n\t\t' + src.slice(b);
})();
function leafPatch(m, key, vert, frag) {
  m.defines = { ...m.defines, ND_FOGSUN: '' };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, groundUniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uT; ${vert.head || ''}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (vert.normal || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert.body)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + (vert.after || 'vW = (modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uSunDir, uSunCol, uTop, uHor; uniform float uT, uShade; uniform highp sampler3D tNoise; uniform sampler2D uOcc; varying vec3 vW; ${FOGSUN} ${CLOUDSHADE}
      vec2 lfOcc = vec2(1.); vec3 lfTr = vec3(0.); ${vert.fhead || ''}`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <map_fragment>', frag).replace('#include <color_fragment>', '').replace('#include <alphatest_fragment>', '')
      .replace('#include <lights_fragment_begin>', 'lfOcc = texture2D(uOcc, vW.xz/5200. + .5).rg;\n' + LEAF_LIGHT)
      .replace('#include <lights_fragment_maps>', 'irradiance += 2.5*mix(uHor*.7, uTop*1.1 + uHor*.45, .5 + .5*inverseTransformDirection(normal, viewMatrix).y);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse += diffuseColor.rgb*mix(uHor*.55, uTop*.9 + uHor*.35, .5 + .5*inverseTransformDirection(normal, viewMatrix).y)*.75; reflectedLight.indirectDiffuse *= .35 + .65*lfOcc.y;');
  };
  m.customProgramCacheKey = () => key;
  return m;
}
const SWAY = /* glsl */`{ vec3 ro = vec3(instanceMatrix[3].xyz); float ph = ro.x*.13 + ro.z*.17, hh = max(position.y, 0.); transformed.xz += (vec2(sin(uT*1.1 + ph), cos(uT*.9 + ph*1.3))*.0009*hh*hh + vec2(sin(uT*3.1 + position.x*2.1 + ph), sin(uT*2.7 + position.z*2.3 + ph))*.018*min(hh*.3,1.)*length(position.xz))*1.4; }`;
const LEAF_FRAG = /* glsl */`
  { vec4 tx = texture2D(map, vMapUv); float bark = step(vColor.r, 0.); vec3 vc = abs(vColor.rgb);
    float a = mix(tx.a, 1., bark); if (a < .42) discard;
    vec3 lc = tx.rgb*diffuseColor.rgb*vc*1.35; lfTr = lc*(1. - bark)*(.35 + .65*vc.g);
    diffuseColor.rgb = mix(lc, vec3(.100,.072,.050)*clamp(vc.g*4.,.3,1.5), bark); }`;
let leafMatV = null;
const leafMat = () => leafMatV ||= leafPatch(new THREE.MeshLambertMaterial({ map: leafAtlas, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true }), 'nd-leaf-2', { body: SWAY }, LEAF_FRAG);

/* ---------- Images d'arbres : chaque essence est photographiée sous quatre inclinaisons (teinte et normale) ---------- */
const impTex = { value: null }, impNrm = { value: null };
let impRT = null, impKey = '';
const impShot = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: { map: { value: leafAtlas }, uMode: { value: 0 } },
  vertexShader: 'varying vec2 vU; varying vec3 vN, vC; void main(){ vU = uv; vC = color; vN = normalize(mat3(viewMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D map; uniform float uMode; varying vec2 vU; varying vec3 vN, vC; void main(){ vec4 t = textureLod(map, vU, 1.); float bark = step(vC.r, 0.); vec3 vc = abs(vC); if (mix(t.a, 1., bark) < .42) discard; vec3 c = mix(t.rgb*vc, vec3(.17,.17,.12)*vc.g, bark); gl_FragColor = uMode < .5 ? vec4(sqrt(clamp(c*.8, 0., 1.)), 1.) : vec4(normalize(vN)*.5 + .5, 1.); }' });
const IMP_EL = [.0, .42, .84, 1.35];
function bakeImpostors(geos, key) {                            // geos : essences (géométries proches), au plus deux
  for (const g of geos) { g.computeBoundingSphere(); g.userData.impR = g.boundingSphere.radius * 1.02; g.userData.impC = g.boundingSphere.center.y; }      // à chaque passage : les géométries sont refaites, les images non
  if (impKey === key + Q.gtex) return;
  impKey = key + Q.gtex; impRT?.forEach(r => r.dispose());
  const S = Q.gtex >= 1024 ? 256 : Q.gtex >= 512 ? 192 : 128, sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
  impRT = [0, 1].map(() => new THREE.WebGLRenderTarget(S * 4, S * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 }));
  const before = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear;
  renderer.setClearColor(0x000000, 0);
  impRT.forEach((rt, mode) => {
    rt.scissorTest = false; rt.viewport.set(0, 0, S * 4, S * 2); renderer.setRenderTarget(rt); renderer.clear(); renderer.autoClear = false;
    const m = new THREE.Mesh(geos[0], impShot); m.frustumCulled = false; sc.add(m); impShot.uniforms.uMode.value = mode;
    geos.forEach((g, i) => { m.geometry = g; g.computeBoundingSphere(); const R = g.userData.impR = g.boundingSphere.radius * 1.02, C = g.boundingSphere.center; g.userData.impC = C.y;
      IMP_EL.forEach((e, k) => { cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = .1; cam.far = 90; cam.position.set(C.x, C.y + Math.sin(e) * 40, C.z + Math.cos(e) * 40); cam.lookAt(C); cam.updateProjectionMatrix(); rt.viewport.set(k * S, i * S, S, S); renderer.setRenderTarget(rt); renderer.render(sc, cam); }); });
    sc.remove(m); rt.viewport.set(0, 0, S * 4, S * 2);
  });
  renderer.autoClear = auto; renderer.setClearColor(0x000000, alpha); renderer.setRenderTarget(before);
  impTex.value = impRT[0].texture; impNrm.value = impRT[1].texture;
}
/* toutes les images d'arbres d'un paysage en un seul appel : le processeur n'y touche plus */
const impNear = { value: 70 };
function impostorMesh(list, geos) {                            // list : [x, y, z, échelle xz, échelle y, essence, r, v, b]
  const g = new THREE.InstancedBufferGeometry(), n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  list.sort((a, b) => a[0] * a[0] + a[2] * a[2] - b[0] * b[0] - b[2] * b[2]);      // du plus proche de la base au plus lointain : les arbres masqués sont écartés tôt
  list.forEach((t, i) => { A.set([t[0], t[1], t[2], t[3]], i * 4); B.set([t[4] / t[3] + t[5] * 10, t[6], t[7], t[8]], i * 4); });
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
  const m = leafPatch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'nd-impostor-1', {
    head: 'attribute vec4 aP, aQ; uniform vec4 uImp; uniform float uNear; varying vec3 vTint, vUp3, vRt3; varying vec4 vIuv; varying float vKf;',
    body: /* glsl */`
      float sp = floor(aQ.x/10.), sy = aQ.x - sp*10., ir = sp < .5 ? uImp.x : uImp.z, ic = sp < .5 ? uImp.y : uImp.w;
      vec3 bc = aP.xyz + vec3(0., ic*aP.w*sy, 0.), tv = cameraPosition - bc; float dd = length(tv); tv /= dd;
      vec3 rt = normalize(vec3(tv.z, 0., -tv.x) + vec3(1e-5,0.,0.)), up = cross(tv, rt); float vis = step(uNear, dd);
      vec3 bp = bc + (rt*position.x + up*position.y*mix(sy, 1., clamp(tv.y,0.,1.)))*ir*aP.w*vis; bp.xz += (.0012*ir*(position.y + 1.)*vec2(sin(uT*1.1 + aP.x*.13), cos(uT*.9 + aP.z*.17)))*aP.w;
      transformed = bp; vTint = aQ.yzw; vUp3 = up; vRt3 = rt;
      float el = asin(clamp(tv.y, 0., 1.))/.42; el = el < 2. ? el : 2. + (el - 2.)*.82; el = min(el, 2.999); float k0 = floor(el); vKf = smoothstep(.25,.75, el - k0);
      float mu = mod(floor(aP.x), 2.) < 1. ? uv.x : 1. - uv.x; mu = mix(.01, .99, mu); float mv = (mix(.01,.99,uv.y) + sp)*.5;
      vIuv = vec4((k0 + mu)*.25, mv, (k0 + 1. + mu)*.25, mv); if (mod(floor(aP.x), 2.) >= 1.) vRt3 = -vRt3;`,
    after: 'vW = transformed;',
    fhead: 'uniform sampler2D uImpT, uImpN; varying vec3 vTint, vUp3, vRt3; varying vec4 vIuv; varying float vKf;'
  }, /* glsl */`{ vec4 q = mix(texture2D(uImpT, vIuv.xy), texture2D(uImpT, vIuv.zw), vKf); float ld = clamp(log2(max(length(fwidth(vIuv.xy))*700., 1.)), 0., 5.); if (q.a < .46 - ld*.055) discard; q.rgb /= q.a; vec3 lc = q.rgb*q.rgb*1.55*vTint; diffuseColor.rgb = lc; lfTr = lc*.45; }`);
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    prev(sh); sh.uniforms.uImpT = impTex; sh.uniforms.uImpN = impNrm; sh.uniforms.uNear = impNear; sh.uniforms.uImp = { value: new THREE.Vector4(geos[0].userData.impR, geos[0].userData.impC, (geos[1] || geos[0]).userData.impR, (geos[1] || geos[0]).userData.impC) };
    sh.fragmentShader = sh.fragmentShader.replace('float faceDirection = 1.; vec3 normal = normalize(vNormal);', 'float faceDirection = 1.; vec3 iN = mix(texture2D(uImpN, vIuv.xy), texture2D(uImpN, vIuv.zw), vKf).xyz*2. - 1.; vec3 normal = normalize((viewMatrix*vec4(vRt3*iN.x + vUp3*iN.y + cross(vRt3, vUp3)*iN.z*(dot(cross(vRt3, vUp3), cameraPosition - vW) > 0. ? 1. : -1.), 0.)).xyz);');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = false;
  return mesh;
}

/* ---------- Peuplement : un seul semis par paysage, proche en volume, lointain en image ---------- */
function meshAt(x, z) {                                        // altitude exacte de la maille affichée
  const N = meshGridN.value, inv = v => { const s = Math.sign(v), t = Math.min(Math.abs(v) / (HT_SIZE / 2), 1); let u = t; for (let i = 0; i < 5; i++) u -= (.42 * u + .58 * u * u * u - t) / (.42 + 1.74 * u * u); return (s * u * .5 + .5) * N; };
  const a = Math.min(Math.max(inv(x), 0), N - .001), b = Math.min(Math.max(inv(z), 0), N - .001), i = Math.floor(a), j = Math.floor(b), H = meshGrid.value.image.data, h = (p, q) => H[p + q * (N + 1)];
  const X0 = meshWarp(i / N * 2 - 1), X1 = meshWarp((i + 1) / N * 2 - 1), Z0 = meshWarp(j / N * 2 - 1), Z1 = meshWarp((j + 1) / N * 2 - 1), fx = (x - X0) / (X1 - X0), fy = (z - Z0) / (Z1 - Z0);
  return fx + fy < 1 ? h(i, j) + (h(i + 1, j) - h(i, j)) * fx + (h(i, j + 1) - h(i, j)) * fy : h(i + 1, j + 1) + (h(i, j + 1) - h(i + 1, j + 1)) * (1 - fx) + (h(i + 1, j) - h(i + 1, j + 1)) * (1 - fy);
}
function meshSlope(x, z) { const e = 4; return Math.hypot(meshAt(x + e, z) - meshAt(x - e, z), meshAt(x, z + e) - meshAt(x, z - e)) / (2 * e); }
/* species : [{ geo, density(x, z, y) → 0..1, size(r) → [xz, y], tint(r) }] */
function* plantForest(group, species, count, o = {}) {
  const r = seeded(surfSeed * 17 + 5), all = [], per = species.map(() => []), W = 512, wood = new Float32Array(W * W), reach = o.reach || 2350, inner = o.inner || 96;
  for (let tries = 0; tries < count * 7 && all.length < count; tries++) {
    if (tries % 1500 === 1499) yield;
    const a = r() * TAU, d = inner + Math.pow(r(), .74) * (reach - inner), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (surfBuildings.some(w => x > w.x0 - 9 && x < w.x1 + 9 && z > w.z0 - 9 && z < w.z1 + 9)) continue;
    const y = meshAt(x, z), pick = r();
    let sum = 0, k = -1; for (let i = 0; i < species.length; i++) { sum += species[i].density(x, z, y); if (pick < sum) { k = i; break; } }
    if (k < 0 || meshSlope(x, z) > .85) continue;
    const s = species[k], [sx, sy] = s.size(r), t = s.tint(r), yy = y - .3 * sx;
    all.push([x, yy, z, sx, sy, k, ...t]); per[k].push([x, yy, z, sx, sy, r() * TAU, ...t]);
    const u = (x / HT_SIZE + .5) * W - .5, v = (z / HT_SIZE + .5) * W - .5, iu = Math.floor(u), iv = Math.floor(v);
    for (let q = -1; q <= 2; q++) for (let p = -1; p <= 2; p++) { const du = iu + p - u, dv = iv + q - v, w = Math.exp(-(du * du + dv * dv) * .9) * sx * .5, id = iu + p + (iv + q) * W; if (id >= 0 && id < wood.length) wood[id] += w; }
  }
  const px = new Uint8Array(W * W); for (let i = 0; i < px.length; i++) px[i] = Math.min(255, wood[i] * 255);
  woodMask.value = new THREE.DataTexture(px, W, W, THREE.RedFormat); woodMask.value.minFilter = woodMask.value.magFilter = THREE.LinearFilter; woodMask.value.needsUpdate = true;
  yield; bakeImpostors(species.map(s => s.geo), species.map(s => s.key).join('+'));
  yield; group.add(impostorMesh(all, species.map(s => s.geo))); yield;
  impNear.value = Q.shadow > 1024 ? 105 : Q.shadow ? 62 : 34;
  for (const [k, s] of species.entries()) {
    const L = per[k], m = new THREE.InstancedMesh(s.geo, leafMat(), Math.max(1, L.length)), c = new THREE.Color();
    for (const [i, t] of L.entries()) { if (i % 4000 === 3999) yield; dummy.position.set(t[0], t[1], t[2]); dummy.rotation.set(0, t[5], 0); dummy.scale.set(t[3], t[4], t[3]); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, c.setRGB(t[6], t[7], t[8])); }
    m.count = L.length; m.frustumCulled = false; m.receiveShadow = m.castShadow = !!Q.shadow;
    if (L.length) { group.add(floraSet(m, null)); flora[flora.length - 1].reach = impNear; }
    yield;
  }
}

/* ---------- Herbe : touffes repliées autour de la caméra ; le processeur pose chacune une seule fois et n'envoie que celles que l'on voit ---------- */
const GRASS_ON = { terra: [[.105, .180, .030], [.255, .270, .070], 4.6, 118, .62], ocean: [[.085, .200, .040], [.175, .260, .060], 7.6, 210, .58], bio: [[.030, .200, .180], [.150, .045, .230], -14, 90, .75] };
function noiseAt(x, y, z) {                                    // même lecture que « texture(tNoise, p/64.) » côté sol : l'herbe suit les plaques de terre
  const T = noiseTex.value.image, N = T.width, d = T.data, k = T.data.length / (N * N * N); x = x * N / 64 - .5; y = y * N / 64 - .5; z = z * N / 64 - .5;
  const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z), a = x - i, b = y - j, c = z - l, m = N - 1, at = (p, q, r) => d[((i + p & m) + ((j + q & m) + (l + r & m) * N) * N) * k];
  return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), a), lerp(at(0, 1, 0), at(1, 1, 0), a), b), lerp(lerp(at(0, 0, 1), at(1, 0, 1), a), lerp(at(0, 1, 1), at(1, 1, 1), a), b), c) / 255;
}
function grassSpot(P, o, x, z, r1, on) {                       // hauteur du sol, taille de la touffe (0 : rien ne pousse), teinte
  const y = meshAt(x, z), gL = noiseAt(x * .011, y * .02, z * .011) * .6 + noiseAt(x * .047, y * .047, z * .047) * .4, S = siteMask.value?.image, W = woodMask.value?.image; let free = 1, wood = 0;
  if (S) { const u = Math.floor((x / (SITE_HALF * 2) + .5) * S.width), v = Math.floor((z / (SITE_HALF * 2) + .5) * S.width); if (u >= 0 && v >= 0 && u < S.width && v < S.width) free = S.data[(u + v * S.width) * 4] / 255; }
  if (W) { const u = Math.floor((x / HT_SIZE + .5) * W.width), v = Math.floor((z / HT_SIZE + .5) * W.width); if (u >= 0 && v >= 0 && u < W.width && v < W.width) wood = W.data[u + v * W.width] / 255; }
  let g = smooth(y, on[2], on[2] + 2.5) * (1 - smooth(y, on[3] - 25, on[3])) * free * (1 - .65 * wood);
  if (g > .02) g *= (smooth(noiseAt(x * .33 + 9, y * .33 + 9, z * .33 + 9), .30, .62) * .75 + .35) * lerp(1, .72, smooth(gL, .50, .58));
  if (r1 * .85 > g + .12) g = 0;
  P[o] = x; P[o + 1] = z; P[o + 2] = y; P[o + 3] = g < .06 ? 0 : on[4] * g * (.65 + r1 * .75); return gL * 1.6 - .3;
}
function buildGrass(group) {
  const on = GRASS_ON[surfType]; if (!on || !Q.grass) return null;
  const root = new THREE.Group(); root.userData = { rings: [], pos: new V3(1e9, 0, 0), dir: new V3() };
  for (const [share, R, per, wide] of [[.55, 21, 9, 1], [.45, 74, 9, 2.1]]) {
    const pos = [], nrm = [], col = [], idx = [], r = seeded(R);
    for (let i = 0; i < per; i++) {                          // un brin : trois étages, pointe effilée, courbure au vent
      const a = r() * TAU, d = Math.sqrt(r()) * .34 * wide, x = Math.cos(a) * d, z = Math.sin(a) * d, b = r() * TAU, w = (.016 + r() * .012) * wide, h = .55 + r() * .6, bend = .12 + r() * .38, k = pos.length / 3, lx = Math.cos(b), lz = Math.sin(b);
      [[0, 1], [.38, .86], [.74, .52], [1, 0]].forEach(([t, ww], q) => { for (const s of q === 3 ? [0] : [-1, 1]) { pos.push(x + lx * bend * t * t * h - lz * w * ww * s, h * t * (1 - bend * .25 * t), z + lz * bend * t * t * h + lx * w * ww * s); nrm.push(lx * .25, 1, lz * .25); col.push(t, r(), s); } });
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4, k + 4, k + 5, k + 6);
    }
    const g = new THREE.InstancedBufferGeometry(), n = Math.round(Q.grass * share), base = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) base.set([r() * 2 * R, r() * 2 * R, r(), r()], i * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const aO = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), aI = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aO', aO); g.setAttribute('aI', aI); g.instanceCount = 0;
    const m = leafPatch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'nd-grass-2' + R, {
      head: 'attribute vec4 aO; attribute vec2 aI; attribute vec3 color; varying vec3 vG;',
      body: /* glsl */`
        float gd = length(aO.xz - cameraPosition.xz), gh = aO.w*(1. - smoothstep(${(R * .7).toFixed(1)}, ${R.toFixed(1)}, gd))${R > 40 ? '*smoothstep(8., 20., gd)' : ''}, ga = aI.y*6.2832, gc = cos(ga), gz = sin(ga); vG = vec3(color.x, mix(aI.x, color.y, .35), aI.y);
        vec3 gq = position; gq.xz = vec2(gc*gq.x - gz*gq.z, gz*gq.x + gc*gq.z); gq *= vec3(.55 + gh*.6, gh, .55 + gh*.6)*step(.03, gh);
        float gu = .15 + .28*sin(dot(aO.xz, vec2(.16,.07)) + uT*1.25 + 1.4*sin(aO.z*.11 - uT*.35)); gq.xz += vec2(.8,.45)*gu*color.x*color.x*gh*1.1 + vec2(sin(uT*4. + aI.y*30. + aO.x), cos(uT*3.4 + aI.x*30.))*.03*color.x*gh;
        transformed = aO.xyz + gq;`,
      after: 'vW = transformed;', fhead: 'varying vec3 vG; uniform vec3 uGa, uGb;'
    }, 'diffuseColor.rgb = mix(uGa, uGb, clamp(vG.y, 0., 1.))*(.22 + 1.05*vG.x*vG.x + .25*vG.x)*(.75 + .5*vG.z); lfTr = diffuseColor.rgb*vG.x*1.3;');
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = sh => { prev(sh); Object.assign(sh.uniforms, { uGa: { value: new THREE.Color(...on[0]) }, uGb: { value: new THREE.Color(...on[1]) } }); };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; root.add(mesh);
    root.userData.rings.push({ R, n, base, P: new Float32Array(n * 4).fill(1e9), tint: new Float32Array(n), aO, aI, g });
  }
  group.add(root); root.userData.on = on;
  return root;
}
const grassDir = new V3();
function updateGrass() {
  const u = surfGrass.userData, { x: cx, z: cz } = camera.position; camera.getWorldDirection(grassDir);
  if (grassDir.dot(u.dir) > .9985 && (cx - u.pos.x) ** 2 + (cz - u.pos.z) ** 2 < .16) return;
  u.dir.copy(grassDir); u.pos.copy(camera.position);
  const flat = Math.hypot(grassDir.x, grassDir.z), fx = grassDir.x / (flat || 1), fz = grassDir.z / (flat || 1), t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const half = Math.atan(t * camera.aspect / Math.max(.25, flat)) + .16, all = flat < .6 || half > 2.6, c = Math.cos(half);
  for (const q of u.rings) {
    const { R, base, P, tint } = q, D = 2 * R, O = q.aO.array, I = q.aI.array; let k = 0;
    for (let i = 0; i < q.n; i++) {
      const o = i * 4; let x = base[o] - cx, z = base[o + 1] - cz; x += cx - R - Math.floor(x / D) * D; z += cz - R - Math.floor(z / D) * D;
      const dx = x - cx, dz = z - cz, d = dx * dx + dz * dz; if (d > R * R || (R > 40 && d < 64)) continue;
      if (!all && d > 9 && dx * fx + dz * fz < Math.sqrt(d) * c) continue;
      if (Math.abs(x - P[o]) > .02 || Math.abs(z - P[o + 1]) > .02) tint[i] = grassSpot(P, o, x, z, base[o + 2], u.on);
      if (P[o + 3] <= 0) continue;
      O[k * 4] = x; O[k * 4 + 1] = P[o + 2]; O[k * 4 + 2] = z; O[k * 4 + 3] = P[o + 3]; I[k * 2] = tint[i]; I[k * 2 + 1] = base[o + 3]; k++;
    }
    q.g.instanceCount = k; for (const [a, w] of [[q.aO, 4], [q.aI, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, k) * w); a.needsUpdate = true; }
  }
}
/* abords : R = herbe permise, G = terre battue ou dalle, B = ombre au pied des murs */
function* bakeSite(rects, paths = []) {
  const N = 384, d = new Uint8Array(N * N * 4), px = SITE_HALF * 2 / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!i && j % 24 === 23) yield;
    const x = (i + .5) * px - SITE_HALF, z = (j + .5) * px - SITE_HALF, R = Math.hypot(x, z);
    let near = Math.max(R - 36, 0), walk = Math.max(0, 1 - Math.abs(R - 40) / 6);
    for (const w of rects) near = Math.min(near, Math.hypot(Math.max(w.x0 - x, x - w.x1, 0), Math.max(w.z0 - z, z - w.z1, 0)));
    for (const [ax, az, bx, bz, wd] of paths) { const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1), q = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t); walk = Math.max(walk, 1 - smooth(q, wd * .5, wd * 1.3)); }
    const wob = vnoise(x * .22, z * .22, 5) * .5 + vnoise(x * .7, z * .7, 8) * .25, wear = clamp(Math.max(walk, 1 - smooth(near, 1, 7)) * 1.25 - wob * .55, 0, 1);
    d.set([255 * clamp((1 - wear) * smooth(near, .2, 2.4), 0, 1), 255 * wear, 255 * (.42 + .58 * smooth(near, 0, 5)), 255], (i + j * N) * 4);
  }
  siteMask.value?.dispose(); siteMask.value = new THREE.DataTexture(d, N, N); siteMask.value.minFilter = siteMask.value.magFilter = THREE.LinearFilter; siteMask.value.needsUpdate = true;
}
