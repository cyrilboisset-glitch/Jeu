/* ============================================================ Les quatre géants (nez vers +Z ; mêmes volumes utiles que leurs zones de tir) */
const BC = {                      // blindage noirci, tôle, creux, rouge de guerre, ivoire, or terni, chitine
  A: [.105, .110, .125], B: [.24, .245, .26], D: [.028, .029, .034], R: [.34, .045, .035], O: [.52, .20, .035],
  I: [.66, .61, .53], I2: [.42, .385, .34], G: [.62, .37, .10], K: [.045, .085, .070], K2: [.10, .165, .115], K3: [.20, .21, .11]
};
const polar = (g, a) => g.rotateZ(a);
function bossGun(p, x, y, z, s, up = 1) {                 // petite batterie double
  p.h.push(paint(tubeY([[.30 * s, 0], [.30 * s, .10 * s], [.24 * s, .16 * s]], x, y, z, 14), BC.B), paint(box(.34 * s, .2 * s, .42 * s, x, y + .2 * s * up, z), BC.A));
  for (const t of [-1, 1]) p.h.push(paint(tube([[.001, 0], [.035 * s, 0], [.03 * s, .7 * s], [.05 * s, .72 * s], [.05 * s, .85 * s], [.001, .85 * s]], x + t * .09 * s, y + .22 * s * up, z + .15 * s, 8), BC.D));
}
function engineBell(p, x, y, z, r, heat = [2.2, .62, .10]) {    // tuyère tournée vers -Z
  p.h.push(paint(tube([[r * .62, .5 * r], [r * .8, .25 * r], [r * .78, 0], [r, -.9 * r], [r * 1.04, -1.0 * r], [r * .93, -.98 * r], [r * .62, -.1 * r], [r * .3, 0]], x, y, z, 26), BC.D), paint(tube([[r * .86, -.12 * r], [r * .92, -.16 * r], [r * .94, -.30 * r], [r * .88, -.34 * r]], x, y, z, 26), BC.B));
  for (let i = 0; i < 10; i++) p.h.push(paint(box(.05 * r, .05 * r, .8 * r, 0, 0, 0), BC.B).rotateX(-.19).translate(0, r * .93, -.52 * r).rotateZ(i / 10 * TAU).translate(x, y, z));
  p.n.push(paint(new THREE.CircleGeometry(r * .60, 24).rotateY(Math.PI).translate(x, y, z - .12 * r), heat), paint(new THREE.TorusGeometry(r * .74, r * .03, 6, 30).translate(x, y, z - .5 * r), heat.map(v => v * .5)));
}

