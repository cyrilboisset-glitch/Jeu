/* ============================================================ Colonies : tours vitrées aux pièces habitées, dômes géodésiques, serres, hangars, raffineries */
/* ---------- Vitrages : derrière chaque baie, une vraie pièce en perspective, calculée dans le shader ---------- */
function glassMaterial({ cool = .3, lit = .62, tint = 0x0a1016, glow = 1, room = [3.2, 3.3, 4.6] } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: .07, metalness: 0, envMapIntensity: 1.35 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tNoise: noiseTex, uRm: { value: new V3(...room) }, uLit: { value: new V3(lit, cool, glow) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPw, vTw, vNw; varying vec2 vFu;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ mat4 mm = modelMatrix;\n#ifdef USE_INSTANCING\nmm = modelMatrix*instanceMatrix;\n#endif\nvPw = (mm*vec4(transformed,1.)).xyz; vNw = mat3(mm)*normal; vTw = mat3(mm)*cross(vec3(0.,1.,0.), normal); vFu = uv; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPw, vTw, vNw; varying vec2 vFu; uniform vec3 uRm, uLit; ${NOISE} vec3 rmGlow; float rmFrame;`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      { vec3 V = normalize(vPw - cameraPosition), T = normalize(vTw), N = normalize(vNw), B = cross(N, T), d = vec3(dot(V,T), dot(V,B), max(-dot(V,N), .02));
        vec2 ce = vFu/uRm.xy, id = floor(ce), f = fract(ce); float px = max(length(fwidth(vFu)), 1e-4);
        vec3 h = vec3(hash(vec3(id, 3.)), hash(vec3(id, 11.)), hash(vec3(id, 23.))), p = vec3(f*uRm.xy, 0.);
        vec3 t3 = (step(vec3(0.), d)*uRm - p)/d; float t = min(min(t3.x, t3.y), t3.z); vec3 q = p + d*t, col;
        float on = step(1. - uLit.x, h.x); vec3 lamp = mix(vec3(1.,.70,.38), vec3(.62,.86,1.), step(1. - uLit.y, h.y))*(.55 + .75*h.z);
        vec3 wall = mix(vec3(.62,.58,.52), mix(vec3(.30,.36,.42), vec3(.58,.40,.30), h.y), step(.5, h.z));
        float fall = .35 + .65*q.y/uRm.y;
        if (t == t3.z) { col = wall*fall; vec2 w = q.xy/uRm.xy; float pic = step(.20 + h.x*.25, w.x)*step(w.x, .48 + h.x*.3)*step(.42, w.y)*step(w.y, .74); col = mix(col, vec3(h.y, h.z*.7, h.x)*.45, pic*step(.35, h.y)); float sh = step(.62, w.x)*step(w.y, .72)*step(h.y, .5); col = mix(col, wall*.35*(.5 + .8*step(.35, fract(w.y*7.))*hash(vec3(floor(q.xy*vec2(9.,3.2)), id.x))), sh); }
        else if (t == t3.y) col = d.y > 0. ? wall*.85 + 3.4*step(.36, abs(fract(q.z*.42) - .5)*2.)*step(abs(q.x - uRm.x*.5), uRm.x*.28)*step(.55, fract(q.z*.42 + .27)) : wall*vec3(.34,.30,.27)*(.5 + .5*fall);
        else col = wall*fall*(.70 + .20*step(.5, fract(q.z*.8)));
        float zf = 1.7 + h.x*1.2; vec3 q2 = p + d*(zf/d.z); if (zf/d.z < t) {            // mobilier, et parfois quelqu'un
          float dx = q2.x/uRm.x, desk = step(q2.y, .78)*step(.12 + h.y*.2, dx)*step(dx, .55 + h.y*.3), scr = step(.78, q2.y)*step(q2.y, 1.22)*step(.22 + h.y*.2, dx)*step(dx, .36 + h.y*.2);
          float cx = uRm.x*(.70 + .2*h.z), body = step(length(vec2((q2.x - cx)*1., max(q2.y - 1.18, 0.) + min(q2.y, 0.))), .23)*step(.80, h.y), head = step(length(vec2(q2.x - cx, q2.y - 1.62)), .13)*step(.80, h.y);
          col = mix(col, vec3(.07,.06,.055), desk); col = mix(col, vec3(.25,1.1,1.5)*step(.4,h.z) + .02, scr*step(.4, h.z)); col = mix(col, vec3(.05,.05,.07), max(body, head)); }
        float bl = step(.62, h.z)*step(1. - .75*fract(h.x*7.), f.y); col = mix(col, vec3(.42,.38,.33)*(.55 + .45*step(.35, fract(vFu.y*9.))), bl*.9);
        col *= lamp*mix(.035, 1., on);
        vec3 avg = wall*.62*lamp*mix(.10, .72, on); float far = smoothstep(.10, .60, px); col = mix(col, avg, far);
        vec2 e = min(f, 1. - f)*uRm.xy; float hx = abs(f.x - .5)*uRm.x; float fr = max(1. - smoothstep(.055, .055 + px*1.2, min(e.x, e.y)), 1. - smoothstep(.028, .028 + px*1.2, hx)); fr = mix(fr, .12, far);
        rmFrame = fr; rmGlow = col*(1. - fr)*uLit.z; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.105,.115), fr); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .55, rmFrame);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += rmGlow;');
  };
  m.customProgramCacheKey = () => 'nd-glass-1';
  return m;
}
/* verre transparent des dômes et des serres : presque invisible de face, miroir du ciel en biais */
function clearGlass(color = 0xbfe0ea, opacity = .10) {
  const m = new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: .04, metalness: 0, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = clamp(diffuseColor.a + dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(.45)), 0., .95);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'nd-clear-1';
  return m;
}

