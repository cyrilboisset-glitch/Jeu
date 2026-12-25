/* ============================================================ Stations, convoi, balises et objets */
function station(build, rim) {
  const group = new THREE.Group(), h = [], n = [], spin = new THREE.Group(), sh = [], sn = [], extra = [];
  const info = build(h, n, sh, sn, extra);
  rim = rim.map(v => v * .28);
  meshPair(group, h, n, rim, .15, 0);
  if (sh.length) { meshPair(spin, sh, sn, rim, .15, 0); spin.position.y = info.spinY || 0; group.add(spin); }
  if (extra.length) group.add(...extra);
  return { group, spin, ...info };
}
/* anneau habité : profil fermé tourné autour de Y, en trois tôles */
function habRing(h, n, R, w, hh, seed, accent, neonC, fill = .62) {
  const W = w / 2, H = hh / 2, c = Math.min(W, H) * .55;
  h.push(paint(tubeY([[R + W, -H + c], [R + W, H - c], [R + W - c, H], [R - W + c, H], [R - W, H - c], [R - W, -H + c]], 0, 0, 0, 96), SK.W));
  h.push(paint(tubeY([[R - W, -H + c], [R - W + c, -H], [R + W - c, -H], [R + W, -H + c]], 0, 0, 0, 96), SK.G));
  h.push(paint(tubeY([[R + W, -.32], [R + W + .28, -.24], [R + W + .28, .24], [R + W, .32]], 0, -H * .72, 0, 96), accent));
  for (let i = 0; i < 48; i++) {                                       // couples de l'anneau
    const a = i / 48 * TAU, wide = i % 8 === 0;
    h.push(paint(box(wide ? 1.7 : .42, hh + .5, w + .5, 0, 0, R), wide ? SK.G : SK.D).rotateY(a));
  }
  for (const [y, k] of [[H * .42, 0], [H * .02, 1], [-H * .38, 2]]) {
    windowRing(n, R + W, y, 320, .62, .5, seed + k, fill);
    windowRing(n, R - W, y, 280, .56, .5, seed + 9 + k, fill, -1);
  }
  n.push(paint(tubeY([[R + W - c * .4, H - c * .35], [R + W - c * .55, H - c * .2]], 0, .12, 0, 96), neonC));
  const r = seeded(seed + 40);
  for (let i = 0; i < 90; i++) {                                       // toiture technique
    const a = r() * TAU, d = R + (r() - .5) * w * .5, s = .5 + r();
    h.push(paint(box(s * 1.8, s * .7, s * 1.3, 0, H + s * .25, d), [SK.G, SK.D, SK.W][i % 3]).rotateY(a));
  }
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; n.push(paint(ball(.34, Math.sin(a) * (R + W + .5), H * .9, Math.cos(a) * (R + W + .5), 8, 6), i % 2 ? C.RD : [1.6, 1.7, 1.9])); }
}