/* ---------- LÉVIATHAN : cuirassé, écailles de blindage, gueule ouverte sur le réacteur ---------- */
function leviathanModel() {
  const p = { h: [], n: [] }, h = p.h, n = p.n, r = seeded(41);
  h.push(paint(loft([{ z: -6.1, w: 1.25, h: .95, y: 0 }, { z: -4.6, w: 2.1, h: 1.45, y: .02 }, { z: -1.5, w: 2.35, h: 1.55, y: 0 }, { z: 1.2, w: 2.0, h: 1.4, y: 0 }, { z: 2.5, w: 1.72, h: 1.22, y: 0 }]), BC.D));
  /* écailles dorsales et ventrales qui se recouvrent */
  for (let i = 0; i < 9; i++) {
    const z = -5.4 + i * .86, k = 1 - Math.pow((i - 4) / 6.2, 2), w = 2.62 * k, top = 1.68 * k;
    h.push(paint(loft([{ z: z - .62, w: w * .90, h: top * .86, y: .05 }, { z: z - .40, w: w * .985, h: top * .97, y: .07 }, { z: z + .34, w: w * 1.03, h: top * 1.04, y: .08 }, { z: z + .44, w: w * .99, h: top * .98, y: .08 }], 2), i % 4 === 2 ? BC.R : i % 2 ? BC.A : BC.B));
    for (const s of [-1, 1]) { h.push(paint(box(.06, .10, .5, s * w * .62, top * .83, z, -s * .5), BC.D)); if (i % 2) n.push(paint(box(.03, .03, .3, s * w * .88, top * .42, z + .05), C.OR)); }
  }
  /* château */
  h.push(paint(loft([{ z: -4.4, w: .62, h: .55, y: 1.85 }, { z: -3.3, w: .82, h: .85, y: 2.05 }, { z: -2.1, w: .74, h: .74, y: 2.1 }, { z: -1.5, w: .4, h: .34, y: 1.9 }]), BC.B));
  h.push(paint(loft([{ z: -3.7, w: .42, h: .36, y: 2.92 }, { z: -2.8, w: .56, h: .40, y: 2.96 }, { z: -2.2, w: .46, h: .28, y: 2.92 }]), BC.A), paint(box(1.5, .07, .34, 0, 3.24, -3.1), BC.B), paint(box(.10, .8, .30, 0, 3.55, -3.4), BC.A));
  for (let i = 0; i < 9; i++) n.push(paint(box(.07, .045, .02, -.36 + i * .09, 2.98, -2.22 + Math.abs(i - 4) * -.03), [1.6, 1.25, .8]));
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) if (r() < .6) n.push(paint(box(.015, .035, .06, s * (.80 - j * .06), 1.95 + j * .16, -3.7 + i * .17), [1.3, 1.0, .65]));
  for (const [x, z, hh] of [[.3, -3.5, 1.3], [-.42, -3.2, .9], [.12, -2.7, .6]]) h.push(paint(bar([x, 3.2, z], [x * 1.1, 3.2 + hh, z - .1], .014), BC.B));
  h.push(paint(loft([{ z: -4, w: .5, h: .4, y: -1.75 }, { z: -1.5, w: .85, h: .75, y: -1.8 }, { z: 1.2, w: .24, h: .18, y: -1.35 }]), BC.A));
  for (let i = 0; i < 6; i++) h.push(paint(box(1.3 - i * .1, .5, .10, 0, -2.0, -3.2 + i * .55), BC.D));
  /* collier du réacteur */
  h.push(paint(tube([[1.34, 2.3], [1.86, 2.35], [2.0, 2.6], [1.94, 3.05], [1.74, 3.2], [1.62, 3.05], [1.48, 2.4]], 0, 0, 0, 48), BC.B), paint(tube([[1.60, 3.02], [1.74, 3.16], [1.66, 3.22], [1.54, 3.08]], 0, 0, 0, 48), BC.O));
  for (let i = 0; i < 16; i++) { h.push(polar(paint(box(.24, .26, .5, 0, 1.98, 2.78), i % 2 ? BC.A : BC.D), i / 16 * TAU)); if (i % 2) n.push(polar(paint(box(.06, .03, .3, 0, 2.125, 2.8), C.OR), i / 16 * TAU)); }
  for (const s of [-1, 1]) {
    /* mâchoires : trois lames superposées, vérins, crocs */
    for (const [w, t, y, c] of [[0, .62, -.1, BC.A], [.10, .30, .32, BC.B], [.10, .30, -.5, BC.D]]) h.push(paint(plate([[s * (1.75 + w), 1.6], [s * (2.95 - w), 1.9], [s * (2.75 - w), 3.2], [s * (2.25 - w), 4.4], [s * (1.42 + w * .4), 6.05 - w * 3], [s * (1.62 + w), 4.4], [s * (1.78 + w), 3.3], [s * (1.62 + w), 2.6]], t, y, .05), c));
    h.push(paint(plate([[s * 2.45, 2.2], [s * 2.72, 2.3], [s * 2.5, 3.4], [s * 2.05, 4.4], [s * 1.95, 4.3], [s * 2.25, 3.3]], .08, .52, .02), BC.R));
    for (let i = 0; i < 6; i++) { const z = 3.25 + i * .43, x = 1.74 - Math.pow(i / 5, 1.6) * .30; for (const v of [-1, 1]) h.push(paint(new THREE.ConeGeometry(.10 - i * .006, .42, 7).rotateZ(s * (Math.PI / 2 + v * .35)).translate(s * (x - .14), -.1 + v * .2, z), BC.I)); }
    for (const v of [-1, 1]) h.push(paint(bar([s * 1.5, v * .9, 2.2], [s * 2.3, v * .30 - .05, 3.5], .10), BC.B), paint(bar([s * 1.75, v * .75, 2.6], [s * 2.2, v * .36, 3.35], .065), BC.G));
    n.push(paint(bar([s * 2.62, .26, 2.6], [s * 2.18, .26, 4.25], .022), C.RD), paint(ball(.10, s * 1.46, -.08, 5.98, 10, 8), C.RD));
    /* ailes : caisson, blindage, volets */
    h.push(paint(plate([[s * 1.9, -4.9], [s * 7.5, -3.4], [s * 8.2, -.9], [s * 6.4, -.05], [s * 4.2, -.4], [s * 2.1, 1.2]], .34, -.28, .05), BC.D));
    const panels = [[[2.1, -4.6], [3.9, -4.15], [4.0, -2.4], [2.3, -2.3]], [[4.05, -4.1], [5.8, -3.65], [5.9, -2.2], [4.15, -2.35]], [[5.95, -3.6], [7.35, -3.2], [7.85, -1.6], [6.05, -2.1]], [[2.3, -2.15], [4.0, -2.25], [4.1, -.55], [2.4, .75]], [[4.15, -2.2], [5.9, -2.05], [6.2, -.35], [4.35, -.62]], [[6.05, -1.95], [7.9, -1.45], [8.0, -.95], [6.5, -.28]]];
    panels.forEach((q, i) => { h.push(paint(plate(q.map(([x, z]) => [s * x, z]), .16, .03 + (i % 2) * .03, .03), i === 2 || i === 3 ? BC.R : i % 2 ? BC.B : BC.A), paint(plate(q.map(([x, z]) => [s * x, z]), .14, -.60, .03), i % 2 ? BC.A : BC.D)); });
    for (let i = 0; i < 26; i++) { const x = 2.4 + r() * 5, z = -3.9 + r() * 3.2 + (x > 5 ? .5 : 0); if (Math.hypot(x - 4.7, z + 1.7) < 1.5) continue; h.push(paint(box(.1 + r() * .35, .06 + r() * .16, .12 + r() * .5, s * x, .16, z), [BC.A, BC.B, BC.D][i % 3])); }
    for (const [x, z] of [[3.1, -3.3], [5.6, -3.0], [6.8, -1.2], [2.9, -.4]]) bossGun(p, s * x, .12, z, .8);
    for (let i = 0; i < 5; i++) { h.push(paint(box(.55, .06, .34, s * (3 + i * .85), -.12, -4.72 + i * .235, 0).rotateY(0), BC.B)); }
    n.push(paint(bar([s * 6.5, -.26, -.06], [s * 8.15, -.26, -.88], .022), C.RD), paint(bar([s * 2.2, -.24, 1.12], [s * 4.15, -.24, -.38], .02), C.OR));
    /* dérive et nacelle */
    h.push(paint(finPlate([[-.2, -3.6], [2.4, -3.2], [2.7, -2.1], [1.2, -1.2], [-.2, -1.0]], s * 1.28, s * 7.6, -.2, .16), BC.A), paint(finPlate([[.2, -3.2], [2.2, -2.95], [2.4, -2.4], [1.0, -1.7], [.2, -1.6]], s * 1.28, s * 7.66, -.2, .24), BC.R));
    h.push(paint(tube([[.30, -2.9], [.56, -2.6], [.66, -1.4], [.68, .4], [.60, 1.2], [.52, 1.34], [.44, 1.2], [.40, .6], [.16, .5], [.001, .95]], s * 6.9, -.62, -.4, 28), BC.B), paint(tube([[.70, -.9], [.76, -.86], [.76, .1], [.70, .14]], s * 6.9, -.62, -.4, 28), BC.R));
    for (let i = 0; i < 12; i++) h.push(paint(box(.03, .42, .06, 0, .3, 0), BC.D).rotateY(.5).rotateZ(i / 12 * TAU).translate(s * 6.9, -.62, .55));
    n.push(paint(hoop(.50, .018, s * 6.9, -.62, .84, 30), C.OR));
    engineBell(p, s * 6.9, -.62, -3.2, .52); engineBell(p, s * 1.05, .42, -6.0, .62); engineBell(p, s * .72, -.72, -5.9, .46);
    greebleFace(h, -4.6, .9, -.55, .55, 38, s > 0 ? 5 : 9, mtx(s * 2.36, 0, 0, 0, s * Math.PI / 2, 0), .12);
  }
  engineBell(p, 0, -.05, -6.2, .5);
  for (const [x, y, z] of [[0, 1.78, .6], [0, 1.6, 1.7], [.95, 1.4, -.6], [-.95, 1.4, -.6]]) bossGun(p, x, y, z, .9);
  const group = new THREE.Group();
  meshPair(group, h, n, [.02, .004, .006], 1.5, 0, bossNeon);
  const turrets = [-1, 1].map(() => {
    const g = new THREE.Group(), q = { h: [], n: [] }, th = q.h, tn = q.n;
    th.push(paint(tubeY([[1.36, -.86], [1.36, -.62], [1.22, -.50], [1.02, -.46], [1.0, -.30], [.3, -.26]], 0, 0, 0, 40), BC.B), paint(tubeY([[1.24, -.52], [1.27, -.50], [1.27, -.44], [1.2, -.42]], 0, 0, 0, 40), BC.O));
    for (let i = 0; i < 20; i++) th.push(paint(box(.07, .10, .10, 0, -.42, 1.12), BC.D).rotateY(i / 20 * TAU));
    th.push(paint(loft([{ z: -1.0, w: .7, h: .30, y: .12 }, { z: -.6, w: .98, h: .52, y: .2 }, { z: .35, w: .92, h: .54, y: .18 }, { z: .95, w: .62, h: .30, y: .08 }]), BC.A), paint(plate([[-.6, -.7], [.6, -.7], [.52, .35], [-.52, .35]], .10, .62, .03), BC.R), paint(box(.5, .26, .5, 0, .72, -.35), BC.B));
    for (const x of [-.44, 0, .44]) {
      th.push(paint(tube([[.001, 0], [.19, 0], [.19, .55], [.13, .62], [.115, 1.35], [.17, 1.40], [.17, 1.78], [.10, 1.80], [.09, 1.5], [.001, 1.5]], x, .10, .35, 16), BC.B), paint(tube([[.20, .16], [.22, .18], [.22, .36], [.20, .38]], x, .10, .35, 16), BC.D));
      for (let i = 0; i < 4; i++) th.push(paint(tube([[.12, 0], [.15, .01], [.15, .04], [.12, .05]], x, .10, 1.08 + i * .11, 14), BC.D));
      tn.push(paint(new THREE.CircleGeometry(.085, 12).translate(x, .10, 1.9), C.RD));
    }
    for (const s of [-1, 1]) th.push(paint(box(.12, .34, .9, s * .98, .14, -.1), BC.D), paint(bar([s * .8, .55, .3], [s * .55, .25, .95], .05), BC.G));
    tn.push(paint(box(.32, .05, .03, 0, .76, -.09), C.RD), paint(new THREE.TorusGeometry(1.1, .02, 6, 44).rotateX(Math.PI / 2).translate(0, -.41, 0), C.OR));
    const mat = meshPair(g, th, tn, [.02, .006, .002], 1.8, 0, bossNeon);
    group.add(g);
    return { group: g, mat };
  });
  const coreMat = energyMaterial('#7a0820', '#ff7a1c');
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 5), coreMat);
  core.position.z = 3.2;
  const rings = [0, 1].map(i => {
    const R = 1.38 + i * .17, g = [paint(tube([[R - .05, -.07], [R + .03, -.09], [R + .05, 0], [R + .03, .09], [R - .05, .07]], 0, 0, 0, 64), BC.B)];
    for (let k = 0; k < 6; k++) g.push(paint(box(.22, .13, .24, 0, R, 0), BC.O).rotateZ(k / 6 * TAU));
    const m = new THREE.Mesh(mergeGeometries(g), hullMaterial([.03, .01, 0], 2, 0));
    core.add(m);
    return m;
  });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.15, 40, 26), shieldMaterial('#2fc8ff'));
  shield.position.z = 3.2;
  group.add(core, shield);
  return { group, turrets, core, coreMat, rings, shield };
}