/* ---------- Contours extrudés : dalles, bandeaux, façades ; les uv sont en mètres ---------- */
const rpath = (w, d, r = 1.6, n = 4) => { const o = [], a = w / 2 - r, b = d / 2 - r; for (const [x, z, s] of [[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]]) for (let i = 0; i <= n; i++) { const t = (s + i / n) * Math.PI / 2; o.push([x + Math.cos(t) * r, z + Math.sin(t) * r]); } return o; };
const cpath = (R, n = 28, sq = 1) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t), k = sq === 1 ? 1 : Math.pow(Math.pow(Math.abs(c), sq) + Math.pow(Math.abs(s), sq), -1 / sq); return [c * R * k, s * R * k]; });
const pathNormals = p => p.map((_, i) => { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length], n = (u, v) => { const x = v[1] - u[1], z = u[0] - v[0], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, q = n(a, b), r = n(b, c), x = q[0] + r[0], z = q[1] + r[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
const inset = (p, o) => { const n = pathNormals(p); return p.map(([x, z], i) => [x - n[i][0] * o, z - n[i][1] * o]); };
function ringWall(p, y0, y1, p1 = p, u0 = 0) {                 // paroi fermée, d'un contour bas p à un contour haut p1
  const pos = [], nrm = [], uv = [], n0 = pathNormals(p), N = p.length; let u = u0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, a = p[i], b = p[j], c = p1[i], d = p1[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]), na = n0[i], nb = n0[j];
    const sl = (Math.hypot(...a) - Math.hypot(...c)) / Math.max(y1 - y0, .01), dot = na[0] * nb[0] + na[1] * nb[1], fx = (b[1] - a[1]) / (L || 1), fz = (a[0] - b[0]) / (L || 1), A = dot > .72 ? na : [fx, fz], B = dot > .72 ? nb : [fx, fz];
    const ln = Math.hypot(1, sl);
    for (const [q, y, v, nn, uu] of [[a, y0, 0, A, u], [c, y1, 1, A, u], [b, y0, 0, B, u + L], [b, y0, 0, B, u + L], [c, y1, 1, A, u], [d, y1, 1, B, u + L]]) { pos.push(q[0], y, q[1]); nrm.push(nn[0] / ln, sl / ln, nn[1] / ln); uv.push(uu, y); }
    u += L;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
function capFace(p, y, up = 1) {
  const pos = [], nrm = [], uv = [], N = p.length;
  for (let i = 0; i < N; i++) { const a = p[i], b = p[(i + 1) % N]; for (const q of up > 0 ? [[0, 0], b, a] : [[0, 0], a, b]) { pos.push(q[0], y, q[1]); nrm.push(0, up, 0); uv.push(q[0], q[1]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
function slab(h, p, y0, y1, color, b = .10, under = true) {    // dalle aux arêtes abattues
  const q = inset(p, b);
  h.push(paint(ringWall(p, y0 + (under ? b : 0), y1 - b), color), paint(ringWall(p, y1 - b, y1, q), color), paint(capFace(q, y1), color));
  if (under) h.push(paint(ringWall(q, y0, y0 + b, p), color), paint(capFace(q, y0, -1), color));
}
const pipeRun = (pts, r, seg = 8) => { const c = new THREE.CurvePath(), v = pts.map(p => new V3(...p)), k = r * 2.6; let from = v[0]; for (let i = 1; i < v.length; i++) { const a = v[i], isEnd = i === v.length - 1, d0 = new V3().subVectors(a, from).normalize(); if (isEnd) { c.add(new THREE.LineCurve3(from, a)); break; } const b = v[i + 1], d1 = new V3().subVectors(b, a).normalize(), s = a.clone().addScaledVector(d0, -k), e = a.clone().addScaledVector(d1, k); c.add(new THREE.LineCurve3(from, s)); c.add(new THREE.QuadraticBezierCurve3(s, a, e)); from = e; } return new THREE.TubeGeometry(c, pts.length * 9, r, seg, false); };

/* ---------- Styles par monde ---------- */
const COLONY = {
  terra:  { W: [.60, .59, .56], G: [.26, .28, .30], D: [.06, .066, .075], A: [.03, .21, .24], neon: C.CY, cool: .25 },
  lava:   { W: [.20, .20, .215], G: [.10, .105, .12], D: [.035, .035, .04], A: [.56, .17, .02], neon: C.OR, cool: .15 },
  desert: { W: [.56, .42, .29], G: [.36, .25, .17], D: [.09, .07, .06], A: [.03, .24, .26], neon: C.CY, cool: .15 },
  ice:    { W: [.62, .65, .68], G: [.25, .28, .33], D: [.05, .06, .075], A: [.60, .19, .02], neon: C.OR, cool: .10 },
  gas:    { W: [.58, .50, .43], G: [.30, .24, .22], D: [.07, .06, .065], A: [.45, .14, .05], neon: C.MG, cool: .3 },
  ocean:  { W: [.66, .66, .62], G: [.24, .30, .32], D: [.05, .07, .08], A: [.02, .26, .28], neon: C.CY, cool: .35 },
  bio:    { W: [.34, .31, .40], G: [.17, .15, .22], D: [.05, .045, .065], A: [.02, .26, .22], neon: C.MG, cool: .75 },
  moon:   { W: [.56, .56, .55], G: [.24, .245, .255], D: [.05, .052, .058], A: [.42, .06, .04], neon: C.RD, cool: .7 }
};
const soft = (c, k) => c.map(v => v * k);

/* Chaque bâtiment renvoie { w, d } et remplit : h (dur), n (lumineux), g (baies habitées), v (verre clair), t (jardins : [x, y, z, taille]) */
const BUILD = {
  /* tour à étages vitrés, retraits et noyau technique */
  tour(o, S, r, { w = 20, d = 18, floors = 12, round = 0 }) {
    const mk = k => round ? cpath(w / 2 - k, 32, 2.8) : rpath(w - k * 2, d - k * 2, Math.max(1, 3.4 - k)), F = 3.7;
    slab(o.h, mk(-2.2), -12, .35, S.D, .12, false); slab(o.h, mk(-1.0), 4.7, 5.5, S.W, .16);
    o.g.push(ringWall(mk(.6), .35, 4.7)); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .3, q = round ? w / 2 - .1 : 0, x = round ? Math.cos(a) * q : (i % 5 - 2) * (w - 2) / 4.4, z = round ? Math.sin(a) * q : (i < 5 ? 1 : -1) * (d / 2 - .1); o.h.push(paint(tubeY([[.32, .3], [.32, 4.8]], x, 0, z, 10), S.W)); }
    let y = 5.5, k = 0; const cut1 = Math.round(floors * .45), cut2 = Math.round(floors * .8);
    for (let i = 0; i < floors; i++) {
      if (i === cut1) k = 1.7; if (i === cut2) k = 3.6;
      const deck = i === cut1 - 1 || i === cut2 - 1, last = i === floors - 1, tech = i % 6 === 4;
      if (tech) { slab(o.h, mk(k + .55), y, y + F - .5, S.D, .05, false); for (let q = 0; q < 5; q++) slab(o.h, mk(k + .35), y + .35 + q * .58, y + .60 + q * .58, S.G, .04); } else o.g.push(ringWall(mk(k + .45), y, y + F - .45, undefined, i * 17.3));
      slab(o.h, mk(k - (i % 3 === 2 ? .55 : .12)), y + F - .45, y + F, i % 3 === 2 ? S.W : S.G, .07);
      if (deck || last) { slab(o.h, mk(k + .05), y + F, y + F + 1.05, S.W, .05, false); if (deck) { const nk = i === cut1 - 1 ? 1.7 : 3.6; o.v.push(ringWall(mk(k + .1), y + F + 1.05, y + F + 1.6)); for (let q = 0; q < 6; q++) { const a = r() * TAU; o.t.push([Math.cos(a) * (w / 2 - k - .9) * .93, y + F + .9, Math.sin(a) * ((round ? w : d) / 2 - k - .9) * .93, .09 + r() * .06]); } } }
      y += F;
    }
    const ribs = round ? 8 : 0; for (let i = 0; i < ribs; i++) { const a = i / ribs * TAU + .2, R = w / 2 - .15; o.h.push(paint(box(.45, cut1 * F + 4, 1.0, 0, 5.2 + cut1 * F / 2, R).rotateY(a), S.W)); }
    if (!round) for (const s of [-1, 1]) for (const t of [-.28, .28]) { o.h.push(paint(box(.42, cut1 * F + 3, .9, t * w, 5.4 + cut1 * F / 2, s * (d / 2 - .05)), S.W)); }
    if (!round) { o.h.push(paint(box(4.6, y + 4.5, 3.2, -w / 2 + 3.4, (y + 4.5) / 2, -d / 2 + .2, 0), S.G)); for (let q = 0; q < floors; q++) o.n.push(paint(box(.12, 1.6, .06, -w / 2 + 3.4, 7 + q * F, -d / 2 - 1.43), soft(S.neon, .7))); }
    const top = mk(4.6); slab(o.h, top, y, y + 2.6, S.G, .1, false); for (let i = 0; i < 6; i++) o.h.push(paint(tubeY([[.7, 0], [.75, .1], [.75, .9], [.62, 1.0], [.1, 1.0]], (r() - .5) * w * .4, y + 2.6, (r() - .5) * d * .35, 14), S.D));
    slab(o.h, inset(top, 1.2), y + 2.6, y + 3.6, S.W, .08); putPart(o.h, o.n, mastPart(8 + floors * .5, floors), mtx(w * .10, y + 3.5, 0)); if (floors > 9) putPart(o.h, o.n, dishPart(1.5), mtx(-w * .16, y + 4.4, 1, .7, r() * 6, 0));
    o.n.push(paint(ringWall(mk(k - .15), y - .30, y - .16), soft(S.neon, .85)));
    entrance(o, S, 0, (round ? w : d) / 2 + .1);
    return { w: w + 4, d: (round ? w : d) + 4 };
  },
  /* dôme géodésique : un jardin sous cloche */
  dome(o, S, r, { R = 13 }) {
    const g = new THREE.IcosahedronGeometry(R, 3), p = g.attributes.position, keep = [], edges = new Map(), a = new V3(), b = new V3(), c = new V3(), y0 = 2.1;
    for (let i = 0; i < p.count; i += 3) { [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k)); if ((a.y + b.y + c.y) / 3 < -.02 * R) continue; for (const v of [a, b, c]) { if (v.y < .05 * R) { v.y = 0; const q = R / Math.hypot(v.x, v.z); v.x *= q; v.z *= q; } keep.push(v.x, v.y + y0, v.z); }
      for (const [u, v] of [[a, b], [b, c], [c, a]]) { const ku = `${u.x.toFixed(1)},${u.y.toFixed(1)},${u.z.toFixed(1)}`, kv = `${v.x.toFixed(1)},${v.y.toFixed(1)},${v.z.toFixed(1)}`; if (ku !== kv) edges.set(ku < kv ? ku + kv : kv + ku, [u.toArray(), v.toArray()]); } }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); dg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(keep.length / 3 * 2), 2)); dg.computeVertexNormals(); o.v.push(dg);
    for (const [u, v] of edges.values()) { const A = new V3(u[0], u[1] + y0, u[2]), B = new V3(v[0], v[1] + y0, v[2]), L = A.distanceTo(B); if (L < .2) continue; o.h.push(paint(new THREE.CylinderGeometry(.075, .075, L, 4, 1, true).applyQuaternion(new Quat().setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), S.W)); }
    slab(o.h, cpath(R + 2.2, 48), -12, .5, S.D, .15, false); slab(o.h, cpath(R + .7, 48), .5, 2.2, S.W, .18, false); o.n.push(paint(ringWall(cpath(R + .74, 48), 1.42, 1.54), soft(S.neon, .8)));
    o.h.push(paint(capFace(cpath(R - .1, 40), 2.23), [.045, .075, .022]), paint(tubeY([[2.6, 2.2], [2.6, 2.7], [2.3, 2.75], [2.3, 2.5], [.05, 2.5]], 0, 0, 0, 28), S.G)); o.n.push(paint(capFace(cpath(2.25, 24), 2.62), [.05, .35, .42]));
    for (let i = 0; i < 26; i++) { const q = r() * TAU, d = 3.4 + Math.sqrt(r()) * (R - 5.4); o.t.push([Math.cos(q) * d, 2.2, Math.sin(q) * d, i < 7 ? .5 + r() * .32 : .10 + r() * .14, i < 7 ? 0 : 1]); }
    for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; o.n.push(paint(ball(.16, Math.cos(q) * (R - 1.2), 2.5, Math.sin(q) * (R - 1.2), 8, 6), [2.4, 1.7, .9])); }
    entrance(o, S, 0, R + 1.4, 2.6);
    return { w: R * 2 + 2, d: R * 2 + 2, cut: 1 };
  },
  /* serres : berceaux de verre sous lumière horticole */
  serre(o, S, r, { n = 3, L = 26 }) {
    const R = 4.1, W = n * (R * 2 + .8);
    slab(o.h, rpath(W + 2, L + 2, 1.2), -12, .4, S.D, .12, false);
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * (R * 2 + .8);
      o.v.push(new THREE.CylinderGeometry(R, R, L, 18, 1, true, -Math.PI / 2, Math.PI).toNonIndexed().rotateX(-Math.PI / 2).translate(x, .9, 0));
      for (let i = 0; i <= 9; i++) o.h.push(paint(new THREE.TorusGeometry(R, .08, 5, 22, Math.PI).translate(x, .9, (i / 9 - .5) * L), S.W));
      for (let q = 0; q <= 6; q++) { const a = q / 6 * Math.PI; o.h.push(paint(box(.10, .10, L, x + Math.cos(a) * R, .9 + Math.sin(a) * R, 0), S.W)); }
      for (const s of [-1, 1]) { o.h.push(paint(box(.5, .9, L + .4, x + s * R, .65, 0), S.G)); for (const e of [-1, 1]) { const p = Array.from({ length: 17 }, (_, i) => [Math.cos(i / 16 * Math.PI) * R, Math.sin(i / 16 * Math.PI) * R]), g = new THREE.ShapeGeometry(new THREE.Shape(p.map(q => new THREE.Vector2(...q)))).toNonIndexed(); if (s > 0) o.v.push(g.translate(x, .9, e * L / 2)); } }
      for (const s of [-1.9, 0, 1.9]) { o.h.push(paint(box(1.2, .8, L - 2, x + s, .8, 0), S.D), paint(box(1.05, .1, L - 2.2, x + s, 1.22, 0), [.05, .035, .02])); o.n.push(paint(box(.12, .07, L - 3, x + s, 4.2 - Math.abs(s) * .5, 0), [2.0, .16, 1.5])); for (let i = 0; i < 11; i++) o.t.push([x + s, 1.2, (i / 10 - .5) * (L - 3), .085 + r() * .05, 1]); }
    }
    entrance(o, S, 0, L / 2 + .3);
    return { w: W + 1, d: L + 1 };
  },
  /* hangar en berceau, porte ouverte sur un intérieur éclairé */
  hangar(o, S, r, { R = 11, L = 28 }) {
    const arc = (rad, open) => new THREE.CylinderGeometry(rad, rad, L, 30, 1, true, -Math.PI / 2, Math.PI).toNonIndexed().rotateX(-Math.PI / 2);
    slab(o.h, rpath(R * 2 + 3, L + 6, 1), -12, .35, S.D, .12, false);
    o.h.push(paint(arc(R).translate(0, .3, 0), S.W)); const inn = arc(R - .6).translate(0, .3, 0), ip = inn.attributes.position, nn = inn.attributes.normal; for (let i = 0; i < ip.count; i += 3) { const t = [ip.getX(i), ip.getY(i), ip.getZ(i)]; ip.setXYZ(i, ip.getX(i + 1), ip.getY(i + 1), ip.getZ(i + 1)); ip.setXYZ(i + 1, ...t); const m = [nn.getX(i), nn.getY(i), nn.getZ(i)]; nn.setXYZ(i, nn.getX(i + 1), nn.getY(i + 1), nn.getZ(i + 1)); nn.setXYZ(i + 1, ...m); } for (let i = 0; i < nn.count; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); o.h.push(paint(inn, S.G));
    for (let i = 0; i <= 8; i++) { const z = (i / 8 - .5) * L; o.h.push(paint(new THREE.TorusGeometry(R + .05, i % 8 ? .22 : .55, 6, 34, Math.PI).translate(0, .3, z), i % 8 ? S.G : S.A)); if (i < 8) o.n.push(paint(new THREE.TorusGeometry(R - .75, .06, 4, 26, 1.9).rotateZ((Math.PI - 1.9) / 2).translate(0, .3, z + L / 16), [1.5, 1.35, 1.1])); }
    const back = Array.from({ length: 25 }, (_, i) => new THREE.Vector2(Math.cos(i / 24 * Math.PI) * R, Math.sin(i / 24 * Math.PI) * R)); o.h.push(paint(new THREE.ExtrudeGeometry(new THREE.Shape(back), { depth: .5, bevelEnabled: false }).translate(0, .3, -L / 2), S.G));
    o.g.push(new THREE.PlaneGeometry(14, 3.2).toNonIndexed().rotateY(Math.PI).translate(0, 6.4, -L / 2 - .06));
    for (const s of [-1, 1]) { o.h.push(paint(box(5.4, 8.2, .5, s * (R + 1.6), 4.4, L / 2 + .7), S.A), paint(box(5.6, .5, .8, s * (R + 1.6), 8.6, L / 2 + .7), S.D)); for (let q = 0; q < 5; q++) o.h.push(paint(box(5.2, .14, .16, s * (R + 1.6), 1.4 + q * 1.5, L / 2 + 1.0), S.D)); }
    for (let i = 0; i < 9; i++) { const s = 1 + r() * .8; o.h.push(paint(box(s * 1.6, s, s * 1.2, (i % 2 ? 1 : -1) * (4 + r() * 4), .35 + s / 2, -L / 2 + 3 + r() * L * .7), i % 3 ? S.A : S.G)); }
    o.h.push(paint(box(6, .06, L - 2, 0, .38, 1), S.G)); for (const s of [-1, 1]) o.n.push(paint(box(.10, .05, L, s * 3.2, .42, 1), soft(S.neon, .6)));
    greebleFace(o.h, -L / 2 + 2, L / 2 - 2, 1, 5, 9, 40, mtx(R - .6, 0, 0, 0, Math.PI / 2, 0), 1.2);
    return { w: R * 2 + 1, d: L + 1 };
  },
  /* raffinerie : cuves, colonnes, tuyauterie, passerelles */
  usine(o, S, r) {
    slab(o.h, rpath(30, 24, 1.2), -12, .4, S.D, .12, false);
    for (const [x, z, R, H] of [[-10, -6, 2.6, 13], [-3.6, -7, 2.0, 18], [2.2, -7.4, 1.4, 23]]) { o.h.push(paint(tubeY([[R + .5, .3], [R + .5, .9], [R, 1.2], [R, H], [R * .8, H + R * .4], [R * .3, H + R * .6], [.05, H + R * .62]], x, 0, z, 26), S.W)); for (let k = 1; k < H / 4; k++) { o.h.push(paint(tubeY([[R + .04, k * 4 - .2], [R + .16, k * 4 - .15], [R + .16, k * 4 + .15], [R + .04, k * 4 + .2]], x, 0, z, 26), S.G)); if (k % 2) o.h.push(paint(tubeY([[R, k * 4 + 1.1], [R + 1.2, k * 4 + 1.1], [R + 1.2, k * 4 + 1.22], [R, k * 4 + 1.22]], x, 0, z, 22), S.D), paint(hoop(R + 1.15, .035, 0, 0, 0, 26).rotateX(Math.PI / 2).translate(x, k * 4 + 2.2, z), S.A)); } o.n.push(paint(ball(.2, x, H + R * .62 + .3, z, 8, 6), C.RD)); }
    for (const x of [6.5, 12]) { o.h.push(paint(new THREE.SphereGeometry(3, 26, 18).translate(x - 1, 5.4, -6), S.W), paint(hoop(3.05, .12, 0, 0, 0, 30).rotateX(Math.PI / 2).translate(x - 1, 5.4, -6), S.G)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; o.h.push(paint(bar([x - 1 + Math.cos(a) * 2.9, .3, -6 + Math.sin(a) * 2.9], [x - 1 + Math.cos(a) * 2.7, 4.6, -6 + Math.sin(a) * 2.7], .16), S.G)); } }
    const P = [S.A, S.W, S.G, S.A, S.G]; for (let i = 0; i < 5; i++) o.h.push(paint(pipeRun([[-10 + i * .9, 1.2 + i * .1, -3], [-10 + i * .9, 5 + i * .62, -3], [-10 + i * .9, 5 + i * .62, 2.6 + i * .5], [12 - i * .8, 5 + i * .62, 2.6 + i * .5], [12 - i * .8, 1, 2.6 + i * .5]], .24), P[i])); for (let i = 0; i < 4; i++) { const x = -9 + i * 6.4; for (const z of [2.2, 5.4]) o.h.push(paint(box(.35, 8.2, .35, x, 4.2, z), S.D)); for (const y of [4.6, 8.1]) o.h.push(paint(box(.3, .3, 3.6, x, y, 3.8), S.D)); }
    slab(o.h, rpath(13, 7, .6).map(([x, z]) => [x - 6, z + 8]), .4, .7, S.D, .05, false); const hut = rpath(12, 5.6, .7).map(([x, z]) => [x - 6, z + 8]); o.h.push(paint(ringWall(hut, .4, 1.5), S.W)); o.g.push(ringWall(hut, 1.5, 4.2)); o.h.push(paint(ringWall(hut, 4.2, 5.0), S.W), paint(capFace(hut.map(([x, z]) => [x + 6, z - 8]), 5.0).translate(-6, 0, 8), S.G)); greebleFace(o.h, -11, -1, 5.8, 10.4, 6, 71, mtx(0, 5, 0, Math.PI / 2).multiply(mtx(0, 0, 0)), 1);
    return { w: 30, d: 24 };
  },
  /* station d'écoute : grande parabole orientable sur un socle vitré */
  radar(o, S, r) {
    slab(o.h, cpath(10, 40), -12, .4, S.D, .14, false); o.h.push(paint(tubeY([[8, .4], [7.4, 1.2], [7.4, 1.4]], 0, 0, 0, 40), S.W)); o.g.push(ringWall(cpath(7.1, 40), 1.4, 4.7)); slab(o.h, cpath(8.2, 40), 4.7, 5.5, S.W, .16);
    o.h.push(paint(tubeY([[4.4, 5.4], [3.0, 6.6], [2.4, 12], [3.1, 12.6], [3.1, 13.6], [1.8, 14]], 0, 0, 0, 30), S.G)); o.n.push(paint(ringWall(cpath(3.13, 36), 12.9, 13.1), soft(S.neon, .8)));
    for (const s of [-1, 1]) o.h.push(paint(plate([[-1.6, 0], [1.6, 0], [.8, 5.6], [-.8, 5.6]], .5, 0, .06).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(s * 2.3, 13.4, 0), S.W));
    putPart(o.h, o.n, dishPart(8.4), mtx(0, 18, 0, .85, .5, 0)); putPart(o.h, o.n, mastPart(9, 3), mtx(6.4, 5.4, 3)); for (let i = 0; i < 5; i++) o.h.push(paint(box(1.4, 1.1, 1, Math.cos(i + 2) * 5.6, 6, Math.sin(i + 2) * 5.6), S.G));
    entrance(o, S, 0, 7.6);
    return { w: 17, d: 17, cut: 1 };
  },
  /* logements modulaires empilés */
  modules(o, S, r, { rows = 3 }) {
    slab(o.h, rpath(26, 16, 1.4), -12, .4, S.D, .12, false);
    for (let k = 0; k < rows; k++) for (let i = 0; i < rows - k; i++) { const z = (i - (rows - k - 1) / 2) * 5.6, y = 2.9 + k * 4.7; putPart(o.h, o.n, habModule(21 - k * 2, 2.35, k * 7 + i + 3, S.A), mtx((k % 2) * 1.4, y, z, 0, 0, Math.PI / 2)); for (const x of [-7.5, 0, 7.5]) o.h.push(paint(box(.8, 1.2, 4.2, x, y - 2.5, z), S.D)); }
    for (const x of [-11.6, 11.6]) { o.h.push(paint(tubeY([[1.7, .3], [1.7, rows * 4.5], [1.2, rows * 4.5 + .8], [.1, rows * 4.5 + .9]], x, 0, 0, 22), S.W)); for (let y = 2.2; y < rows * 4.4; y += 2.2) o.n.push(paint(ringWall(cpath(1.73, 22), y, y + .10).translate(x, 0, 0), soft(S.neon, .45))); }
    entrance(o, S, 0, 8.4);
    return { w: 27, d: 17 };
  }
};
function entrance(o, S, x, z, w = 3.4) {                       // sas : perron, portique, porte éclairée, enseigne
  o.h.push(paint(box(w + 2.4, .22, 3.4, x, .36, z + 1.4), S.D), paint(box(w + 1.1, 3.9, 2.2, x, 2.1, z), S.W), paint(box(w + 2, .32, 3.4, x, 4.15, z + .8), S.A));
  o.n.push(paint(box(w - .9, 2.7, .06, x, 1.75, z + 1.12), [.42, .33, .22]), paint(box(w + 1.4, .07, .07, x, 3.93, z + 2.35), soft(S.neon, .8)));
  o.h.push(paint(box(.12, 2.8, .14, x, 1.8, z + 1.14), S.D)); for (const s of [-1, 1]) { o.h.push(paint(box(.35, 3.2, .3, x + s * (w / 2 + .15), 1.9, z + 1.2), S.G)); o.n.push(paint(box(.08, 1.1, .05, x + s * (w / 2 + .15), 2.2, z + 1.37), soft(S.neon, .7))); }
}

