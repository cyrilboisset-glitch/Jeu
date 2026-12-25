/* ============================================================ « Le Rocher » : votre base, creusée dans un astéroïde */
STATIONS.push({ id: 'base', name: 'Le Rocher', faction: 'libre', desc: 'Votre base, creusée dans un astéroïde', model: 'base', pos: orbit(9500, 205, 500), hidden: () => !G?.base });
MARKET.base = {};
STATION_MODELS.base = () => {
  const mods = {};
  const model = station((h, n, sh, sn, extra) => {
    const rock = new THREE.Mesh(rockGeometry(30, 3, { craters: 10, shape: .5, flat: .74 }).scale(31, 31, 31), rockMaterial({ color: 0x57504e, dust: 0x8d8478, freq: .1 }));
    const p = rock.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.min(p.getZ(i), Math.abs(p.getX(i)) < 17 && Math.abs(p.getY(i)) < 12 ? 16 : 24));
    extra.push(rock);
    putPart(h, n, hangarBay(18, 12, 15, C.OR, 31), mtx(0, -3, 31));
    h.push(paint(box(32, 5, 13, 0, 8.6, 24), SK.G), paint(box(22, 3, 10, -3, 12.4, 23), SK.W), paint(box(30, 2.4, 13, 0, -12, 24), SK.D));
    windowRow(n, -14, 14, 9.4, 30.58, 34, .5, .8, 5, .65); windowRow(n, -14, 14, 7.9, 30.58, 34, .5, .6, 6, .5); windowRow(n, -12, 6, 12.6, 28.08, 24, .5, .9, 7, .9, 0, .1);
    greebleFace(h, -14, 14, 6.6, 11, 16, 4, mtx(0, 0, 30.5), .6);
    putPart(h, n, habModule(17, 4, 8, SK.O), mtx(-13, 23, 0)); putPart(h, n, mastPart(18, 7), mtx(-13, 33, 0)); putPart(h, n, dishPart(4), mtx(-4, 24, 8, .7, .3, 0));
    return { radius: 34, dock: v3(0, -3, 37), spinAxis: 'y' };
  }, [.5, .25, .1]);
  const add = (id, build) => {
    const group = new THREE.Group(), h = [], n = [];
    build(h, n);
    meshPair(group, h, n, [.08, .06, .04], .18, 0);
    group.visible = false;
    model.group.add(group);
    mods[id] = group;
  };
  add('mine', (h, n) => {
    for (const [x, y, a] of [[29, 4, .2], [26, -10, -.5], [-30, -6, 2.9]]) {
      const s = Math.sign(x);
      putPart(h, n, trussPart(14, 3, 5), mtx(x * .7, y * .7, 3, 0, s < 0 ? Math.PI : 0, s < 0 ? -a + Math.PI : a));
      h.push(paint(box(6, 6, 7, x * 1.18, y * 1.18, 4), SK.G), paint(tubeY([[3.6, 0], [3.8, 1], [2.8, 3], [2.6, 5], [1.6, 7], [1.4, 9], [.1, 11]], 0, 0, 0, 10).rotateZ(a - Math.PI / 2).translate(x * 1.26, y * 1.26, 4), SK.O));
      n.push(paint(ball(.5, x * 1.18, y * 1.18 + 3.4, 4), C.OR), paint(box(3, .2, .1, x * 1.18, y * 1.18, 7.55), C.OR));
    }
  });
  add('jardin', (h, n) => {                                            // serre sous dôme
    h.push(paint(tubeY([[9, -2], [11, -1], [11, 1.2], [10.3, 1.8]], 14, 21, -4, 36), SK.W));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = []; for (let k = 0; k <= 6; k++) { const e = k / 6 * Math.PI / 2; q.push([14 + Math.cos(a) * Math.cos(e) * 10.2, 22.6 + Math.sin(e) * 7, -4 + Math.sin(a) * Math.cos(e) * 10.2]); } for (let k = 0; k < 6; k++) h.push(paint(bar(q[k], q[k + 1], .13), SK.G)); }
    h.push(paint(hoop(8.8, .13, 0, 0, 0, 36).rotateX(Math.PI / 2).translate(14, 26.1, -4), SK.G));
    const r = seeded(4);
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 8.6, s = .8 + r() * 1.3; h.push(paint(new THREE.IcosahedronGeometry(s, 1).scale(1, .8 + r() * .5, 1).translate(14 + Math.cos(a) * d, 23 + s * .4, -4 + Math.sin(a) * d), [[.03, .16, .045], [.05, .22, .05], [.10, .19, .03]][i % 3])); }
    for (let i = 0; i < 6; i++) n.push(paint(ball(.28, 14 + Math.cos(i) * 5, 25.6, -4 + Math.sin(i) * 5, 8, 6), [2, 1.6, 1.9]));
  });
  add('raffinerie', (h, n) => {
    for (let i = 0; i < 3; i++) {
      const x = -28 - i * 7;
      putPart(h, n, tankPart(3, 12, [SK.W, SK.O, SK.W][i]), mtx(x, 10, 2));
      h.push(paint(bar([x, 6, 2], [x + 7, 6, 2], .5), SK.D), paint(bar([x, 14, 2], [x + 7, 14, 2], .5), SK.G));
      n.push(paint(ball(.4, x, 19.2, 2), C.RD), paint(box(1.6, .2, .1, x, 12, 5.05), C.OR));
    }
  });
  add('quartiers', (h, n) => {
    const p = { h: [], n: [] };
    habRing(p.h, p.n, 15, 5.4, 4.6, 340, SK.T, [.05, .8, 1.05], .75);
    putPart(h, n, p, mtx(0, -26, 2));
    h.push(paint(bar([0, -14, 2], [0, -28, 2], 2.6), SK.G));
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; h.push(paint(bar([0, -26, 2], [Math.cos(a) * 13, -26, 2 + Math.sin(a) * 13], .7), SK.D)); }
  });
  add('forge', (h, n) => {
    h.push(paint(box(15, 9, 13, 30, 14, 8), SK.G), paint(box(16, 1.4, 14, 30, 19, 8), SK.O), paint(bar([18, 8, 6], [28, 13, 8], 1.4), SK.D));
    greebleFace(h, -7, 7, -4, 4, 26, 5, mtx(30, 14, 14.5), .7);
    h.push(paint(tubeY([[1.9, 0], [1.9, 7], [2.3, 7.4], [2.3, 8.4], [1.6, 8]], 35, 19, 5, 20), SK.W));
    for (let i = 0; i < 4; i++) n.push(paint(box(1.6, 2.6, .1, 25 + i * 3.2, 12, 14.62), [1.6, .42, .05]));
    n.push(paint(new THREE.CircleGeometry(1.5, 18).rotateX(-Math.PI / 2).translate(35, 26.6, 5), [2.6, .75, .1]));
  });
  add('entrepot', (h, n) => {
    for (let i = 0; i < 12; i++) {
      const x = -20 + i % 4 * 6, y = -18 - Math.floor(i / 4) * 5.4;
      h.push(paint(box(5.4, 4.8, 9, x, y, 19), [SK.O, SK.T, SK.W, SK.R, SK.G][i * 7 % 5]));
      for (let k = 0; k < 4; k++) h.push(paint(box(.3, 4.2, .3, x - 1.8 + k * 1.2, y, 23.5), SK.D));
      n.push(paint(box(.6, .3, .1, x + 1.9, y + 1.7, 23.55), i % 2 ? C.CY : C.OR));
    }
    putPart(h, n, trussPart(28, 2, 8), mtx(-25, -14.5, 25, 0, 0, 0));
  });
  add('balise', (h, n) => {
    putPart(h, n, trussPart(30, 2, 9), mtx(12, 24, 6, 0, -.08, 1.29));
    h.push(paint(hoop(7, .5, 20, 52, 8, 48), SK.G)); n.push(paint(hoop(7, .16, 20, 52, 8.5, 64), C.MG), paint(hoop(4.4, .14, 20, 52, 8, 48), C.CY), paint(ball(1, 20, 52, 8), C.WH));
  });
  return { ...model, mods };
};
