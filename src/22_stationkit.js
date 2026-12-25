/* ============================================================ Kit de construction des stations : modules, hangars creux, poutres, panneaux, antennes */
const SK = {                       // tôles : clair, gris, sombre, orange de chantier, bleu canard, rouge, cellules solaires
  W: [.42, .43, .45], G: [.19, .205, .235], D: [.045, .05, .06], O: [.52, .17, .03], T: [.03, .15, .19], R: [.33, .045, .04], P: [.010, .018, .055],
  warm: [2.1, 1.35, .62], cool: [.55, 1.25, 1.75]
};
const tubeY = (prof, x = 0, y = 0, z = 0, seg = 32) => tube(prof, 0, 0, 0, seg).rotateX(-Math.PI / 2).translate(x, y, z);
const pane = (w, h) => new THREE.PlaneGeometry(w, h);
const mtx = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new V3(x, y, z), new Quat().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(s, s, s));
function putPart(h, n, part, m) { for (const g of part.h) h.push(g.applyMatrix4(m)); for (const g of part.n) n.push(g.applyMatrix4(m)); }
const lit = (r, warm = .8) => { const c = r() < warm ? SK.warm : SK.cool, k = .35 + r() * .75; return [c[0] * k, c[1] * k, c[2] * k]; };

/* rangée de hublots autour d'un cylindre d'axe Y ; dir = -1 : tournés vers l'intérieur */
function windowRing(n, R, y, count, w, hh, seed, fill = .6, dir = 1, warm = .8) {
  const r = seeded(seed);
  let on = true;
  for (let i = 0; i < count; i++) {
    if (i % 5 === 0) on = r() < fill;                                  // allumés par bureaux entiers, pas au hasard un par un
    if (!on || r() < .12) continue;
    const a = i / count * TAU;
    n.push(paint(pane(w, hh).rotateY(dir < 0 ? Math.PI : 0).translate(0, 0, R + dir * .06), lit(r, warm)).rotateY(a).translate(0, y, 0));
  }
}
function windowRow(n, x0, x1, y, z, count, w, hh, seed, fill = .6, ry = 0, warm = .8) {
  const r = seeded(seed), p = { h: [], n: [] };
  let on = true;
  for (let i = 0; i < count; i++) {
    if (i % 4 === 0) on = r() < fill;
    if (!on || r() < .12) continue;
    p.n.push(paint(pane(w, hh).translate(lerp(x0, x1, (i + .5) / count), 0, 0), lit(r, warm)));
  }
  putPart([], n, p, mtx(0, y, z, 0, ry, 0));
}
function greebleRing(h, R, y0, y1, count, seed, size = 1) {
  const r = seeded(seed), cols = [SK.G, SK.D, SK.G, SK.W, SK.D];
  for (let i = 0; i < count; i++) {
    const a = r() * TAU, w = (.5 + r() * 1.8) * size, hh = (.4 + r() * r() * 3.4) * size, d = (.3 + r() * .7) * size;
    h.push(paint(box(w, hh, d, 0, 0, R + d * .3), cols[Math.floor(r() * 5)]).rotateY(a).translate(0, lerp(y0, y1, r()), 0));
  }
  for (let i = 0; i < count / 5; i++) {                                // conduites verticales
    const a = r() * TAU, y = lerp(y0, y1, r() * .6), l = (y1 - y0) * (.15 + r() * .3);
    h.push(paint(bar([0, y, R + .3 * size], [0, Math.min(y + l, y1), R + .3 * size], .14 * size), SK.D).rotateY(a));
  }
}
function greebleFace(h, x0, x1, y0, y1, count, seed, m, size = 1) {     // sur la face +Z d'un volume, placée par m
  const r = seeded(seed), cols = [SK.G, SK.D, SK.G, SK.W, SK.D], p = { h: [], n: [] };
  for (let i = 0; i < count; i++) {
    const w = (.5 + r() * r() * 4) * size, hh = (.4 + r() * r() * 3) * size, d = (.25 + r() * .8) * size;
    p.h.push(paint(box(w, hh, d, lerp(x0, x1, r()), lerp(y0, y1, r()), d * .3), cols[Math.floor(r() * 5)]));
  }
  for (let i = 0; i < count / 6; i++) { const y = lerp(y0, y1, r()), x = lerp(x0, x1, r() * .6); p.h.push(paint(bar([x, y, .25 * size], [Math.min(x + 3 + r() * 7, x1), y, .25 * size], .13 * size), SK.D)); }
  putPart(h, [], p, m);
}
/* module pressurisé, axe Y, centré */
function habModule(len, R, seed, accent = SK.O) {
  const p = { h: [], n: [] }, H = len / 2, r = seeded(seed);
  p.h.push(paint(tubeY([[R * .3, -H], [R * .74, -H + R * .06], [R * .94, -H + R * .28], [R, -H + R * .55], [R, H - R * .55], [R * .94, H - R * .28], [R * .74, H - R * .06], [R * .3, H]], 0, 0, 0, 28), SK.W));
  const ribs = Math.max(2, Math.round(len / (R * 1.1)));
  for (let i = 0; i <= ribs; i++) { const y = lerp(-H + R * .6, H - R * .6, i / ribs); p.h.push(paint(tubeY([[R * .98, y - R * .07], [R * 1.05, y - R * .05], [R * 1.05, y + R * .05], [R * .98, y + R * .07]], 0, 0, 0, 28), i % 2 ? SK.D : SK.G)); }
  p.h.push(paint(tubeY([[R * .99, -H * .32], [R * 1.012, -H * .3], [R * 1.012, -H * .12], [R * .99, -H * .1]], 0, 0, 0, 28), accent));
  for (let i = 0; i < 2; i++) windowRing(p.n, R * 1.005, lerp(.05, .55, i) * H, Math.round(R * 11), R * .16, R * .13, seed + i, .6);
  greebleRing(p.h, R, -H * .75, H * .75, Math.round(len * 1.1), seed + 5, R * .18);
  p.h.push(paint(bar([0, H, 0], [0, H + R * .5, 0], R * .3), SK.D));
  if (r() < .5) p.n.push(paint(ball(R * .08, R * .4, H + R * .12, 0, 6, 5), C.RD));
  return p;
}
/* baie d'amarrage creuse : ouverture en z = 0, profonde vers -Z */
function hangarBay(w, hh, d, color, seed = 1, hull = SK.W) {
  const p = { h: [], n: [] }, t = Math.min(w, hh) * .13, X = w / 2, Y = hh / 2, r = seeded(seed);
  const dim = k => color.map(v => v * k);
  p.h.push(paint(box(w + t * 2, t, d, 0, Y + t / 2, -d / 2), hull), paint(box(w + t * 2, t, d, 0, -Y - t / 2, -d / 2), SK.G),
           paint(box(t, hh, d, -X - t / 2, 0, -d / 2), hull), paint(box(t, hh, d, X + t / 2, 0, -d / 2), hull), paint(box(w, hh, .5, 0, 0, -d + .2), SK.D));
  // encadrement biseauté et bandes de chantier
  for (const s of [-1, 1]) {
    p.h.push(paint(box(t * .55, hh + t * 1.4, t * .5, s * (X + t * .4), 0, .15), SK.G), paint(box(w + t * 1.6, t * .55, t * .5, 0, s * (Y + t * .4), .15), SK.G));
    for (let i = 0; i < 7; i++) p.h.push(paint(box(t * .5, hh * .062, .12, s * (X + t * .4), lerp(-Y * .86, Y * .86, i / 6), t * .25 + .18, s * .6), SK.O));
    p.n.push(paint(box(.16, hh * .86, .1, s * (X + .1), 0, t * .25 + .2), color));
    for (let i = 0; i < 4; i++) {                                      // intérieur : néons de paroi, nervures
      const z = -d * (.14 + i * .23);
      p.n.push(paint(box(.08, hh * .7, .22, s * (X - .06), 0, z), dim(.5)));
      p.h.push(paint(box(.4, hh, .5, s * (X - .2), 0, z - d * .1), SK.G));
    }
    for (let i = 0; i < 9; i++) p.n.push(paint(box(.3, .05, .5, s * X * .42, -Y + .05, -d * i / 9 - .6), i % 2 ? SK.warm : dim(.8)));   // balisage du pont
  }
  p.n.push(paint(box(w * .92, .16, .1, 0, Y - .05, t * .25 + .2), color));
  for (let i = 0; i < 3; i++) p.n.push(paint(box(w * .5, .08, .35, 0, Y - .1, -d * (.2 + i * .28)), [1.5, 1.6, 1.75]));
  p.h.push(paint(box(w * .34, hh * .5, .5, 0, -Y + hh * .25, -d + .5), SK.G));                                  // porte du fond
  p.n.push(paint(box(w * .02, hh * .44, .1, 0, -Y + hh * .23, -d + .8), dim(.7)), paint(box(w * .36, .12, .1, 0, -Y + hh * .53, -d + .8), dim(.7)));
  for (let i = 0; i < 9; i++) { const s = .8 + r() * .9; p.h.push(paint(box(s * 1.4, s, s, (r() < .5 ? -1 : 1) * X * (.62 + r() * .2), -Y + s / 2, -d * (.35 + r() * .55)), [SK.O, SK.T, SK.G, SK.R][Math.floor(r() * 4)])); }   // fret
  p.h.push(paint(box(w * .7, t * .4, t * 2.6, 0, -Y - t * .4, t), SK.G));                                           // avancée du pont
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.n.push(paint(ball(.17, s * w * .32, -Y - t * .15, t * (.6 + i * .7), 6, 5), color));
  return p;
}
function trussPart(len, w, bays) {                                      // poutre triangulée, axe X, partant de 0
  const p = { h: [], n: [] }, r = w * .075, q = w / 2;
  const cor = [[-q, -q], [q, -q], [q, q], [-q, q]];
  for (const [y, z] of cor) p.h.push(paint(bar([0, y, z], [len, y, z], r), SK.G));
  for (let i = 0; i <= bays; i++) {
    const x = len * i / bays;
    for (let k = 0; k < 4; k++) {
      const a = cor[k], b = cor[(k + 1) % 4];
      p.h.push(paint(bar([x, ...a], [x, ...b], r * .7), SK.D));
      if (i < bays) p.h.push(paint(bar([x, ...(i % 2 ? a : b)], [x + len / bays, ...(i % 2 ? b : a)], r * .6), SK.D));
    }
  }
  p.h.push(paint(bar([0, 0, 0], [len, 0, 0], w * .13), SK.W));
  return p;
}
function solarPart(w, d) {                                              // aile solaire : cellules, cadre et mât ; dans le plan XZ
  const p = { h: [], n: [] }, nx = Math.max(2, Math.round(w / 3)), nz = Math.max(2, Math.round(d / 3));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) p.h.push(paint(new THREE.BoxGeometry(w / nx * .93, .1, d / nz * .93).translate((i + .5) * w / nx - w / 2, 0, (k + .5) * d / nz - d / 2), SK.P));
  for (const s of [-1, 1]) p.h.push(paint(bar([-w / 2, 0, s * d / 2], [w / 2, 0, s * d / 2], .13), SK.W), paint(bar([s * w / 2, 0, -d / 2], [s * w / 2, 0, d / 2], .13), SK.W));
  p.h.push(paint(bar([-w / 2, -.1, 0], [w / 2, -.1, 0], .22), SK.G));
  return p;
}
function radiatorPart(w, hh, glow = [.5, .1, .02]) {                    // plan XY, ailettes chaudes
  const p = { h: [], n: [] }, k = Math.round(w / 1.1);
  for (let i = 0; i < k; i++) p.h.push(paint(new THREE.BoxGeometry(w / k * .82, hh, .1).translate((i + .5) * w / k - w / 2, hh / 2, 0), i % 3 ? SK.W : SK.G));
  p.h.push(paint(box(w, .6, .6, 0, 0, 0), SK.D), paint(box(w, .3, .35, 0, hh, 0), SK.D));
  p.n.push(paint(new THREE.BoxGeometry(w * .96, .12, .14).translate(0, .42, 0), glow));
  return p;
}
function dishPart(R) {                                                  // parabole tournée vers +Y
  const p = { h: [], n: [] }, f = [];
  for (let i = 0; i <= 8; i++) { const r = R * i / 8; f.push([Math.max(r, .01), r * r / (R * 2.4)]); }
  const top = R / 2.4;
  p.h.push(paint(tubeY([...f, [R * 1.02, top + .15], ...f.map(([r, y]) => [r, y + .18]).reverse()], 0, 0, 0, 36), SK.W));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = Math.cos(a), s = Math.sin(a); for (let k = 1; k < 5; k++) { const r0 = R * k / 5, r1 = R * (k + 1) / 5; p.h.push(paint(bar([c * r0, r0 * r0 / (R * 2.4) - .16, s * r0], [c * r1, r1 * r1 / (R * 2.4) - .16, s * r1], R * .013), SK.D)); } }
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; p.h.push(paint(bar([Math.cos(a) * R * .7, .5 * top, Math.sin(a) * R * .7], [0, R * .85, 0], R * .014), SK.D)); }
  p.h.push(paint(tubeY([[R * .05, R * .8], [R * .1, R * .84], [R * .1, R * .95], [R * .03, R]], 0, 0, 0, 14), SK.G), paint(tubeY([[R * .3, -R * .3], [R * .3, -R * .1], [R * .12, .05]], 0, 0, 0, 18), SK.G));
  p.n.push(paint(ball(R * .035, 0, R * 1.03, 0, 8, 6), C.CY));
  return p;
}
function tankPart(R, len, color = SK.W) {
  const p = { h: [], n: [] }, H = len / 2, prof = [];
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; prof.push([Math.max(.02, Math.sin(a) * R), -H - Math.cos(a) * R * .7]); }
  for (let i = 6; i >= 0; i--) { const a = i / 6 * Math.PI / 2; prof.push([Math.max(.02, Math.sin(a) * R), H + Math.cos(a) * R * .7]); }
  p.h.push(paint(tubeY(prof, 0, 0, 0, 24), color));
  for (const y of [-H * .7, H * .7]) p.h.push(paint(tubeY([[R, y - .25], [R * 1.05, y - .2], [R * 1.05, y + .2], [R, y + .25]], 0, 0, 0, 24), SK.D));
  p.h.push(paint(bar([R * 1.06, -H, 0], [R * 1.06, H, 0], R * .07), SK.D));
  return p;
}
function mastPart(hh, seed = 1) {
  const p = { h: [], n: [] }, r = seeded(seed);
  p.h.push(paint(bar([0, 0, 0], [0, hh * .55, 0], hh * .016), SK.G), paint(bar([0, hh * .5, 0], [0, hh, 0], hh * .007), SK.W));
  for (let i = 0; i < 5; i++) { const y = hh * (.2 + i * .14), a = r() * TAU, l = hh * (.05 + r() * .1); p.h.push(paint(bar([0, y, 0], [Math.cos(a) * l, y + l * .25, Math.sin(a) * l], hh * .006), SK.D)); }
  p.n.push(paint(ball(hh * .012 + .12, 0, hh, 0, 8, 6), C.RD));
  return p;
}
/* ---------- Roche : bruit fractal et cratères ---------- */
const rockN3 = (() => {
  const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z);
    const L = (a, b, t) => a + (b - a) * t;
    return L(L(L(h(X, Y, Z), h(X + 1, Y, Z), u), L(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v), L(L(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), L(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w);
  };
})();
function rockGeometry(detail, seed, { craters = 9, shape = .5, flat = 1 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new V3(), r = seeded(seed * 97 + 13);
  const pits = Array.from({ length: craters }, () => ({ d: new V3(r() - .5, r() - .5, r() - .5).normalize(), s: .16 + Math.pow(r(), 2) * .5 }));
  const axis = [1 + (r() - .5) * shape, 1 + (r() - .5) * shape, 1 + (r() - .5) * shape];
  const k = seed * 7.31;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let e = 1 + (rockN3(v.x * 1.3 + k, v.y * 1.3, v.z * 1.3) - .5) * .85;
    e += (rockN3(v.x * 3.1, v.y * 3.1 + k, v.z * 3.1) - .5) * .30 + (.5 - Math.abs(rockN3(v.x * 5.6, v.y * 5.6, v.z * 5.6 + k) - .5) * 2) * .09 + (rockN3(v.x * 13 + k, v.y * 13, v.z * 13) - .5) * .045;
    for (const c of pits) {
      const t = Math.acos(clamp(v.dot(c.d), -1, 1)) / c.s;
      if (t < 1.5) e += c.s * (t < 1 ? .34 * (t * t - 1) + .07 : .07 * Math.pow(1 - (t - 1) * 2, 2));       // cuvette et bourrelet
    }
    p.setXYZ(i, v.x * e * axis[0], v.y * e * axis[1] * flat, v.z * e * axis[2]);
  }
  // IcosahedronGeometry n'a pas d'index : normales communes par position
  const acc = new Map(), key = i => `${Math.round(p.getX(i) * 4096)},${Math.round(p.getY(i) * 4096)},${Math.round(p.getZ(i) * 4096)}`;
  g.deleteAttribute('uv'); g.computeVertexNormals();
  const N = g.attributes.normal, keys = [];
  for (let i = 0; i < p.count; i++) { const q = keys[i] = key(i), a = acc.get(q) || acc.set(q, [0, 0, 0]).get(q); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); }
  for (let i = 0; i < p.count; i++) { const a = acc.get(keys[i]), l = Math.hypot(...a) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}
/* minéral : grain fin calculé dans le shader ; « vein » = filons lumineux, aCry = cristaux */
function rockMaterial({ color = 0x6a625c, dust = 0x9a8d80, vein = null, freq = 1, crystal = false, big = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .95, metalness: .04, envMapIntensity: .35 });
  if (vein) m.defines = { ...m.defines, ND_VEIN: '' };
  if (big) m.defines = { ...m.defines, ND_BIG: '' };
  if (crystal) m.defines = { ...m.defines, ND_CRY: '' };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uVein: { value: new THREE.Color(...(vein || [0, 0, 0])) }, uDust: { value: new THREE.Color(dust) }, uFreq: { value: freq }, tNoise: noiseTex, uHaze: beltHaze, uSunW: sunDirW });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vObj; varying float vCry; varying vec3 vSeed;
      #ifdef ND_CRY
        attribute float aCry;
      #endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
        vObj = position; vCry = 0.; vSeed = vec3(0.);
        #ifdef ND_CRY
          vCry = aCry;
        #endif
        #ifdef USE_INSTANCING
          vObj *= pow(length(instanceMatrix[0].xyz), .75)*.35 + .3; vSeed = fract(instanceMatrix[3].xyz*.0137)*17.;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec3 uVein, uDust; uniform float uFreq; uniform vec4 uHaze; uniform vec3 uSunW; uniform highp sampler3D tNoise; varying vec3 vObj, vSeed; varying float vCry;
        float rkN(vec3 p){ return texture(tNoise, p/64.).r; }
        float rkH(vec3 p){ return rkN(p*2.1)*.5 + (1.-abs(rkN(p*4.7)*2.-1.))*.26 + rkN(p*11.)*.15 + rkN(p*27.)*.07; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 rkP = vObj*uFreq + vSeed; float rkE = .035, rk0 = rkH(rkP);
        vec3 rkG = vec3(rkH(rkP + vec3(rkE,0.,0.)), rkH(rkP + vec3(0.,rkE,0.)), rkH(rkP + vec3(0.,0.,rkE))) - rk0; rkG /= rkE;
        float rkCav = smoothstep(.36, .62, rk0), rkT = rkN(rkP*1.1 + 7.);
        diffuseColor.rgb = mix(diffuseColor.rgb*.42, mix(diffuseColor.rgb, uDust, smoothstep(.45,.75,rkT)*.8), rkCav);
        #ifdef ND_BIG                                                                          // strates, coulées de poussière, éboulis fins
          float rkS = rkN(vec3(rkP.x*.16, rkP.y*1.5 + rkN(rkP*.22)*5., rkP.z*.16)), rkM = rkN(rkP*.19 + 3.);
          diffuseColor.rgb = mix(diffuseColor.rgb, uDust*.42, .55)*(.50 + .85*rkS)*mix(vec3(.72,.70,.74), vec3(1.16,1.0,.86), smoothstep(.35,.65,rkM)); diffuseColor.rgb *= .62 + .75*rkN(rkP*31.);
        #endif
        diffuseColor.rgb *= .8 + .4*rkN(rkP*19.);
        diffuseColor.rgb = mix(diffuseColor.rgb, uVein*.12, vCry);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .12, vCry);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 gv = (viewMatrix*vec4(rkG,0.)).xyz; gv -= normal*dot(gv, normal); normal = normalize(normal - gv*.26*(1.-vCry)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef ND_VEIN
          float rkV = 1. - abs(rkN(rkP*1.7 + 31.)*2. - 1.), rkW = rkN(rkP*.8 + 50.);
          totalEmissiveRadiance += uVein*(pow(rkV, 26.)*1.5 + pow(rkV, 7.)*.10)*smoothstep(.46,.62,rkW)*(1.-vCry);
        #endif
        #ifdef ND_CRY
          float rkF = 1. - abs(dot(normal, normalize(vViewPosition)));
          totalEmissiveRadiance += uVein*vCry*(.10 + .75*rkF*rkF + .25*rkN(rkP*5.));
        #endif`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= .35 + .65*rkCav; reflectedLight.indirectSpecular *= rkCav;')
      .replace('#include <opaque_fragment>', `{ float hd = length(vViewPosition), hp = max(dot(-normalize(vViewPosition), normalize((viewMatrix*vec4(uSunW,0.)).xyz)), 0.);
        outgoingLight = mix(outgoingLight, uHaze.rgb*(.26 + 1.0*pow(hp, 9.)), (1. - exp(-hd*.00024))*uHaze.a); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'nd-rock-4';
  return m;
}