/* ---------- ORACLE : un œil serti d'ivoire et d'or, couronné de lames ---------- */
function oracleModel() {
  const p = { h: [], n: [] }, h = p.h, n = p.n;
  h.push(paint(tube([[1.62, -.9], [2.35, -1.25], [2.75, -.8], [2.86, -.1], [2.62, .42], [2.2, .66], [1.98, .60], [1.86, .25], [1.80, -.3]], 0, 0, 0, 72), BC.I2));
  h.push(paint(tube([[1.90, .52], [2.0, .70], [2.12, .72], [2.18, .60]], 0, 0, 0, 72), BC.G), paint(tube([[2.70, .20], [2.80, .24], [2.86, .14], [2.84, .04]], 0, 0, 0, 72), BC.G));
  h.push(paint(tube([[.001, -2.6], [.6, -2.5], [1.2, -1.9], [1.75, -1.1], [1.6, -.6]], 0, 0, 0, 40), BC.D));
  for (let i = 0; i < 24; i++) {                                         // écailles d'ivoire en paupière
    const a = i / 24 * TAU, k = i % 2;
    h.push(polar(paint(plate([[-.26, -.5], [.26, -.5], [.30, .1], [.10, .78 + k * .16], [-.10, .78 + k * .16], [-.30, .1]], .09, 0, .03).rotateX(-.42).translate(0, 2.42, .30 - k * .03), k ? BC.I : BC.I2), a));
    h.push(polar(paint(box(.05, .12, 1.1, 0, 2.86, -.45), k ? BC.G : BC.D), a + .13));
    if (k) n.push(polar(paint(box(.035, .03, .34, 0, 2.905, -.3), C.CY), a));
  }
  for (let i = 0; i < 8; i++) {                                          // huit lames, creuses et dorées sur le fil
    const a = i / 8 * TAU + Math.PI / 8, L = i % 2 ? 3.7 : 4.6, b = [];
    b.push(paint(plate([[0, 0], [.42, .5], [.30, 1.8], [.10, L], [0, L + .25], [-.06, L * .8], [-.26, 1.7], [-.34, .5]], .16, 0, .04), BC.I2), paint(plate([[.02, .3], [.26, .6], [.17, 1.8], [.05, L * .92], [-.05, 1.7], [-.14, .6]], .24, 0, .03), BC.D), paint(bar([.40, 0, .55], [.10, 0, L], .025), BC.G));
    for (let k = 0; k < 5; k++) b.push(paint(box(.34 - k * .05, .28, .05, 0, 0, .7 + k * .5), BC.G));
    for (const g of b) h.push(g.rotateX(-Math.PI / 2 - .52).rotateY(0).translate(0, 2.55, -.55).rotateZ(a - Math.PI / 2));
    n.push(paint(ball(.07, 0, 2.55 + Math.cos(.52) * (L + .2), -.55 - Math.sin(.52) * (L + .2), 8, 6), C.MG).rotateZ(a - Math.PI / 2), paint(bar([0, 2.9, -.5], [0, 2.55 + Math.cos(.52) * L * .8, -.42 - Math.sin(.52) * L * .8], .018), i % 2 ? C.CY : C.MG).rotateZ(a - Math.PI / 2));
  }
  const group = new THREE.Group();
  const hm = meshPair(group, h, n, [.006, .010, .016], 1.3, 0, bossNeon); hm.roughness = .36; hm.metalness = .25;
  const q = { h: [], n: [] };
  for (let i = 0; i < 24; i++) {                                         // l'anneau : vingt-quatre voussoirs, jour entre chaque
    const a = i / 24 * TAU, k = i % 6 === 0, t = [];
    t.push(paint(box(1.16, .46, .62, 0, 5, 0), k ? BC.I : BC.I2), paint(box(1.0, .18, .74, 0, 5.2, 0), BC.D), paint(box(1.02, .12, .74, 0, 4.78, 0), BC.G), paint(box(.18, .74, .86, 0, 5, 0), k ? BC.G : BC.D));
    if (k) t.push(paint(new THREE.ConeGeometry(.16, .9, 6).translate(0, 5.75, 0), BC.G));
    for (const g of t) q.h.push(polar(g, a));
    q.n.push(polar(paint(box(.66, .035, .02, 0, 5.02, .325), i % 2 ? C.CY : C.MG), a));
  }
  q.h.push(paint(tube([[4.88, -.1], [5.1, -.1], [5.1, .1], [4.88, .1]], 0, 0, 0, 96), BC.D));
  const ring = new THREE.Group(), spin = new THREE.Group();             // « ring » forme l'ellipse, « spin » tourne dedans
  ring.add(spin);
  meshPair(spin, q.h, q.n, [.006, .010, .016], 1.4, 0, bossNeon);
  const oh = [paint(tube([[7.52, -.05], [7.60, -.09], [7.68, 0], [7.60, .09], [7.52, .05]], 0, 0, 0, 140), BC.G)];
  for (let i = 0; i < 36; i++) oh.push(polar(paint(box(i % 3 ? .05 : .14, i % 3 ? .26 : .62, .10, 0, 7.6, 0), i % 3 ? BC.I2 : BC.G), i / 36 * TAU));
  const outer = new THREE.Mesh(mergeGeometries(oh), hullMaterial([.01, .01, .01], 0, 0));
  group.add(ring, outer);
  const turrets = [0, 1, 2, 3].map(() => {
    const g = new THREE.Group(), t = { h: [], n: [] };
    t.h.push(paint(loft([{ z: -1.3, w: .16, h: .16, y: 0 }, { z: -.6, w: .58, h: .78, y: 0 }, { z: .2, w: .66, h: .88, y: 0 }, { z: .7, w: .42, h: .55, y: 0 }]), BC.D));
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; t.h.push(polar(paint(plate([[-.42, -.9], [.42, -.9], [.52, .1], [.16, 1.35], [-.16, 1.35], [-.52, .1]], .13, 0, .04).rotateX(-.12).translate(0, .86, 0), BC.I), a), polar(paint(bar([0, .98, -.7], [0, .86, 1.2], .03), BC.G), a)); }
    t.h.push(paint(tube([[.34, .5], [.42, .54], [.36, 1.1], [.42, 1.16], [.42, 1.3], [.28, 1.32], [.24, .8]], 0, 0, 0, 24), BC.G));
    t.n.push(paint(ball(.22, 0, 0, 1.02, 16, 12), C.RD), paint(hoop(.35, .02, 0, 0, 1.32, 28), C.MG));
    const mat = meshPair(g, t.h, t.n, [.01, .006, .012], 1.7, 0, bossNeon); mat.roughness = .36; mat.metalness = .25;
    group.add(g);
    return { group: g, mat };
  });
  const coreMat = irisMaterial();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.75, 56, 40), coreMat);
  core.position.z = .5;
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.3, 40, 26), shieldMaterial('#ff3dc0'));
  shield.position.z = .5;
  group.add(core, shield);
  return { group, turrets, core, coreMat, ring, spin, outer, shield };
}