/* ---------- Implantation ---------- */
const COLONY_PLAN = [['tour', -72, -20, { floors: 9 }], ['serre', -66, 38, {}], ['hangar', 72, -34, {}], ['dome', 76, 24, { R: 13 }], ['usine', -34, -80, {}], ['tour', 36, -88, { floors: 13, round: 1, w: 21 }], ['radar', -110, -58, {}], ['tour', 112, -78, { floors: 17, w: 23, d: 19 }],
  ['modules', -118, 14, { rows: 3 }], ['dome', -24, 92, { R: 10 }], ['tour', 4, -140, { floors: 22, round: 1, w: 25 }], ['modules', 122, -14, { rows: 3 }]];
let colonyPaths = [];
function* buildColony(group) {
  const S = COLONY[surfType], gas = surfType === 'gas', P = PAD_Y, r = seeded(surfSeed + 3), all = { h: [], n: [], g: [], v: [], t: [] };
  surfBuildings = []; colonyPaths = [];
  for (const [i, [kind, x, z, opt]] of COLONY_PLAN.entries()) {
    yield;
    if (gas && (kind === 'usine' || i > 8 && kind !== 'tour')) continue;
    const o = { h: [], n: [], g: [], v: [], t: [] }, y = gas ? P - 14 + i % 3 * 7 : heightAt(x, z) + .15, box0 = BUILD[kind](o, S, r, opt);
    const turn = Math.abs(x) > Math.abs(z) * 1.05 ? (x > 0 ? 3 : 1) : z > 0 ? 2 : 0, ry = turn * Math.PI / 2, M = mtx(x, y, z, 0, ry, 0), [w, d] = turn % 2 ? [box0.d, box0.w] : [box0.w, box0.d];
    for (const k of ['h', 'n', 'g', 'v']) for (const q of o[k]) all[k].push(q.applyMatrix4(M));
    for (const t of o.t) { const v = new V3(t[0], t[1], t[2]).applyMatrix4(M); all.t.push([v.x, v.y, v.z, t[3], t[4] ?? 1]); }
    if (gas) {
      const W = Math.max(w, d) / 2; all.h.push(paint(tubeY([[.4, -60], [2, -52], [5, -28], [W + 3, -12.5], [W + 6, -4], [W + 6, -.6], [W + 5, 0], [.1, 0]], x, y, z, 36), S.G)); all.n.push(paint(ringWall(cpath(W + 6.05, 40), -2.4, -2.1).translate(x, y, z), soft(S.neon, .6)));
      const L = Math.hypot(x, z), a = Math.atan2(-z, x), dy = P - 3 - y; putPart(all.h, all.n, trussPart(L - 32 - W, 2.4, 9), mtx(x / L * 32, P - 3, z / L * 32, 0, a, -Math.atan2(dy, L - 32 - W)));
      continue;
    }
    const cuts = box0.cut ? [[1, .42], [.86, .70], [.62, .90]] : [[1, 1]]; for (const [a, b] of cuts) surfBuildings.push({ x0: x - w / 2 * a, x1: x + w / 2 * a, z0: z - d / 2 * b, z1: z + d / 2 * b, h: y + 30 });
    const fx = [0, 1, 0, -1][turn], fz = [1, 0, -1, 0][turn], door = [x + fx * (Math.max(box0.d) / 2 + 4), z + fz * (box0.d / 2 + 4)], L = Math.hypot(...door), k = 34 / L;
    colonyPaths.push([door[0], door[1], door[0] * k, door[1] * k, 5.4]);
    for (let q = 1; q < 6; q++) for (const s of [-1, 1]) {     // bornes lumineuses le long de l'allée
      const t = q / 6, bx = lerp(door[0] * k, door[0], t) - door[1] / L * 3.4 * s, bz = lerp(door[1] * k, door[1], t) + door[0] / L * 3.4 * s, by = heightAt(bx, bz);
      all.h.push(paint(tubeY([[.10, -.3], [.09, .62], [.13, .66], [.13, .72], [.02, .74]], bx, by, bz, 8), S.D)); all.n.push(paint(tubeY([[.092, .50], [.092, .61]], bx, by, bz, 8), soft(S.neon, .9)));
    }
  }
  yield;
  /* conduites au sol, conteneurs, pylônes : la vie entre les bâtiments */
  if (!gas) {
    const g = (x, z) => heightAt(x, z);
    for (const [ax, az, bx, bz] of [[-46, -76, -96, -52], [-34, -64, -60, -26], [52, -88, 96, -82], [88, 14, 112, -6]]) { const n = 6, pts = []; for (let i = 0; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); pts.push([x, g(x, z) + .8, z]); } for (const s of [-.45, .45]) all.h.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0] + s, p[1], p[2] + s))), 40, .26, 7, false), s > 0 ? S.W : S.A)); for (const p of pts) all.h.push(paint(box(1.7, 1.6, .3, p[0], p[1] - .7, p[2]), S.D)); }
    for (let i = 0; i < 16; i++) { const c = i < 8 ? [50 + (i % 4) * 3.1, -58] : [-52 - (i % 4) * 3.1, 8], x = c[0], z = c[1] + (i % 8 > 3 ? 7 : 0), lvl = i % 5 === 0 ? 1 : 0, col = [S.A, S.W, [.42, .08, .05], S.G][i * 7 % 4]; for (let k = 0; k <= lvl; k++) { const y = g(x, z) + 1.35 + k * 2.6; all.h.push(paint(box(2.5, 2.5, 6.1, x, y, z), col)); for (let q = 0; q < 11; q++) for (const s of [-1, 1]) all.h.push(paint(box(.08, 2.1, .22, x + s * 1.25, y, z - 2.6 + q * .52), col)); } surfBuildings.push({ x0: x - 1.4, x1: x + 1.4, z0: z - 3.2, z1: z + 3.2, h: 30 }); }
  }
  yield; const hm = meshPair(group, all.h, all.n, [.02, .03, .04], .42, 0); hm.roughness = .62; hm.metalness = .10; const big = group.children[group.children.length - 2];
  yield; const glass = new THREE.Mesh(mergeGeometries(all.g.map(q => q.index ? q.toNonIndexed() : q)), glassMaterial({ cool: S.cool, ...(b => b.power > 3.9 && surfType !== 'moon' ? { glow: .55, lit: .5 } : { glow: .9, lit: .6 })(weather.b) })); group.add(glass);
  const pane3 = new THREE.Mesh(mergeGeometries(all.v.map(q => q.index ? q.toNonIndexed() : q)), clearGlass()); pane3.renderOrder = 2; group.add(pane3);
  yield; if (!gas) { splitMesh(big, 64); yield; splitMesh(glass, 90); } yield;
  const c = new THREE.Color(); [0, 1].forEach(kind => { const L = all.t.filter(t => t[4] === kind); if (!L.length) return; const m = new THREE.InstancedMesh(kind ? fernClump(9, 3) : oakTree(5), leafMat(), L.length); L.forEach((t, i) => { dummy.position.set(t[0], t[1], t[2]); dummy.rotation.set(0, i * 2.4, 0); dummy.scale.setScalar(kind ? t[3] * 10 : t[3]); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, c.setRGB(.5 + (i % 5) * .08, .5, .42)); }); m.frustumCulled = false; m.receiveShadow = true; group.add(m); });
}