const STATION_MODELS = {
  /* Port-Aurore : un fuseau, un grand anneau habité, des ailes solaires */
  port: () => station((h, n, sh, sn) => {
    h.push(paint(tubeY([[1, -46], [3.4, -44], [4.2, -40], [4.2, -36], [9, -31], [9, -24], [7, -22]], 0, 0, 0, 40), SK.G),
           paint(tubeY([[7, -22], [10.5, -18], [11.5, -15], [11.5, 4], [10, 7], [7.4, 9]], 0, 0, 0, 48), SK.W),
           paint(tubeY([[7.4, 9], [7.4, 27], [11, 30], [11, 35], [9.6, 37]], 0, 0, 0, 40), SK.G),
           paint(tubeY([[9.6, 37], [8.4, 41], [5, 44], [2.4, 45], [2.4, 49], [1, 51]], 0, 0, 0, 40), SK.W));
    for (const [R, y, w, c] of [[11.7, -12, 1, SK.O], [11.7, 1.5, .5, SK.D], [11.7, -5, .4, SK.D], [11.2, 32.5, .7, SK.O], [9.2, -27.5, 1, SK.D], [7.7, 13, .4, SK.D], [7.7, 23, .4, SK.D]]) h.push(paint(tubeY([[R - .4, y - w], [R, y - w * .8], [R, y + w * .8], [R - .4, y + w]], 0, 0, 0, 48), c));
    for (const [y, k] of [[-9, 1], [-7.4, 2], [-2.4, 3], [-.8, 4], [3, 5]]) windowRing(n, 11.52, y, 90, .5, .5, k * 7, .6);
    for (const y of [15.5, 17.5, 19.5]) windowRing(n, 7.42, y, 60, .5, .55, 50 + y, .5);
    windowRing(n, 9.2, 39, 50, .7, 1.1, 77, .95, 1, .1);
    greebleRing(h, 11.5, -17, 5, 70, 3, .8); greebleRing(h, 7.4, 10, 27, 60, 4, .7); greebleRing(h, 9, -31, -23, 40, 5, .8);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; putPart(h, n, habModule(11, 2.5, 11 + i, i % 2 ? SK.T : SK.O), mtx(Math.sin(a) * 13.4, -26, Math.cos(a) * 13.4)); h.push(paint(bar([Math.sin(a) * 8, -26, Math.cos(a) * 8], [Math.sin(a) * 13, -26, Math.cos(a) * 13], .8), SK.D)); }
    putPart(h, n, mastPart(26, 4), mtx(0, 50, 0)); putPart(h, n, mastPart(12, 9), mtx(4, 42, 3)); putPart(h, n, dishPart(4.2), mtx(-7, 44, 3, .9, -.8, 0));
    for (const s of [-1, 1]) {
      putPart(h, n, trussPart(52, 2.6, 13), mtx(s * 4, -38, 0, 0, s < 0 ? Math.PI : 0, 0));
      for (let i = 0; i < 3; i++) for (const q of [-1, 1]) putPart(h, n, solarPart(11, 17), mtx(s * (19 + i * 13), -38, q * 11, .55, 0, 0));
      n.push(paint(ball(.5, s * 57, -38, 0), s < 0 ? C.RD : C.GN));
      putPart(h, n, radiatorPart(8, 9), mtx(s * 9.6, -30, -6, 0, s * .9, s * -1.3));
    }
    putPart(h, n, hangarBay(17, 10, 15, C.CY, 5), mtx(0, -2, 20));
    h.push(paint(box(23, 3, 11, 0, 5.8, 11.5), SK.G), paint(box(12, 1.6, 8, 0, 8, 11), SK.W));
    windowRow(n, -10, 10, 5.9, 17.05, 26, .5, .7, 21, .7);
    greebleFace(h, -9, 9, 4, 13, 20, 8, mtx(0, 7.4, 5, -Math.PI / 2), .6);
    // l'anneau tourne au-dessus du couloir d'approche
    habRing(sh, sn, 47, 9.5, 8, 200, SK.O, [.05, .8, 1.05]);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU, p = { h: [], n: [] };
      putPart(p.h, p.n, trussPart(34, 2.4, 8), mtx(9.5, 0, 0));
      p.h.push(paint(box(6, 9.5, 11.5, 47, 0, 0), SK.G), paint(box(6.4, 2, 7, 47, 5, 0), SK.O), paint(bar([9, 1.6, 0], [43, 1.6, 0], .5), SK.W));
      for (const q of [-1, 1]) p.n.push(paint(box(3, .3, .1, 47, 2.4, q * 5.85), C.CY), paint(ball(.3, 26, 0, q * 1.6), [1.6, 1.2, .6]));
      putPart(sh, sn, p, mtx(0, 0, 0, 0, a, 0));
    }
    sh.push(paint(tubeY([[7.6, -2.6], [9.8, -2], [9.8, 2], [7.6, 2.6]], 0, 0, 0, 40), SK.D));
    return { radius: 16, dock: v3(0, -2, 24), spinY: 18 };
  }, [.05, .35, .6]),

  /* La Forge : raffinerie à étages, creusets, torchères, bras de coulée */
  forge: () => station((h, n) => {
    const HOT = [2.6, .75, .10], EMB = [1.1, .22, .03];
    h.push(paint(box(48, 7, 26, 0, -11, -1), SK.D), paint(box(42, 11, 22, 0, -2, -3), SK.G), paint(box(34, 6, 18, -2, 6.6, -4), SK.W), paint(box(52, 1.4, 30, 0, -7, -1), SK.O), paint(box(44, .9, 24, 0, 3.8, -3.4), SK.D));
    greebleFace(h, -20, 20, -6, 3, 60, 3, mtx(0, 0, 8), .9); greebleFace(h, -20, 20, -6, 3, 70, 4, mtx(0, 0, -14, 0, Math.PI), .9);
    greebleFace(h, -22, 22, -14, -8.5, 50, 6, mtx(0, 0, 12), .8); greebleFace(h, -16, 14, -11, 3, 60, 8, mtx(0, 9.6, -7, -Math.PI / 2), .9);
    for (const s of [-1, 1]) greebleFace(h, -12, 10, -13, 4, 34, 12 + s, mtx(s * 21, 0, 0, 0, s * Math.PI / 2), .9);
    for (const [y, k] of [[-4.6, 1], [-3, 2], [1.6, 3]]) { windowRow(n, -20, -7, y, 8.08, 26, .4, .5, k, .55); windowRow(n, 8, 20, y, 8.08, 22, .4, .5, k + 7, .55); windowRow(n, -20, 20, y, -14.08, 60, .4, .5, k + 20, .5, Math.PI); }
    windowRow(n, -18, 14, 7.6, 5.08, 40, .55, .8, 33, .7);
    for (let i = 0; i < 4; i++) {                                      // creusets et torchères
      const x = -15 + i * 9.4, y = 9;
      h.push(paint(tubeY([[4, y], [4.4, y + 1], [4.4, y + 8], [3.2, y + 11], [2.1, y + 12.5], [2.1, y + 24], [2.7, y + 25], [2.7, y + 27], [2.2, y + 27.4], [1.8, y + 26.6], [1.7, y + 22]], x, 0, -7, 28), i % 2 ? SK.G : SK.W));
      for (const q of [2.4, 6]) h.push(paint(tubeY([[4.3, y + q - .3], [4.7, y + q - .2], [4.7, y + q + .2], [4.3, y + q + .3]], x, 0, -7, 28), SK.D));
      n.push(paint(tubeY([[4.42, y + 3.6], [4.46, y + 4.8]], x, 0, -7, 28), EMB), paint(new THREE.CircleGeometry(1.75, 20).rotateX(-Math.PI / 2).translate(x, y + 25.4, -7), HOT));
      for (let k = 0; k < 6; k++) n.push(paint(box(.18, 1.1, .1, 0, y + 4.2, 4.47).rotateY(k / 6 * TAU).translate(x, 0, -7), HOT));
      if (i < 3) h.push(paint(bar([x + 3, y + 9, -7], [x + 7, y + 9, -7], .7), SK.D), paint(bar([x + 3, y + 3, -4], [x + 7, y + 3, -4], .4), SK.O));
      h.push(paint(bar([x + 2.2, y + 12, -7], [x + 2.2, y + 25, -7], .16), SK.D));
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) putPart(h, n, tankPart(3.1, 6, [SK.W, SK.O, SK.W][i]), mtx(s * 26, -9 + i * 7.6, -7, Math.PI / 2, 0, 0));
      h.push(paint(box(3, 26, 3, s * 22.4, -2, -7), SK.D));
      putPart(h, n, trussPart(21, 2.8, 6), mtx(s * 21, -2, 6, 0, s < 0 ? Math.PI : 0, s * .62));
      h.push(paint(ball(2.1, s * 38.4, 10.6, 6, 16, 12), SK.O));
      putPart(h, n, trussPart(20, 1.9, 7), mtx(s * 38.4, 10.6, 6, 0, 0, -Math.PI / 2 + s * .1));
      h.push(paint(box(5.5, 2.2, 5.5, s * 40, -9.6, 6), SK.G));                    // grappin et lingot
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) h.push(paint(bar([s * 40 + a * 2, -10.6, 6 + b * 2], [s * 40 + a * 1.5, -14, 6 + b * 1.5], .35), SK.D));
      n.push(paint(box(2.7, 2, 2.7, s * 40, -13.4, 6), EMB), paint(ball(.4, s * 38.4, 13, 6), C.OR));
      putPart(h, n, radiatorPart(12, 13, EMB), mtx(s * 16, 9, 4, .2, 0, 0));
    }
    n.push(paint(box(26, .3, .2, 0, -14.7, 12.1), EMB), paint(box(38, .22, .16, 0, -7, 14.1), HOT));
    for (let i = 0; i < 11; i++) n.push(paint(box(1.5, .7, .1, -20 + i * 4, -11.4, 12.08), i % 3 ? EMB : HOT));   // gueules des fours
    putPart(h, n, hangarBay(15, 10, 14, C.OR, 9, SK.G), mtx(4, -2, 15.4));
    h.push(paint(box(21, 2.6, 8, 4, 6, 10.6), SK.O)); windowRow(n, -5, 13, 6, 14.68, 22, .5, .7, 60, .7);
    putPart(h, n, mastPart(18, 3), mtx(17, 9, 1));
    return { radius: 26, dock: v3(4, -2, 20) };
  }, [.7, .22, .02]),

  /* Relais Boréal : longue poutre d'écoute, deux grandes paraboles */
  relais: () => station((h, n, sh, sn) => {
    for (const s of [-1, 1]) {
      putPart(h, n, trussPart(42, 4.4, 10), mtx(s * 9, 0, 0, 0, s < 0 ? Math.PI : 0, 0));
      h.push(paint(tubeY([[2.6, -3], [3.4, -2], [3.4, 2], [2.6, 3]], s * 49, 0, 0, 24), SK.G), paint(tubeY([[1.1, 0], [1.1, 7], [2, 8]], s * 49, 2, 0, 20), SK.D));
      putPart(h, n, dishPart(13), mtx(s * 49, 13, 0, .62, 0, s * -.12));
      for (let i = 0; i < 2; i++) for (const q of [-1, 1]) putPart(h, n, solarPart(9, 15), mtx(s * (21 + i * 11), 0, q * 11, .35, 0, 0));
      for (let i = 0; i < 3; i++) putPart(h, n, tankPart(1.4, 2.4, i % 2 ? SK.O : SK.W), mtx(s * (15 + i * 3.2), -3.6, 0, Math.PI / 2, 0, 0));
      n.push(paint(ball(.4, s * 53, 0, 0), s < 0 ? C.RD : C.GN));
    }
    putPart(h, n, habModule(24, 5.6, 5, SK.T), mtx(0, 0, 0, 0, 0, Math.PI / 2));
    putPart(h, n, habModule(13, 3.1, 8, SK.O), mtx(-6, 8.6, 0)); putPart(h, n, habModule(10, 2.6, 12, SK.T), mtx(6.4, 7.6, 1.5));
    h.push(paint(tubeY([[3.1, 14], [3.6, 15], [3.6, 17.4], [2.4, 18.6]], -6, 1, 0, 24), SK.G)); windowRing(n, 0, 0, 0, 1, 1, 1);
    const cab = { h: [], n: [] }; windowRing(cab.n, 3.62, 17.2, 26, .6, 1, 14, .95, 1, .15); putPart(h, n, cab, mtx(-6, 0, 0));
    h.push(paint(box(17, 5, 13, 0, -7.4, -2), SK.G)); greebleFace(h, -8, 8, -9.6, -5, 24, 3, mtx(0, 0, -8.5, 0, Math.PI), .7);
    putPart(h, n, hangarBay(10, 6.8, 10, C.CY, 3), mtx(0, -7, 10));
    putPart(h, n, mastPart(20, 6), mtx(6.4, 13, 1.5)); putPart(h, n, dishPart(3), mtx(0, 6.4, -4, -.7, .5, 0)); putPart(h, n, radiatorPart(9, 8), mtx(0, 5, -4.6, -.7, 0, 0));
    // couronne de capteurs : tourne autour de l'axe de la poutre
    sh.push(paint(tubeY([[12.4, -.9], [13.6, -.9], [13.6, .9], [12.4, .9], [12.4, -.9]], 0, 0, 0, 72).rotateZ(Math.PI / 2), SK.W));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; sh.push(paint(box(2.4, 1.6, 2, 0, 13, 0), i % 3 ? SK.G : SK.O).rotateX(a)); if (i % 3 === 0) sh.push(paint(bar([0, 5.6, 0], [0, 12.6, 0], .35), SK.D).rotateX(a)); sn.push(paint(box(.6, .14, 1, 0, 13.9, 0), C.CY).rotateX(a)); }
    return { radius: 14, dock: v3(0, -7, 15), spinAxis: 'x' };
  }, [.1, .4, .7]),

  /* Le Nid : repaire creusé dans un astéroïde, passerelles et baraquements */
  repaire: () => station((h, n, sh, sn, extra) => {
    const rock = new THREE.Mesh(rockGeometry(34, 5, { craters: 12, shape: .4, flat: .8 }).scale(33, 33, 33), rockMaterial({ color: 0x5b4a44, dust: 0x8a7060, freq: .09 }));
    const p = rock.geometry.attributes.position, r = seeded(23), v = new V3();
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 14 && Math.abs(p.getY(i) + 2) < 10 && p.getZ(i) > 0) p.setZ(i, Math.min(p.getZ(i), 21));      // entaille du hangar
    rock.geometry.computeBoundingSphere(); extra.push(rock);
    const top = (x, z) => { let y = -99; for (let i = 0; i < p.count; i += 1) if (Math.abs(p.getX(i) - x) < 1.8 && Math.abs(p.getZ(i) - z) < 1.8) y = Math.max(y, p.getY(i)); return y; };
    putPart(h, n, hangarBay(18, 10.8, 15, C.MG, 7, SK.G), mtx(0, -2, 35));
    h.push(paint(box(30, 3.4, 9, 0, 6.6, 28), SK.G), paint(box(22, 2.4, 7, -2, 9.4, 27.5), SK.R), paint(box(30, 2.4, 9, 0, -10.6, 28), SK.D));
    windowRow(n, -13, 13, 6.7, 32.58, 30, .5, .7, 5, .6); windowRow(n, -12, 8, 9.5, 31.08, 22, .5, .6, 6, .6);
    greebleFace(h, -14, 14, 5, 8, 18, 4, mtx(0, 0, 32.5), .6);
    for (let i = 0; i < 15; i++) {                                     // baraquements accrochés à la roche
      const a = r() * TAU, d = 6 + r() * 17, x = Math.cos(a) * d, z = Math.sin(a) * d * .8 - 4, y = top(x, z), s = .8 + r() * .7;
      if (y < 4) continue;
      const q = { h: [], n: [] };
      if (r() < .4) putPart(q.h, q.n, habModule(6, 1.9, 60 + i, SK.R), mtx(0, .8, 0, 0, 0, Math.PI / 2));
      else { const hh = 3 + r() * 6; q.h.push(paint(box(4, hh, 4, 0, hh / 2 - 1.5, 0), [SK.G, SK.R, SK.D][i % 3]), paint(box(4.6, .5, 4.6, 0, hh - 1.4, 0), SK.D)); for (let k = 0; k < hh - 2; k += 1.2) for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const w = { h: [], n: [] }; windowRow(w.n, -1.7, 1.7, k, 2.05, 5, .4, .5, i * 9 + k * 3 + ry, .6); putPart([], q.n, w, mtx(0, 0, 0, 0, ry, 0)); } }
      putPart(h, n, q, mtx(x, y, z, 0, r() * 6, 0, s));
      if (i % 4 === 0) putPart(h, n, mastPart(12, i), mtx(x, y + 4, z));
    }
    for (let i = 0; i < 6; i++) {                                      // jetées
      const a = i / 6 * TAU + .3, c = Math.cos(a), s = Math.sin(a), y = 3 - i % 2 * 8;
      if (s > .8) continue;
      putPart(h, n, trussPart(26, 2, 8), mtx(c * 26, y, s * 26, 0, -a, 0));
      h.push(paint(box(5, 1, 7, c * 52, y, s * 52), SK.G), paint(ball(1, c * 52, y + 1, s * 52, 10, 8), SK.D));
      n.push(paint(ball(.5, c * 52, y + 2.2, s * 52), C.MG));
      for (let k = 1; k < 5; k++) n.push(paint(ball(.17, c * (28 + k * 5), y + 1.2, s * (28 + k * 5), 6, 5), SK.warm));
    }
    putPart(h, n, dishPart(6), mtx(-9, top(-9, 4) + 3, 4, .5, .4, .2));
    return { radius: 34, dock: v3(0, -2, 40) };
  }, [.55, .04, .35]),

  /* La Citadelle : flèche hexagonale du Consortium, blindée, symétrique, menaçante */
  citadelle: () => station((h, n, sh, sn) => {
    const hexa = (r0, y0, r1, y1, c) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 6).toNonIndexed(); g.computeVertexNormals(); return paint(g.translate(0, (y0 + y1) / 2, 0), c); };
    const RD = [2.2, .12, .07];
    h.push(hexa(2, -78, 11, -44, SK.G), hexa(11, -44, 17, -30, SK.D), hexa(18.5, -30, 18.5, -26, SK.G), hexa(15, -26, 15, 18, SK.D), hexa(17, 18, 17, 22, SK.G), hexa(14, 22, 11, 44, SK.D), hexa(12.6, 44, 12.6, 47, SK.G), hexa(9, 47, 1, 104, SK.G));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU, q = { h: [], n: [] };
      // face : colonnes de hublots, contreforts et blindages en écailles
      for (let k = 0; k < 9; k++) if (i) windowRow(q.n, -5.6, 5.6, -22 + k * 4.4, 13.06, 20, .3, .8, i * 31 + k, .5, 0, .25);
      for (let k = 0; k < 5; k++) windowRow(q.n, -4, 4, 25 + k * 3.6, 12.06 - (k * 3.6 + 3) * .118, 14, .3, .7, i * 17 + k + 90, .5, 0, .25);
      greebleFace(q.h, -6, 6, -24, 16, i ? 34 : 12, i + 70, mtx(0, 0, 13), .8);
      q.n.push(paint(box(.2, 36, .12, -6.4, -4, 13.05), RD.map(v => v * .5)));
      putPart(h, n, q, mtx(0, 0, 0, 0, a, 0));
      const b = a + Math.PI / 6, w = { h: [], n: [] };
      w.h.push(paint(plate([[-1.6, 13], [1.6, 13], [1.1, 24], [-1.1, 24]], 26, 0, .3).translate(0, -6, 0), SK.G));
      w.h.push(paint(tube([[.2, -46], [2.2, -18], [3.2, 0], [3.2, 10], [2.2, 22], [.12, 58]], 0, 0, 0, 6).rotateX(-Math.PI / 2).translate(0, -4, 27), SK.D));
      for (const y of [-14, -4, 6]) w.h.push(paint(box(4.4, 1.2, 8, 0, y, 25), SK.G));
      w.n.push(paint(ball(.45, 0, 55, 27), C.RD), paint(box(.18, 17, .16, 0, -4, 30.3), RD));
      putPart(h, n, w, mtx(0, 0, 0, 0, b, 0));
    }
    putPart(h, n, hangarBay(17, 11, 13, C.RD, 13, SK.G), mtx(0, -10, 26));
    h.push(paint(box(23, 4, 13, 0, -1.4, 18.5), SK.D), paint(plate([[-11, 14], [11, 14], [7, 30], [-7, 30]], 1.4, 1.4, .1), SK.G), paint(box(23, 3, 13, 0, -18, 18.5), SK.D));
    windowRow(n, -10, 10, -1.2, 25.06, 30, .4, .8, 8, .7, 0, .2);
    n.push(paint(new THREE.OctahedronGeometry(1.5, 0).scale(1, 2, 1).translate(0, 107, 0), C.RD));
    // couronne hexagonale blindée
    const beam = (R, w, hh, c) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; sh.push(paint(box(R * 1.0, hh, w, 0, 0, R * .866), c).rotateY(a)); } };
    beam(58, 7, 5, SK.G); beam(58, 4, 7, SK.D); beam(45, 2.4, 2, SK.D);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + Math.PI / 6, q = { h: [], n: [] };
      windowRow(q.n, -24, 24, .6, 53.8, 90, .3, .6, i * 5 + 3, .55, 0, .2); windowRow(q.n, -24, 24, -.9, 53.8, 90, .3, .5, i * 5 + 4, .4, 0, .2);
      q.n.push(paint(box(50, .16, .16, 0, 3.6, 52), RD));
      greebleFace(q.h, -25, 25, -2, 2, 40, i + 40, mtx(0, 2.5, 50.2, -Math.PI / 2), .9);
      putPart(q.h, q.n, trussPart(35, 2.2, 9), mtx(0, 0, 13, 0, -Math.PI / 2, 0));
      putPart(sh, sn, q, mtx(0, 0, 0, 0, a, 0));
      const c = a + Math.PI / 6, t = { h: [], n: [] };                  // tourelles d'angle
      t.h.push(paint(tubeY([[5.4, -5], [6, -3.6], [6, 3.6], [4.4, 5.4], [2, 6.4]], 0, 0, 58, 6), SK.G), paint(ball(2.6, 0, 6.6, 58, 14, 10), SK.D));
      for (const s of [-1, 1]) t.h.push(paint(bar([s, 7.2, 59], [s, 8.4, 68], .4), SK.D));
      t.n.push(paint(ball(.5, 0, 9.6, 58), C.RD));
      putPart(sh, sn, t, mtx(0, 0, 0, 0, c, 0));
    }
    return { radius: 26, dock: v3(0, -10, 30), spinY: 12 };
  }, [.6, .03, .1])
};