/* ---------- HYDRE : bête de chitine, plaques, épines et cous vertébrés ---------- */
const HYDRA_SEGS = 11;
function hydraModel() {
  const h = [], n = [], group = new THREE.Group(), r = seeded(77);
  h.push(paint(loft([{ z: -6.6, w: .10, h: .10, y: .5 }, { z: -5.2, w: .55, h: .5, y: .2 }, { z: -3.2, w: 1.5, h: 1.35, y: 0 }, { z: -1.0, w: 2.2, h: 1.95, y: 0 }, { z: 1.4, w: 2.0, h: 1.75, y: 0 }, { z: 2.8, w: 1.35, h: 1.2, y: 0 }]), BC.K));
  for (let i = 0; i < 11; i++) {                                         // plaques annelées
    const z = -5.2 + i * .68, k = Math.sin((i + 1.2) / 12.6 * Math.PI), w = .35 + 2.05 * k;
    h.push(paint(loft([{ z: z - .5, w: w * .82, h: w * .74, y: .06 }, { z: z - .2, w: w * .99, h: w * .90, y: .07 }, { z: z + .22, w: w * 1.06, h: w * .97, y: .08 }, { z: z + .34, w: w * .96, h: w * .87, y: .07 }], 2), i % 2 ? BC.K2 : BC.K));
    for (let j = 0; j < 7; j++) {                                        // épines rabattues vers l'arrière
      const a = -.35 + j / 6 * (Math.PI + .7), L = (.5 + r() * .7) * (.4 + k) * (j === 3 ? 1.7 : 1), g = tube([[.11 * (.5 + k), 0], [.09 * (.5 + k), L * .3], [.045, L * .75], [.004, L]], 0, 0, 0, 7).rotateX(-.95).translate(0, w * .92, z + .1);
      h.push(paint(g, BC.K3).rotateZ(a - Math.PI / 2));
    }
    for (const s of [-1, 1]) if (i > 1) n.push(paint(ball(.05 + k * .04, s * w * .98, -.18, z + .12, 8, 6).scale(1, .7, 1.6), i % 3 ? C.GN : C.MG));
  }
  h.push(paint(tube([[1.25, 2.4], [1.7, 2.5], [1.92, 2.8], [1.78, 3.2], [1.56, 3.25], [1.42, 2.9]], 0, 0, 0, 40), BC.K2));
  for (let i = 0; i < 18; i++) h.push(polar(paint(tube([[.13, 0], [.11, .25], [.05, .62], [.004, .85]], 0, 0, 0, 7).rotateX(.55).translate(0, 1.72, 3.0), i % 2 ? BC.I : BC.K3), i / 18 * TAU));
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + Math.PI / 2; h.push(polar(paint(tube([[.95, -.9], [1.05, -.4], [.8, .35], [.66, .8], [.5, .8]], 0, 0, 0, 18).rotateX(-Math.PI / 2 + .75).translate(0, 1.65, -.3), BC.K2), a - Math.PI / 2)); }
  const hm = meshPair(group, h, n, [.004, .016, .010], 0, 0, bossNeon); hm.roughness = .34; hm.metalness = .10;
  const sg = [paint(tube([[.50, -.62], [.80, -.46], [.98, -.05], [1.0, .20], [.86, .42], [.52, .55]], 0, 0, 0, 18), BC.K2), paint(tube([[.55, -.8], [.66, -.6], [.6, -.4]], 0, 0, 0, 14), BC.D)];
  for (const [a, L] of [[0, .95], [.75, .5], [-.75, .5]]) sg.push(paint(tube([[.20, 0], [.15, L * .35], [.05, L * .8], [.004, L]], 0, 0, 0, 7).rotateX(-1.1).translate(0, .85, .1), BC.K3).rotateZ(a));
  const segG = mergeGeometries(sg), necks = new THREE.InstancedMesh(segG, hullMaterial([.004, .016, .010], 0, 0), 5 * HYDRA_SEGS);
  necks.material.roughness = .34; necks.material.metalness = .10; necks.frustumCulled = false; group.add(necks);
  const turrets = [0, 1, 2, 3, 4].map(() => {
    const g = new THREE.Group(), th = [], tn = [];
    th.push(paint(loft([{ z: -1.15, w: .5, h: .48, y: 0 }, { z: -.45, w: .92, h: .70, y: .12 }, { z: .3, w: .78, h: .52, y: .20 }, { z: 1.1, w: .46, h: .30, y: .16 }, { z: 1.65, w: .24, h: .18, y: .08 }]), BC.K2));                     // crâne
    th.push(paint(loft([{ z: -.55, w: .55, h: .16, y: -.18 }, { z: .3, w: .56, h: .15, y: -.44 }, { z: 1.45, w: .22, h: .10, y: -.70 }]), BC.K), paint(plate([[-.38, -.3], [.38, -.3], [.18, 1.3], [-.18, 1.3]], .05, -.14, .01), [.16, .03, .03]));
    for (const s of [-1, 1]) {
      th.push(paint(tube([[.17, 0], [.15, .4], [.08, 1.0], [.004, 1.6]], 0, 0, 0, 9).rotateX(-2.65).rotateY(s * .28).translate(s * .48, .55, -.4), BC.I), paint(tube([[.09, 0], [.05, .5], [.004, .8]], 0, 0, 0, 7).rotateX(-2.5).rotateY(s * .7).translate(s * .78, .1, -.3), BC.K3), paint(box(.1, .10, .6, s * .55, .55, .22, s * .5), BC.K));
      for (let i = 0; i < 6; i++) { const t = i / 5; th.push(paint(new THREE.ConeGeometry(.045, .26 - t * .06, 6).rotateX(Math.PI).translate(s * lerp(.52, .2, t), -.06 + t * .04, lerp(.35, 1.5, t)), BC.I), paint(new THREE.ConeGeometry(.04, .22, 6).translate(s * lerp(.46, .17, t), -.32 - t * .22, lerp(.2, 1.35, t)), BC.I)); }
      tn.push(paint(ball(.10, s * .60, .34, .46, 12, 8).scale(1, .7, 1.3).translate(0, .10, -.12), C.RD), paint(ball(.05, s * .5, -.02, -.55, 8, 6), C.GN));
    }
    tn.push(paint(ball(.16, 0, -.2, .1, 12, 8), C.GN));
    const mat = meshPair(g, th, tn, [.004, .016, .010], 0, 0, bossNeon); mat.roughness = .34; mat.metalness = .10;
    group.add(g);
    return { group: g, mat };
  });
  const coreMat = irisMaterial(), core = new THREE.Mesh(new THREE.SphereGeometry(1.35, 48, 32), coreMat);
  core.position.z = 3.2;
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.0, 36, 24), shieldMaterial('#30ffb0'));
  shield.position.z = 3.2;
  group.add(core, shield);
  return { group, core, coreMat, shield, turrets, necks };
}

