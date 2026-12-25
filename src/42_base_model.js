/* ============================================================ « Le Rocher » : votre base, creusée dans un astéroïde */
STATIONS.push({ id: 'base', name: 'Le Rocher', faction: 'libre', desc: 'Votre base, creusée dans un astéroïde', model: 'base', pos: orbit(9500, 205, 500), hidden: () => !G?.base });
MARKET.base = {};
STATION_MODELS.base = () => {
  const mods = {};
  const model = station((h, n) => {
    const rock = new THREE.IcosahedronGeometry(30, 3), p = rock.attributes.position, v = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + .2 * Math.sin(v.x * .19 + 2) * Math.cos(v.z * .16) + .11 * Math.sin(v.y * .41 + v.x * .23) + .06 * Math.sin(v.z * .77);
      v.multiplyScalar(k); v.y *= .72; v.z = Math.min(v.z, 17);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    rock.computeVertexNormals();
    h.push(paint(rock, [.11, .085, .08]));
    h.push(paint(box(30, 18, 3, 0, 0, 17.5), C.H2), paint(box(20, 1.2, 16, 0, -9.6, 25), C.H1), paint(box(34, 2, 2, 0, 10, 18), C.HR));
    h.push(paint(new THREE.CylinderGeometry(3, 4, 26, 10).translate(-13, 22, 0), C.H1), paint(bar([-13, 35, 0], [-13, 46, 0], .5), C.H2));
    n.push(paint(box(15, 9, .3, 0, -2, 19.2), [.05, .3, .6]), paint(ball(1, -13, 46.6, 0), C.RD));
    for (let i = 0; i < 16; i++) n.push(paint(box(1.1, .5, .2, -13.5 + i % 8 * 3.85, i < 8 ? 6.5 : 4.6, 19.15), i % 5 ? C.OR : C.CY));
    for (let y = 14; y < 34; y += 4) n.push(paint(hoop(3.9, .12, 0, 0, 0, 24).rotateX(Math.PI / 2).translate(-13, y, 0), C.CY));
    dockFrame(n, 0, -2, 20, 9, 6.5, C.OR);
    return { radius: 34, dock: v3(0, -3, 37), spinAxis: 'y' };
  }, [.5, .25, .1]);
  const add = (id, build) => {
    const group = new THREE.Group(), h = [], n = [];
    build(h, n);
    meshPair(group, h, n, [.4, .3, .2], .34, .2);
    group.visible = false;
    model.group.add(group);
    mods[id] = group;
  };
  add('mine', (h, n) => {
    for (const [x, y, a] of [[29, 4, .2], [26, -10, -.5], [-30, -6, 2.9]]) {
      h.push(paint(bar([x * .7, y * .7, 0], [x * 1.25, y * 1.25, 4], 1.6), C.H2), paint(new THREE.ConeGeometry(3.4, 9, 8).rotateZ(a - Math.PI / 2).translate(x * 1.35, y * 1.35, 4), C.HR));
      n.push(paint(ball(.9, x * 1.52, y * 1.52, 4), C.OR));
    }
  });
  add('jardin', (h, n) => {
    h.push(paint(new THREE.CylinderGeometry(10.5, 11, 2, 18).translate(14, 20, -4), C.H1));
    n.push(paint(new THREE.IcosahedronGeometry(9, 1).scale(1, .55, 1).translate(14, 22, -4), [.03, .3, .12]));
    for (let i = 0; i < 7; i++) n.push(paint(ball(.9, 14 + Math.cos(i) * 5, 23, -4 + Math.sin(i * 2) * 5), C.GN));
  });
  add('raffinerie', (h, n) => {
    for (let i = 0; i < 3; i++) {
      const x = -28 - i * 7;
      h.push(paint(new THREE.CylinderGeometry(3, 3, 17, 12).translate(x, 10, 2), i % 2 ? C.HR : C.H2), paint(bar([x, 10, 2], [x + 7, 10, 2], .7), C.H1));
      n.push(paint(hoop(3.1, .18, 0, 0, 0, 20).rotateX(Math.PI / 2).translate(x, 15, 2), C.OR), paint(ball(.7, x, 19.4, 2), C.RD));
    }
  });
  add('quartiers', (h, n) => {
    h.push(paint(new THREE.TorusGeometry(15, 3, 8, 28).rotateX(Math.PI / 2).translate(0, -25, 2), C.H1), paint(bar([0, -16, 2], [0, -25, 2], 3), C.H2));
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; n.push(paint(box(1.3, .7, .3, 0, 0, 0).rotateY(a).translate(Math.sin(a) * 18.1, -25, 2 + Math.cos(a) * 18.1), C.CY)); }
  });
  add('forge', (h, n) => {
    h.push(paint(box(15, 9, 13, 30, 14, 8), C.H2), paint(box(16, 1.4, 14, 30, 19, 8), C.HR), paint(bar([18, 8, 6], [28, 13, 8], 1.4), C.H1));
    n.push(paint(box(9, 4, .2, 30, 13, 14.6), [.9, .28, .04]), paint(box(1.2, 4, 1.2, 36, 22, 4), C.OR));
  });
  add('entrepot', (h, n) => {
    for (let i = 0; i < 12; i++) { const x = -20 + i % 4 * 6, y = -18 - Math.floor(i / 4) * 5.4; h.push(paint(box(5, 4.6, 8, x, y, 19), [C.HR, C.H1, C.H2][i % 3])); n.push(paint(box(3, .25, .1, x, y + 1.3, 23.1), i % 2 ? C.CY : C.OR)); }
  });
  add('balise', (h, n) => {
    h.push(paint(bar([12, 24, 6], [20, 52, 8], .7), C.H2));
    n.push(paint(hoop(7, .3, 20, 52, 8, 48), C.MG), paint(hoop(4.4, .2, 20, 52, 8, 40), C.CY), paint(ball(1.4, 20, 52, 8), C.WH));
  });
  return { ...model, mods };
};