function freighterModel() {       // le « Bellérophon » : épine en treillis, six conteneurs, timonerie et trois tuyères
  const group = new THREE.Group(), h = [], n = [], r = seeded(12);
  h.push(paint(loft([{ z: -10, w: .5, h: .38, y: .1 }, { z: -9, w: 1.15, h: .85, y: .1 }, { z: -6.9, w: 1.65, h: 1.3, y: 0 }, { z: -5.2, w: 1.45, h: 1.25, y: 0 }, { z: -4.8, w: .95, h: .9, y: 0 }], 3), SK.W));
  h.push(paint(box(1.5, .5, 1.5, 0, 1.35, -6.5), SK.G), paint(plate([[-.95, -.9], [.95, -.9], [.8, .9], [-.8, .9]], .16, 1.68).translate(0, 0, -6.4), SK.W));
  n.push(paint(box(1.35, .16, .03, 0, 1.42, -7.27), [.5, 1.3, 1.6]), paint(box(.03, .14, 1.0, .77, 1.42, -6.5), [.4, 1.0, 1.3]), paint(box(.03, .14, 1.0, -.77, 1.42, -6.5), [.4, 1.0, 1.3]));
  putPart(h, n, trussPart(11.6, 1.05, 9), mtx(0, 0, -5, 0, -Math.PI / 2, 0));
  h.push(paint(tube([[.24, -5], [.26, -4.8], [.26, 6.4], [.24, 6.6]], 0, 0, 0, 14), SK.D));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = -2.9 + i * 3.55, x = s * 2.15, col = [SK.O, SK.W, SK.T][(i + (s > 0 ? 1 : 0)) % 3];
    h.push(paint(box(2.3, 2.3, 3.2, x, 0, z), col));
    for (const y of [-1, 1]) for (const q of [-1, 1]) h.push(paint(box(.18, .18, 3.34, x + q * 1.09, y * 1.09, z), SK.D));
    for (let k = 0; k < 7; k++) h.push(paint(box(2.36, 2.1, .09, x, 0, z - 1.32 + k * .44), col.map(v => v * .72)));
    h.push(paint(box(.95, .3, .5, s * .75, 0, z), SK.G));
    n.push(paint(box(.03, .10, .5, x + s * 1.19, .78, z + 1.1), [.35, 1.1, 1.3]));
  }
  h.push(paint(loft([{ z: 6.2, w: 1.0, h: .95, y: 0 }, { z: 6.7, w: 2.1, h: 1.45, y: 0 }, { z: 8.6, w: 2.2, h: 1.5, y: 0 }, { z: 9.4, w: 1.8, h: 1.2, y: 0 }], 3), SK.G));
  for (const [x, y, k] of [[-1.15, 0, 1], [1.15, 0, 1], [0, .25, .8]]) {
    h.push(paint(tube([[.32, 9.1], [.44, 9.5], [.70, 10.5], [.66, 10.52], [.38, 9.55], [.02, 9.4]].map(([a, z]) => [a * k, z]), x, y, 0, 22), SK.D));
    n.push(paint(tube([[.01, 9.62], [.40, 9.64], [.43, 9.8], [.01, 9.82]].map(([a, z]) => [a * k, z]), x, y, 0, 18), [2.6, 1.05, .22]));
  }
  for (const s of [-1, 1]) greebleFace(h, -1, 1, -.7, .7, 16, 5 + s, mtx(s * 2.12, 0, 7.65, 0, s * Math.PI / 2, 0), .6);
  putPart(h, n, mastPart(2.3, 5), mtx(.55, 1.5, 7.4, 0, 0, 0)); putPart(h, n, dishPart(.8), mtx(-.8, 1.9, 7.6, -.5, 0, .4));
  n.push(paint(ball(.09, 2.2, 0, 8.7, 8, 6), C.GN), paint(ball(.09, -2.2, 0, 8.7, 8, 6), C.RD));
  meshPair(group, h, n, [.02, .1, .08], 1.1, 0);
  castAll(group);
  return group;                  // nez vers -Z
}
function beaconModel(color) {    // bouée : fût, panneaux et couronne ; l'anneau lumineux se traverse
  const group = new THREE.Group(), spin = new THREE.Group(), h = [], n = [];
  h.push(paint(tubeY([[.18, -1.9], [.42, -1.7], [.50, -1.0], [.50, 1.0], [.42, 1.4], [.18, 1.7]], 0, 0, 0, 18), SK.G), paint(tubeY([[.52, -.5], [.60, -.42], [.60, .42], [.52, .5]], 0, 0, 0, 18), SK.O));
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4; h.push(paint(bar([Math.cos(a) * .5, 0, Math.sin(a) * .5], [Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5], .05), SK.D), paint(box(.9, .04, .7, 0, 0, 0).translate(1.7, 0, 0).rotateY(-a), SK.S || SK.D)); }
  h.push(paint(bar([0, 1.6, 0], [0, 2.7, 0], .035), SK.D));
  n.push(paint(ball(.12, 0, 2.75, 0, 10, 8), color), paint(tubeY([[.505, .62], [.53, .66], [.53, .82], [.505, .86]], 0, 0, 0, 18), color), paint(tubeY([[.505, -.86], [.53, -.82], [.53, -.66], [.505, -.62]], 0, 0, 0, 18), color));
  meshPair(group, h, n, [.05, .1, .12], 0, 0);
  const soft = color.map(v => v * .75), rg = [];
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; rg.push(paint(new THREE.TorusGeometry(5, i % 6 ? .05 : .13, 6, 5, TAU / 24 * .74).rotateZ(a), soft)); }
  rg.push(paint(new THREE.TorusGeometry(6.2, .022, 5, 72), soft).rotateY(Math.PI / 2));
  for (let i = 0; i < 4; i++) rg.push(paint(new THREE.OctahedronGeometry(.16, 0).scale(1, 1, 2.4).rotateY(Math.PI / 2).translate(Math.cos(i * TAU / 4) * 5.45, Math.sin(i * TAU / 4) * 5.45, 0), soft));
  spin.add(new THREE.Mesh(mergeGeometries(rg.map(g => g.index ? g.toNonIndexed() : g)), neonMaterial()));
  group.add(spin);
  const glow = new THREE.Mesh(quadGeo, glowMaterial('#' + new THREE.Color(color[0] / 3, color[1] / 3, color[2] / 3).getHexString(), .28));
  glow.scale.setScalar(9);
  group.add(glow);
  return { group, spin };
}
function crateModel() {          // conteneur de fret : cadre acier, parois nervurées, coins de levage, étiquette éclairée
  const group = new THREE.Group(), h = [paint(box(1.04, 1.04, 1.04, 0, 0, 0), SK.O)], n = [];
  for (const a of [-.53, .53]) for (const b of [-.53, .53]) h.push(paint(box(1.16, .11, .11, 0, a, b), SK.G), paint(box(.11, 1.16, .11, a, 0, b), SK.G), paint(box(.11, .11, 1.16, a, b, 0), SK.G));
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) h.push(paint(box(.18, .18, .18, a * .52, b * .52, c * .52), SK.D));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) h.push(paint(box(.05, .88, .07, -.36 + i * .18, 0, s * .525), SK.O.map(v => v * .72)), paint(box(.07, .88, .05, s * .525, 0, -.36 + i * .18), SK.O.map(v => v * .72)));
    h.push(paint(box(.42, .22, .04, 0, .14, s * .56), SK.D), paint(box(.04, .22, .42, s * .56, .14, 0), SK.D));
    n.push(paint(box(.30, .05, .012, 0, .17, s * .585), [1.9, .85, .16]), paint(box(.012, .05, .30, s * .585, .17, 0), [1.9, .85, .16]));
  }
  h.push(paint(box(.5, .06, .5, 0, .55, 0), SK.D));
  meshPair(group, h, n, [.05, .06, .08], .8, 0);
  castAll(group);
  return group;
}
function podModel(color = C.CY) { // capsule de survie : bouclier thermique, hublots, propulseurs, feu à éclats
  const group = new THREE.Group(), h = [], n = [];
  h.push(paint(tubeY([[.05, -1.75], [.62, -1.62], [.95, -1.30], [1.0, -1.12], [.94, -1.05]], 0, 0, 0, 26), SK.D), paint(tubeY([[.92, -1.08], [.90, -.85], [.80, .45], [.62, 1.05], [.38, 1.35], [.30, 1.38]], 0, 0, 0, 26), SK.W), paint(tubeY([[.84, -.25], [.90, -.2], [.88, .1], [.83, .14]], 0, 0, 0, 26), SK.O), paint(tubeY([[.30, 1.36], [.32, 1.55], [.24, 1.62], [.02, 1.63]], 0, 0, 0, 20), SK.D));
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + .4, c = Math.cos(a), s = Math.sin(a);
    h.push(paint(ball(.17, c * .76, .52, s * .76, 12, 8).scale(1, 1, 1), SK.G), paint(box(.22, .3, .22, 0, 0, 0).translate(.96, -.72, 0).rotateY(-a - .8), SK.G));
    n.push(paint(ball(.12, c * .85, .53, s * .85, 12, 8), color.map(v => v * .55)));
  }
  h.push(paint(bar([0, 1.6, 0], [.1, 2.2, 0], .02), SK.D));
  n.push(paint(ball(.09, .1, 2.24, 0, 8, 6), color));
  meshPair(group, h, n, [.05, .1, .12], 1, 0);
  castAll(group);
  return group;
}
function derelictModel(grounded = false) {       // l'épave du « Nomade » : coque rompue, membrures à nu, tôles arrachées
  const group = new THREE.Group(), h = [], n = [], r = seeded(77);
  const ribs = (z0, z1, k, y, w, hh, col) => { for (let i = 0; i < k; i++) h.push(paint(new THREE.TorusGeometry(1, .06, 6, 22, TAU * (.62 + r() * .3)).rotateZ(r() * 6).scale(w, hh, 1).translate(0, y + i * .02, lerp(z0, z1, i / (k - 1))), col)); };
  h.push(paint(loft([{ z: -11.4, w: .35, h: .28, y: 0 }, { z: -9.6, w: 1.4, h: .95, y: 0 }, { z: -7, w: 2.4, h: 1.65, y: 0 }, { z: -3.4, w: 2.35, h: 1.65, y: .1 }, { z: -2.2, w: 2.0, h: 1.4, y: .15 }], 3), SK.G), paint(loft([{ z: -9.2, w: .62, h: .4, y: .95 }, { z: -8, w: .95, h: .55, y: 1.25 }, { z: -6.2, w: .7, h: .4, y: 1.45 }], 3), [.012, .014, .018]));
  h.push(paint(loft([{ z: 2.6, w: 1.9, h: 1.35, y: -.9 }, { z: 4, w: 2.3, h: 1.7, y: -1.15 }, { z: 7, w: 2.25, h: 1.65, y: -1.5 }, { z: 8.6, w: 1.6, h: 1.2, y: -1.8 }], 3), SK.G));
  ribs(-2.2, .6, 5, .1, 2.05, 1.42, SK.D); ribs(1.0, 2.6, 4, -.7, 2.0, 1.4, SK.D);
  for (let i = 0; i < 7; i++) { const a = r() * TAU; h.push(paint(bar([Math.cos(a) * 1.7, Math.sin(a) * 1.2, -2.6], [Math.cos(a) * 1.8 + r() - .5, Math.sin(a) * 1.2 - .3, -.6 + r() * 1.6], .05 + r() * .05), SK.D)); }
  for (const s of [-1, 1]) {
    h.push(paint(plate([[s * 2, -6.4], [s * 8.4, -3.2], [s * 8.8, -2.5], [s * 7.4, -1], [s * 5.4, -1.7], [s * 2, -2.2]].sort(() => 0), .26, -.2, .05), SK.W), paint(plate([[s * 3, -5.6], [s * 7.6, -3.3], [s * 7.2, -2.8], [s * 3, -4.8]], .08, .02, .02), SK.R));
    h.push(paint(tube([[.5, 8.4], [.72, 9.0], [.95, 10.1], [.88, 10.1], [.6, 9.0], [.02, 8.8]], s * .95, -1.8, 0, 22), SK.D));
    greebleFace(h, -2.4, 2.2, -.8, .8, 22, 30 + s, mtx(s * 2.35, 0, -5.2, 0, s * Math.PI / 2, 0), .8); greebleFace(h, -2, 2, -.8, .8, 20, 40 + s, mtx(s * 2.2, -1.3, 5.6, 0, s * Math.PI / 2, 0), .8);
  }
  for (let i = 0; i < 54; i++) { const k = .25 + r() * .9; h.push(paint(plate([[-k, -k * .5], [k * .7, -k * .7], [k, k * .3], [-k * .3, k * .8]], .05, 0, .01), r() < .55 ? SK.G : r() < .5 ? SK.D : SK.W).rotateX(grounded ? Math.PI / 2 + (r() - .5) * .7 : r() * 6).rotateY(r() * 6).translate((r() - .5) * (grounded ? 24 : 16), grounded ? -1.0 + r() * .25 : (r() - .5) * 8, (r() - .4) * (grounded ? 20 : 9))); }          // au sol, les tôles sont retombées
  for (let i = 0; i < 9; i++) n.push(paint(box(.04, .13, .26, 2.42, .42, -7 + i * .42), i % 4 ? [.05, .012, .01] : [1.6, .25, .06]));
  for (let i = 0; i < 4; i++) n.push(paint(ball(.05, (r() - .5) * 2.4, (r() - .5) * 2, -2 + r() * 1.2, 6, 4), [2.4, 1.0, .25]));
  meshPair(group, h, n, [.05, .015, .03], .8, 0);
  castAll(group);
  return group;
}