/* ---------- LE CHŒUR : masques de porcelaine recollés à l'or ---------- */
const g2 = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
function maskZ(x, y) {
  const a = Math.abs(x), e = Math.min(1, (x / .88) ** 2 + (y / (y > 0 ? 1.12 : 1.28)) ** 2);
  let z = .62 * Math.sqrt(1 - e) + .10 * (1 - e);
  z += .20 * g2(x, y, 0, -.10, .085, .15) + .13 * g2(x, y, 0, .18, .06, .24) + .055 * g2(a, y, .09, -.17, .06, .05);     // nez
  z += .075 * g2(a, y, .34, .43, .24, .07) + .075 * g2(a, y, .46, -.10, .19, .16);                                         // arcades, pommettes
  z -= .20 * g2(a, y, .335, .245, .155, .085);                                                                          // orbites
  z += .055 * g2(x, y, 0, -.415, .16, .035) + .06 * g2(x, y, 0, -.665, .13, .04) - .20 * g2(x, y, 0, -.54, .125, .085) + .07 * g2(x, y, 0, -.95, .2, .14);     // bouche ouverte, menton
  return z;
}
function maskGeometry(nu, nv, R) {                         // visage + dos fermé, couleurs posées par le relief
  const pos = [], col = [], P = (i, j, back) => {
    const t = j / nv, a = i / nu * TAU, x = Math.cos(a) * t * .88, y = Math.sin(a) * t * (Math.sin(a) > 0 ? 1.12 : 1.28);
    return back ? [x, y, -.16 * (1 - t * t)] : [x, y, maskZ(x, y)];
  };
  const put = (v, back) => {
    pos.push(v[0] * R, v[1] * R, v[2] * R);
    const a = Math.abs(v[0]), eye = g2(a, v[1], .335, .245, .125, .055), mouth = g2(v[0], v[1], 0, -.54, .105, .075), k = back ? 0 : 1 - smoothstepJ(.42, .62, Math.max(eye, mouth)), sh = back ? .25 : k * (1 - .35 * g2(a, v[1], .335, .245, .2, .13));
    const lip = back ? 0 : k * (g2(v[0], v[1], 0, -.415, .15, .04) + g2(v[0], v[1], 0, -.67, .13, .045));
    col.push(lerp(.02, lerp(.74, .50, lip), sh), lerp(.018, lerp(.69, .10, lip), sh), lerp(.022, lerp(.61, .09, lip), sh));
  };
  for (const back of [0, 1]) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const A = P(i, j, back), B = P(i + 1, j, back), D = P(i, j + 1, back), E = P(i + 1, j + 1, back);
    for (const v of back ? [A, B, D, B, E, D] : [A, D, B, B, D, E]) put(v, back);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const nr = new Float32Array(pos.length), eps = .012, v = new V3();
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i] / R, y = pos[i + 1] / R;
    if (i < pos.length / 2) v.set(-(maskZ(x + eps, y) - maskZ(x - eps, y)) / (2 * eps), -(maskZ(x, y + eps) - maskZ(x, y - eps)) / (2 * eps), 1).normalize(); else v.set(x * .4, y * .4, -1).normalize();
    nr.set([v.x, v.y, v.z], i);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}
