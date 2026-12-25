/* ============================================================ Personnages : une seule peau articulée (16 os), combinaison souple plissée, coques moulées sur le corps */
const BONES = [['hanches', -1, 0, 1.0, 0], ['taille', 0, 0, 1.14, 0], ['buste', 1, 0, 1.34, 0], ['tete', 2, 0, 1.665, .012],
  ['bras', 2, .205, 1.545, .01], ['bras', 2, -.205, 1.545, .01], ['avant', 4, .235, 1.265, .012], ['avant', 5, -.235, 1.265, .012], ['main', 6, .25, 1.015, -.005], ['main', 7, -.25, 1.015, -.005],
  ['cuisse', 0, .098, .965, 0], ['cuisse', 0, -.098, .965, 0], ['tibia', 10, .105, .525, -.006], ['tibia', 11, -.105, .525, -.006], ['pied', 12, .108, .095, .012], ['pied', 13, -.108, .095, .012]];
const profKey = (t, x) => { let i = 0; while (i < t.length - 2 && x > t[i + 1][0]) i++; const a = t[i], b = t[i + 1], k = smooth(clamp((x - a[0]) / (b[0] - a[0]), 0, 1), 0, 1), l = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), q = lerp(l, k, .6); return a.map((v, j) => lerp(v, b[j], q)); };
/* profils : [y, centre x, centre z, demi-largeur, demi-profondeur] */
const BODY = {
  tronc: [[.90, 0, .004, .150, .118], [.97, 0, .006, .172, .130], [1.05, 0, .004, .166, .124], [1.15, 0, 0, .148, .112], [1.26, 0, -.002, .162, .120], [1.38, 0, -.004, .186, .134], [1.48, 0, 0, .196, .134], [1.56, 0, .008, .178, .112], [1.62, 0, .014, .118, .088], [1.68, 0, .016, .082, .080]],
  jambe: [[.085, .108, .012, .052, .060], [.16, .108, .014, .054, .060], [.30, .107, .016, .068, .074], [.40, .106, .008, .067, .072], [.525, .105, -.006, .062, .066], [.66, .103, -.004, .076, .080], [.82, .100, 0, .090, .096], [.94, .096, .004, .096, .112], [1.0, .085, .004, .085, .110]],
  bras: [[1.005, .25, -.006, .036, .040], [1.06, .249, -.004, .042, .046], [1.16, .243, .004, .053, .055], [1.265, .235, .012, .049, .051], [1.38, .226, .012, .059, .060], [1.49, .214, .012, .068, .068], [1.56, .200, .011, .072, .072], [1.60, .175, .011, .058, .062]]
};
const HUMAN = {};                                              // géométries partagées entre tenues identiques
function humanGeometry(suit, trim) {
  const id = suit + '/' + trim + '/' + (Q.shadow ? 1 : 0); if (HUMAN[id]) return HUMAN[id];
  const rgb = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; }, r = seeded(5), fine = Q.shadow ? 1 : .6;
  const CL = rgb(suit, .52), CD = rgb(suit, .20), HD = rgb(suit, .82), AC = (c => { const g = (c[0] + c[1] + c[2]) / 3; return c.map(v => lerp(g * .6, v, .82) * .62); })(rgb(trim)), DK = [.028, .031, .038], MT = [.36, .37, .39], RB = [.05, .052, .058];
  const hull = [], glow = [];
  /* classe de matière dans uv.x : 0 tissu, 1 coque, 2 métal, 3 caoutchouc ; plis dans uv.y */
  const push = (g, color, kind, fold, weigh, list = hull) => {
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { uv[i * 2] = kind; uv[i * 2 + 1] = typeof fold === 'function' ? fold(p.getY(i)) : fold; const w = typeof weigh === 'number' ? [[weigh, 1]] : weigh(p.getX(i), p.getY(i), p.getZ(i)); w.slice(0, 4).forEach(([b, k], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = k; }); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', p); o.setAttribute('normal', g.attributes.normal); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    list.push(paint(o, color));
  };
  const pair = (y, j, d, up, lo) => { const k = clamp((y - j) / d * .5 + .5, 0, 1); return k <= 0 ? [[lo, 1]] : k >= 1 ? [[up, 1]] : [[up, k], [lo, 1 - k]]; };
  const wT = (x, y) => y > 1.60 ? pair(y, 1.655, .05, 3, 2) : y > 1.24 ? pair(y, 1.30, .09, 2, 1) : pair(y, 1.08, .09, 1, 0);
  const wL = s => (x, y) => y > .75 ? pair(y, .955, .06, 0, s) : y > .30 ? pair(y, .525, .07, s, s + 2) : pair(y, .115, .03, s + 2, s + 4);
  const wA = s => (x, y) => y > 1.42 ? (k => k <= 0 ? [[s, 1]] : [[2, k * .6], [s, 1 - k * .6]])(clamp((y - 1.53) / .07, 0, 1)) : y > 1.13 ? pair(y, 1.265, .05, s, s + 2) : pair(y, 1.025, .025, s + 2, s + 4);
  const at = (prof, y, a, off = 0, sx = 1) => { const [, cx, cz, rx, rz] = profKey(prof, y), s = Math.sin(a), c = Math.cos(a), q = 2.25, k = Math.pow(Math.pow(Math.abs(s), q) + Math.pow(Math.abs(c), q), -1 / q); return [(cx + (rx + off) * s * k) * sx, y, cz - (rz + off) * c * k]; };
  const grid = (nu, nv, f) => {                                // surface paramétrée à normales lissées
    const P = [], pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); pos.push(...p); uv.push(0, 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const orient = (g, out) => { const n = g.attributes.normal, p = g.attributes.position; let s = 0; for (let i = 0; i < n.count; i += 7) { const o = out(p.getX(i), p.getY(i), p.getZ(i)); s += n.getX(i) * o[0] + n.getY(i) * o[1] + n.getZ(i) * o[2]; } if (s < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; } return g; };
  const weld = (g, nu, nv) => { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, v = [0, 1, 2].map(k => n.array[a * 3 + k] + n.array[b * 3 + k]), l = Math.hypot(...v) || 1; for (const q of [a, b]) for (let k = 0; k < 3; k++) n.array[q * 3 + k] = v[k] / l; } return g; };
  const sleeve = (prof, y0, y1, color, kind, fold, weigh, sx = 1, off = 0, nu = 22, nv = 26, wrinkle = .004) => {
    nu = Math.round(nu * fine); nv = Math.round(nv * fine); const g = grid(nu, nv, (u, v) => { const y = lerp(y0, y1, v), a = u * TAU, f = typeof fold === 'function' ? fold(y) : fold, w = (vnoise(y * 38 + Math.sin(a * 2) * .9, a * 1.1 + 4, 7) - .5) * wrinkle * 2 * f; return at(prof, y, a, off + w, sx); });
    push(orient(weld(g, nu, nv), (x, y, z) => { const [, cx, cz] = profKey(prof, y); return [x - cx * sx, 0, z - cz]; }), color, kind, fold, weigh);
  };
  /* coque moulée : bombée au centre, bords rabattus sur le tissu */
  const shell = (prof, a0, a1, y0, y1, off, color, weigh, sx = 1, kind = 1, nu = 12, nv = 10, round = .16) => {
    const g = grid(nu, nv, (u, v) => { const e = Math.min(Math.min(u, 1 - u) / round, Math.min(v, 1 - v) / round, 1), h = Math.pow(e, .42), cu = .5 + (u - .5) * (1 - .12 * Math.pow(Math.abs(v * 2 - 1), 4)); return at(prof, lerp(y0, y1, v), lerp(a0, a1, cu), -.006 + off * h, sx); });
    push(orient(g, (x, y, z) => { const [, cx, cz] = profKey(prof, y); return [x - cx * sx, 0, z - cz]; }), color, kind, 0, weigh);
  };
  const ring = (prof, y, h, off, color, weigh, sx = 1, kind = 3) => { const g = grid(24, 4, (u, v) => at(prof, y + (v - .5) * h, u * TAU, off * Math.sqrt(Math.max(0, 1 - Math.pow(v * 2 - 1, 4))) - .003, sx)); push(orient(weld(g, 24, 4), (x, yy, z) => { const [, cx, cz] = profKey(prof, yy); return [x - cx * sx, 0, z - cz]; }), color, kind, 0, weigh); };
  const bump = (...j) => y => Math.min(1, .22 + j.reduce((s, [c, w, k]) => s + k * Math.exp(-(((y - c) / w) ** 2)), 0));
  /* corps */
  sleeve(BODY.tronc, .88, 1.70, CL, 0, bump([1.12, .10, .9], [.96, .05, .6]), wT, 1, 0, 34, 34);
  for (const s of [-1, 1]) {
    const L = s > 0 ? 10 : 11, A = s > 0 ? 4 : 5, wl = wL(L), wa = wA(A);
    sleeve(BODY.jambe, .08, 1.0, CL, 0, bump([.525, .09, .9], [.93, .06, .6], [.20, .08, .7]), wl, s, .004, 22, 40);
    sleeve(BODY.bras, 1.0, 1.60, CL, 0, bump([1.265, .07, .95], [1.50, .05, .5], [1.07, .04, .5]), wa, s, .003, 20, 32);
    /* jambes : cuissarde, genouillère, jambière, poche */
    shell(BODY.jambe, -.95, .95, .455, .605, .024, HD, wl, s); shell(BODY.jambe, -.55, .55, .485, .575, .034, AC, wl, s, 1, 8, 8); shell(BODY.jambe, -1.15, 1.15, .175, .435, .017, HD, wl, s); shell(BODY.jambe, .85, 2.35, .66, .845, .022, CD, wl, s, 0, 10, 8);
    ring(BODY.jambe, .635, .022, .009, DK, wl, s); ring(BODY.jambe, .735, .026, .012, DK, wl, s); ring(BODY.jambe, .165, .030, .012, DK, wl, s);
    /* bras : épaulière, coudière, brassard */
    shell(BODY.bras, -.55, 2.7, 1.455, 1.59, .026, HD, wa, s, 1, 14, 9); shell(BODY.bras, .1, 2.1, 1.468, 1.500, .032, AC, wa, s, 1, 12, 5); shell(BODY.bras, 1.9, 4.3, 1.225, 1.315, .016, DK, wa, s, 3); shell(BODY.bras, -1.1, 2.3, 1.065, 1.205, .016, HD, wa, s);
    ring(BODY.bras, 1.405, .022, .009, DK, wa, s); ring(BODY.bras, 1.040, .026, .012, MT, wa, s, 2);
    push(box(.012, .052, .062, s * .306, 1.142, -.006), DK, 1, 0, A + 2); push(box(.004, .036, .046, s * .3135, 1.142, -.006), [0, 0, 0], 1, 0, A + 2, glow);
    /* gants : paume, doigts repliés, pouce */
    const H = A + 4, hx = s * .252; push(box(.036, .086, .078, hx, .962, -.010), RB, 3, .3, H); push(box(.018, .050, .060, hx + s * .020, .972, -.010), CD, 1, 0, H);
    for (let f = 0; f < 4; f++) { const z = -.040 + f * .0205, l = [.033, .037, .035, .028][f], a = [hx, .924, z], b = [hx - s * .006, .924 - l, z - .002], c = [hx - s * .026, .924 - l * 1.85, z - .002]; push(bar(a, b, .0098), RB, 3, .3, H); push(bar(b, c, .0088), RB, 3, .3, H); for (const [q, w] of [[a, .0102], [b, .0098], [c, .0088]]) push(ball(w, ...q, 8, 6), RB, 3, .3, H); }
    push(bar([hx - s * .004, .985, -.046], [hx - s * .020, .945, -.068], .0112), RB, 3, .3, H); push(bar([hx - s * .020, .945, -.068], [hx - s * .030, .915, -.066], .0098), RB, 3, .3, H); push(ball(.0112, hx - s * .020, .945, -.068, 8, 6), RB, 3, .3, H); push(ball(.0098, hx - s * .030, .915, -.066, 8, 6), RB, 3, .3, H);
    /* bottes */
    const F = L + 4, bx = s * .108; push(loft([{ z: -.172, w: .030, h: .022, y: .034 }, { z: -.145, w: .046, h: .036, y: .040 }, { z: -.085, w: .053, h: .050, y: .050 }, { z: -.020, w: .050, h: .070, y: .068 }, { z: .045, w: .050, h: .072, y: .070 }, { z: .082, w: .040, h: .056, y: .058 }]).translate(bx, 0, 0), CD, 1, .2, F);
    push(plate([[-.044, -.168], [.044, -.168], [.056, -.09], [.050, .02], [.050, .080], [.030, .096], [-.030, .096], [-.050, .080], [-.050, .02], [-.056, -.09]], .026, .013, .006).translate(bx, 0, 0), DK, 3, 0, F); for (let i = 0; i < 5; i++) push(box(.092, .012, .016, bx, .001, -.135 + i * .05), DK, 3, 0, F);
    push(plate([[-.034, -.160], [.034, -.160], [.044, -.10], [-.044, -.10]], .030, .058, .010).translate(bx, 0, 0), DK, 1, 0, F); for (const z of [-.055, .0]) push(box(.112, .016, .024, bx, .098 + (z + .055) * .5, z), DK, 3, 0, F);
    /* sangles du harnais */
    for (let i = 0; i < 9; i++) { const y0 = 1.30 + i * .036, q = y => at(BODY.tronc, y, s * lerp(.62, .52, (y - 1.3) / .33), .022), u = q(y0), v = q(y0 + .036); push(bar(u, v, .0135), DK, 3, 0, 2); }
    push(box(.034, .030, .016, s * .098, 1.468, -.158), MT, 2, 0, 2);
  }
  /* plastron, ceinture, commandes de poitrine */
  shell(BODY.tronc, -1.02, 1.02, 1.375, 1.565, .026, HD, 2, 1, 1, 18, 12); shell(BODY.tronc, -.42, .42, 1.40, 1.535, .038, CD, 2, 1, 1, 10, 8); shell(BODY.tronc, -.60, .60, 1.165, 1.335, .015, CD, wT, 1, 0, 12, 10);
  for (const s of [-1, 1]) shell(BODY.tronc, s > 0 ? 1.15 : -2.0, s > 0 ? 2.0 : -1.15, 1.20, 1.40, .013, AC, wT, 1, 0, 8, 8);
  push(box(.100, .060, .020, 0, 1.470, -.176), DK, 1, 0, 2); push(box(.080, .030, .004, 0, 1.478, -.187), [0, 0, 0], 1, 0, 2, glow); for (let i = 0; i < 3; i++) push(box(.018, .010, .008, -.030 + i * .030, 1.450, -.187), i ? MT : [.6, .2, .03], 2, 0, 2);
  ring(BODY.tronc, 1.055, .052, .020, DK, 0, 1, 3); push(box(.062, .044, .022, 0, 1.055, -.146), MT, 2, 0, 0); for (const [a, w] of [[1.25, .070], [-1.25, .070], [2.2, .085], [-2.2, .085]]) { const p = at(BODY.tronc, 1.045, a, .036), g = box(w, .078, .040, 0, 0, 0).rotateY(-a).translate(...p); push(g, CD, 0, .5, 0); push(box(w * .96, .022, .044, 0, .034, 0).rotateY(-a).translate(...p), DK, 3, 0, 0); }
  /* sac dorsal */
  push(box(.300, .400, .110, 0, 1.415, .205), HD, 1, 0, 2); push(box(.250, .250, .030, 0, 1.450, .268), CD, 1, 0, 2); push(box(.316, .050, .126, 0, 1.604, .205), AC, 1, 0, 2); push(box(.110, .150, .022, 0, 1.445, .290), DK, 3, 0, 2);
  for (let i = 0; i < 5; i++) push(box(.088, .011, .010, 0, 1.392 + i * .026, .302), MT, 2, 0, 2);
  for (const s of [-1, 1]) { push(tubeY([[.008, 1.225], [.036, 1.240], [.042, 1.262], [.042, 1.520], [.030, 1.548], [.008, 1.552]], s * .098, 0, .286, 16), MT, 2, 0, 2); push(tubeY([[.044, 1.33], [.0455, 1.332], [.0455, 1.352], [.044, 1.354]], s * .098, 0, .286, 16), AC, 1, 0, 2); push(tubeY([[.020, 1.205], [.030, 1.200], [.026, 1.236]], s * .098, 0, .200, 12), DK, 2, 0, 2); push(new THREE.CircleGeometry(.024, 12).rotateX(Math.PI / 2).translate(s * .098, 1.2, .2), [0, 0, 0], 1, 0, 2, glow);
    push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.12, 1.60, .20], [.165, 1.655, .13], [.170, 1.650, .03], [.150, 1.600, -.075], [.115, 1.545, -.140]].map(p => new V3(p[0] * s, p[1], p[2]))), 20, .0115, 7, false), DK, 3, 0, 2); }
  push(bar([.13, 1.63, .23], [.135, 1.87, .245], .003), DK, 2, 0, 2); push(ball(.007, .135, 1.875, .245, 6, 5), [1, 0, 0], 1, 0, 2, glow);
  /* casque : coque, couronne d'attache, montures ; l'ouverture reçoit la visière */
  const hy = 1.845, R = .168, open = (a, e) => { const x = a / 1.42, y = (e - .02) / (e > .02 ? .74 : .66); return Math.pow(Math.abs(x), 2.6) + Math.pow(Math.abs(y), 2.6); };
  const dome = (a, e, k) => [Math.sin(a) * Math.cos(e) * k * .97, hy + Math.sin(e) * k * 1.06, .006 - Math.cos(a) * Math.cos(e) * k * 1.08];
  { const nu = 56, nv = 36, g = grid(nu, nv, (u, v) => { const a = (u - .5) * TAU, e = lerp(-1.05, Math.PI / 2, v), o = open(a, e); return dome(a, e, R * (o < 1 ? .93 : 1 + .022 * Math.exp(-(o - 1) * 5))); });
    orient(weld(g, nu, nv), (x, y, z) => [x, y - hy, z]); const ng = g.toNonIndexed(), p = ng.attributes.position, c = []; push(ng, HD, 1, 0, 3); const col = hull[hull.length - 1].attributes.color; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .97, y = (p.getY(i) - hy) / 1.06, z = (p.getZ(i) - .006) / 1.08, a = Math.atan2(x, -z), e = Math.asin(clamp(y / Math.hypot(x, y, z), -1, 1)), o = open(a, e); if (o < 1.0) col.setXYZ(i, ...DK); else if (o < 1.42) col.setXYZ(i, ...RB); else if (Math.abs(a) > 1.2 && Math.abs(x) < .030 && y > .02) col.setXYZ(i, ...AC); } }
  push(tubeY([[.080, 1.650], [.112, 1.655], [.126, 1.668], [.128, 1.694], [.116, 1.708], [.100, 1.712]], 0, 0, .012, 30), MT, 2, 0, wT); push(tubeY([[.127, 1.674], [.133, 1.677], [.133, 1.687], [.127, 1.690]], 0, 0, .012, 30), AC, 1, 0, 3);
  for (const s of [-1, 1]) { push(tubeY([[.010, -.020], [.044, -.018], [.050, 0], [.040, .016], [.008, .018]], 0, 0, 0, 20).rotateZ(-s * Math.PI / 2).translate(s * .166, hy - .004, .036), CD, 1, 0, 3); push(tubeY([[.020, .018], [.026, .020], [.026, .024], [.004, .026]], 0, 0, 0, 16).rotateZ(-s * Math.PI / 2).translate(s * .166, hy - .004, .036), MT, 2, 0, 3); push(box(.026, .030, .075, s * .150, hy + .092, -.030), DK, 1, 0, 3); push(box(.018, .018, .006, s * .150, hy + .092, -.069), [1, 1, 1], 1, 0, 3, glow); }
  return HUMAN[id] = { hull: weldGeometry(mergeGeometries(hull)), glow: weldGeometry(mergeGeometries(glow)) };
}
let suitMatV = null, visorGeo = null;
function suitMaterial() {                                      // tissu tramé et plissé, coques peintes et éraflées, métal, caoutchouc
  if (suitMatV) return suitMatV;
  const m = suitMatV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, envMapIntensity: .9 });
  m.onBeforeCompile = sh => {
    sh.uniforms.tNoise = noiseTex;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBp; varying vec2 vMt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBp = position; vMt = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vBp; varying vec2 vMt; ${NOISE} float suK, suH, suW;`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        suK = floor(vMt.x + .5); float fd = clamp(vMt.y, 0., 1.), px = length(fwidth(vBp)); vec3 b = vBp;
        float w = noise(b*vec3(9.,9.,9.) + 3.), f1 = noise(vec3(b.x*13. + w*2.5, b.y*46. + w*5., b.z*13.)), f2 = noise(vec3(b.x*30., b.y*85. + w*7., b.z*30.));
        suW = noise(b*24.)*.55 + noise(b*70. + 5.)*.30 + noise(b*190.)*.15; suH = 0.;
        if (suK < .5) { suH = (f1*.0085 + f2*.0028)*fd + noise(b*22.)*.0012; float tw = 1. - smoothstep(.0005,.0022,px); suH += (sin((b.x + b.y)*2600.)*sin((b.z - b.y)*2600.))*.00008*tw; diffuseColor.rgb *= (.70 + .55*mix(.5, f1, fd))*(.90 + .20*suW); }
        else if (suK < 1.5) { float sc = smoothstep(.66,.74, noise(b*vec3(60.,14.,60.) + 9.)*.6 + suW*.4); suH = suW*.0006 - sc*.0006; diffuseColor.rgb *= .86 + .24*suW; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.45 + .03, sc*.7); }
        else diffuseColor.rgb *= .75 + .5*suW;
        float low = smoothstep(.55, .0, b.y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.55 + vec3(.020,.015,.010), low*(.35 + .65*suW)*.75);                              // poussière au bas des jambes`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = suK < .5 ? .88 : suK < 1.5 ? .34 + .30*suW : suK < 2.5 ? .28 + .25*suW : .62;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = suK > 1.5 && suK < 2.5 ? .85 : 0.;')
      .replace('#include <normal_fragment_maps>', /* glsl */`{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(suH), dFdy(suH)); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt)*(dh.x*r1 + dh.y*r2); normal = normalize(abs(dt)*normal - gr*1.5); }`);
  };
  m.customProgramCacheKey = () => 'nd-suit-2';
  return m;
}
function astronaut(suit = 0xcfd6e6, trim = 0xff7a2a, visor = [.1, .8, 1.3]) {
  const g = new THREE.Group(), geo = humanGeometry(suit, trim), bones = BONES.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; });
  BONES.forEach(([, p, x, y, z], i) => { const q = p < 0 ? [0, 0, 0, 0, 0] : BONES[p]; bones[i].position.set(x - q[2], y - q[3], z - q[4]); if (p >= 0) bones[p].add(bones[i]); });
  const inner = new THREE.Group(); inner.scale.setScalar(1.09); g.add(inner); inner.add(bones[0]); inner.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(bones), glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(...visor.map(v => v * 1.25)) });
  for (const [ge, m] of [[geo.hull, suitMaterial()], [geo.glow, glowM]]) { const s = new THREE.SkinnedMesh(ge, m); s.boundingSphere = new THREE.Sphere(new V3(0, 1, 0), 1.6); inner.add(s); s.updateMatrixWorld(true); s.bind(sk); }
  visorGeo ||= (() => { const nu = 40, nv = 26, R = .168 * 1.004, hy = 1.845 - 1.665, pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = i / nu * 2 - 1, y = j / nv * 2 - 1, k = Math.max(Math.abs(x), Math.abs(y)) || 1, d = Math.pow(Math.pow(Math.abs(x), 2.6) + Math.pow(Math.abs(y), 2.6), 1 / 2.6) || 1, X = x * k / d, Y = y * k / d, a = X * 1.40, e = .02 + Y * (Y > 0 ? .73 : .65), o = Math.min(1, Math.pow(Math.pow(Math.abs(X), 2.6) + Math.pow(Math.abs(Y), 2.6), 1 / 2.6)), q = R * (1 + .030 * Math.sqrt(Math.max(0, 1 - o ** 4))); pos.push(Math.sin(a) * Math.cos(e) * q * .97, hy + Math.sin(e) * q * 1.06, -.006 - Math.cos(a) * Math.cos(e) * q * 1.08); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } const v = new THREE.BufferGeometry(); v.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); v.setIndex(idx); v.computeVertexNormals(); return v; })();
  const glass = new THREE.Mesh(visorGeo, new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, color: new THREE.Color(...visor).multiplyScalar(.10).add(new THREE.Color(.10, .065, .025)), roughness: .05, metalness: .92, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 2.2 }));
  bones[3].add(glass); castAll(g);
  return { group: g, bones, arms: [bones[5], bones[4]], legs: [bones[11], bones[10]], phase: rand(0, 6), gait: 0, aim: 0 };
}
/* démarche : balancement des hanches, genou qui plie au passage, bras opposés, buste qui respire */
function walkAnim(a, speed, dt) {
  const b = a.bones, run = smooth(speed, 4.2, 8), go = clamp(speed / 2.2, 0, 1); a.gait = damp(a.gait, go, 9, dt); a.aim = Math.max(0, (a.aim || 0) - dt);
  const k = a.gait, stride = lerp(1.05, 1.75, run); a.phase += speed * dt * (TAU / 2) / stride * .92;
  const t = worldTime + a.phase * .01, br = Math.sin(t * 1.5 + b.length) * .5 + .5, sway = Math.sin(t * .55) * (1 - k), ph = a.phase;
  b[0].position.y = 1.0 - .018 * k + Math.abs(Math.cos(ph)) * lerp(.022, .060, run) * k - (1 - k) * .006; b[0].position.x = Math.sin(ph) * .014 * k + sway * .012;
  b[0].rotation.set(0, Math.sin(ph) * .10 * k, Math.sin(ph) * .035 * k + sway * .018);
  b[1].rotation.set(-(.03 + .14 * run) * k, -Math.sin(ph) * .08 * k, -Math.sin(ph) * .03 * k - sway * .016); b[2].rotation.set(-.02 - .10 * run * k + br * .012, -Math.sin(ph) * .12 * k, 0);
  b[3].rotation.set((.04 + .20 * run) * k - br * .01, Math.sin(ph) * .08 * k + Math.sin(t * .37) * .18 * (1 - k), 0);
  for (const s of [0, 1]) {                                    // 0 : côté droit du tableau d'os (x > 0)
    const q = ph + s * Math.PI, sw = Math.sin(q), cs = Math.cos(q), A = lerp(.46, .78, run) * k;
    const th = sw * A + .06 * k + .10 * run * k, kn = -(.05 + (.10 + lerp(.85, 1.55, run) * Math.pow(Math.max(0, cs), 1.4) + .16 * Math.max(0, -cs)) * k); b[10 + s].rotation.set(th, 0, (s ? -1 : 1) * .025); b[12 + s].rotation.x = kn; b[14 + s].rotation.x = -(th + kn) * .62 + Math.max(0, -sw) * -.25 * k;
    const ar = -sw * lerp(.42, .85, run) * k; b[4 + s].rotation.set(ar + .03, 0, (s ? -1 : 1) * (.075 + .05 * run * k + br * .010)); b[6 + s].rotation.x = .16 + (.18 + 1.15 * run) * k + Math.max(0, -sw) * .22 * k; b[8 + s].rotation.x = .06;
  }
  if (a.aim > 0) { const w = Math.min(1, a.aim * 5); b[4].rotation.x = lerp(b[4].rotation.x, 1.42, w); b[4].rotation.z = lerp(b[4].rotation.z, -.12, w); b[6].rotation.x = lerp(b[6].rotation.x, .12, w); b[2].rotation.y -= .16 * w; }
}