const smoothstepJ = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function maskCracks(h, seed, R, count = 4) {              // fêlures réparées à l'or
  const r = seeded(seed);
  for (let c = 0; c < count; c++) {
    let a = r() * TAU, x = Math.cos(a) * .84, y = Math.sin(a) * 1.05, dir = a + Math.PI + (r() - .5) * .9;
    for (let k = 0; k < 7; k++) {
      dir += (r() - .5) * 1.1; const s = .10 + r() * .08, X = x + Math.cos(dir) * s, Y = y + Math.sin(dir) * s;
      if ((X / .88) ** 2 + (Y / 1.15) ** 2 > .98) continue;
      h.push(paint(bar([x * R, y * R, (maskZ(x, y) + .004) * R], [X * R, Y * R, (maskZ(X, Y) + .004) * R], .011 * R), BC.G)); x = X; y = Y;
    }
  }
}
function choirModel() {
  const group = new THREE.Group(), h = [], n = [];
  h.push(paint(tube([[2.2, -.5], [2.6, -1.1], [3.1, -.95], [3.25, -.45], [3.0, -.05], [2.6, .16], [2.35, .05]], 0, 0, 0, 72), BC.I2), paint(tube([[2.32, .02], [2.42, .20], [2.56, .20], [2.62, .08]], 0, 0, 0, 72), BC.G), paint(tube([[3.18, -.6], [3.32, -.55], [3.32, -.4], [3.2, -.34]], 0, 0, 0, 72), BC.G));
  h.push(paint(tube([[.001, -2.6], [.9, -2.4], [1.9, -1.5], [2.4, -.8]], 0, 0, 0, 40), BC.D));
  const small = maskGeometry(20, 9, .42);
  for (let i = 0; i < 12; i++) {                                         // les chanteurs, sertis dans la couronne
    const a = i / 12 * TAU, m = small.clone().rotateX(-.45).translate(0, 3.28, .02); h.push(polar(m, a));
    h.push(polar(paint(tube([[.40, -.05], [.46, 0], [.44, .06], [.38, .06]], 0, 0, 0, 20).scale(1, 1.25, 1).rotateX(-.45).translate(0, 3.27, -.04), BC.G), a));
    for (const s of [-1, 1]) n.push(polar(paint(ball(.028, s * .14, 3.40, .16, 6, 5), C.CY), a));
  }
  for (let i = 0; i < 24; i++) {                                         // tuyaux d'orgue en gloire
    const a = i / 24 * TAU + TAU / 48, L = 2.0 + [0, 1.1, .5, 1.7][i % 4], q = new Quat().setFromUnitVectors(new V3(0, 0, 1), new V3(Math.cos(a), Math.sin(a), -.62).normalize());
    h.push(paint(tube([[.09, 0], [.13, .1], [.13, L * .8], [.17, L * .86], [.17, L], [.10, L], [.09, L * .5]], 0, 0, 3.3, 12).applyQuaternion(q), i % 4 === 3 ? BC.G : BC.I2), paint(tube([[.15, 0], [.17, .03], [.17, .12], [.15, .15]], 0, 0, 3.3 + L * .35, 12).applyQuaternion(q), BC.G));
    if (i % 2) n.push(paint(new THREE.CircleGeometry(.09, 12).translate(0, 0, 3.3 + L * .96).applyQuaternion(q), C.MG));
  }
  const hm = meshPair(group, h, n, [.012, .006, .016], 0, 0, bossNeon); hm.roughness = .30; hm.metalness = .06;
  const spins = [];
  for (const [R, count, color, speed] of [[5.2, 40, C.MG, .25], [9.4, 56, C.CY, -.16], [11.4, 72, C.GN, .09]]) {
    const vh = [], vn = [], wave = a => Math.sin(a * 5) * .7;
    for (let k = -1; k <= 1; k++) for (let i = 0; i < 96; i++) { const a = i / 96 * TAU, b = (i + 1) / 96 * TAU, q = R + k * .16; vh.push(paint(bar([Math.cos(a) * q, Math.sin(a) * q, wave(a)], [Math.cos(b) * q, Math.sin(b) * q, wave(b)], .014), BC.G)); }     // une portée de musique
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU, q = R + (i * 7 % 5 - 2) * .10, x = Math.cos(a) * q, y = Math.sin(a) * q, z = wave(a), s = .07 + (i % 4) * .025;
      vn.push(paint(ball(s, 0, 0, 0, 8, 6).scale(1.35, 1, .8).rotateZ(a + .4).translate(x, y, z), color));
      if (i % 3 === 0) vh.push(paint(bar([x, y, z], [x + Math.cos(a) * .55, y + Math.sin(a) * .55, z], .016), BC.G));
    }
    const s = new THREE.Group();
    meshPair(s, vh, vn, [0, 0, 0], 0, 0, bossNeon);
    group.add(s);
    spins.push({ s, speed });
  }
  const face = maskGeometry(64, 30, 1.16);
  const turrets = [0, 1, 2, 3, 4, 5].map(i => {
    const g = new THREE.Group(), th = [face.clone()], tn = [];
    maskCracks(th, 11 + i * 7, 1.16);
    for (let k = 0; k < 13; k++) { const a = -.5 + k / 12 * (Math.PI + 1.0), L = k % 2 ? 1.75 : 2.15; th.push(paint(plate([[-.075, .95], [.075, .95], [.03, L], [0, L + .12], [-.03, L]], .035, 0, .008).rotateX(-Math.PI / 2).scale(1, 1.05, 1).translate(0, 0, -.16), k % 2 ? BC.I2 : BC.G).rotateZ(a - Math.PI / 2)); }
    th.push(paint(tube([[1.0, -.22], [1.08, -.18], [1.06, -.06], [.98, -.04]], 0, 0, 0, 48).scale(1.0, 1.32, 1).translate(0, -.09, 0), BC.G), paint(new THREE.OctahedronGeometry(.10, 0).scale(1, 1.6, .7).translate(0, .80, .56), [.4, .02, .05]));
    for (const s of [-1, 1]) tn.push(paint(ball(.055, s * .385, .285, .40, 10, 8), C.CY), paint(bar([s * .40, .10, .66], [s * .41, -.42, .60], .009), C.CY));       // larmes
    tn.push(paint(ball(.09, 0, -.62, .40, 12, 8), C.MG));
    const mat = meshPair(g, th, tn, [.012, .006, .016], 0, 0, bossNeon); mat.roughness = .24; mat.metalness = .04;
    group.add(g);
    return { group: g, mat };
  });
  const coreMat = irisMaterial(), core = new THREE.Mesh(new THREE.SphereGeometry(2.1, 56, 40), coreMat);
  core.position.z = .4;
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.7, 44, 30), shieldMaterial('#a050ff'));
  shield.position.z = .4;
  group.add(core, shield);
  return { group, core, coreMat, shield, turrets, spins };
}
