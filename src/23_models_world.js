/* ============================================================ Stations, convoi, balises et objets */
function windowsOnCylinder(list, radius, y0, y1, count, color, seed) {
  const r = seeded(seed);
  for (let i = 0; i < count; i++) {
    const a = r() * TAU, y = lerp(y0, y1, Math.floor(r() * 14) / 13);
    list.push(paint(box(.9, .45, .25, 0, 0, 0), color).rotateY(a).translate(Math.sin(a) * radius, y, Math.cos(a) * radius));
  }
}
function dockFrame(n, x, y, z, w, h, color) {
  const c = [[-w, -h], [w, -h], [w, h], [-w, h]];
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4];
    n.push(paint(bar([x + a[0], y + a[1], z], [x + b[0], y + b[1], z], .28), color));
  }
  for (let i = 1; i < 6; i++) for (const s of [-1, 1]) n.push(paint(ball(.32, x + s * w * .7, y - h - .3, z + i * 3.2, 6, 5), color));
}
function station(build, rim) {
  const group = new THREE.Group(), h = [], n = [];
  const spin = new THREE.Group(), sh = [], sn = [];
  const info = build(h, n, sh, sn);
  meshPair(group, h, n, rim, .34, .2);             // grandes plaques et rangées de hublots
  if (sh.length) { meshPair(spin, sh, sn, rim, .34, .2); group.add(spin); }
  return { group, spin, ...info };
}

const STATION_MODELS = {
  port: () => station((h, n, sh, sn) => {
    h.push(paint(new THREE.CylinderGeometry(9, 12, 44, 16), C.H2), paint(new THREE.CylinderGeometry(2, 9, 12, 16).translate(0, 28, 0), C.H1),
           paint(new THREE.CylinderGeometry(12, 4, 14, 16).translate(0, -29, 0), C.H1), paint(hoop(11, 1.4, 0, 0, 0, 40).rotateX(Math.PI / 2).translate(0, 10, 0), C.HR));
    windowsOnCylinder(n, 11.2, -16, 18, 90, [2.6, 1.7, .5], 5);
    windowsOnCylinder(n, 10.6, -4, 20, 30, C.CY, 9);
    h.push(paint(bar([0, 34, 0], [0, 52, 0], .5), C.H2), paint(bar([0, 44, 0], [6, 48, 0], .25), C.H2));
    n.push(paint(ball(.9, 0, 52.5, 0), C.RD), paint(ball(.6, 6, 48, 0), C.RD));
    for (const s of [-1, 1]) {
      h.push(paint(bar([0, -26, 0], [s * 46, -26, 0], .7), C.H2));
      for (let i = 0; i < 3; i++) {
        h.push(paint(box(9, .4, 16, s * (18 + i * 11), -26, 0), C.H3));
        n.push(paint(box(8.6, .5, .25, s * (18 + i * 11), -26, 8.1), C.CY), paint(box(8.6, .5, .25, s * (18 + i * 11), -26, -8.1), C.CY));
      }
    }
    h.push(paint(box(18, 12, 10, 0, -2, 14), C.H1));
    n.push(paint(box(13, 7, .3, 0, -2, 19.2), [.04, .35, .5]));
    dockFrame(n, 0, -2, 19.6, 8, 5, C.CY);
    sh.push(paint(new THREE.TorusGeometry(48, 3.4, 10, 80).rotateX(Math.PI / 2), C.H2), paint(new THREE.TorusGeometry(52, .9, 6, 80).rotateX(Math.PI / 2), C.HR));
    sn.push(paint(new THREE.TorusGeometry(48, .22, 4, 120).rotateX(Math.PI / 2).translate(0, 3.5, 0), C.CY), paint(new THREE.TorusGeometry(52.9, .2, 4, 120).rotateX(Math.PI / 2), C.MG));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      sh.push(paint(bar([Math.cos(a) * 11, 0, Math.sin(a) * 11], [Math.cos(a) * 46, 0, Math.sin(a) * 46], 1.1), C.H1));
      sh.push(paint(box(9, 9, 9, 0, 0, 0), C.H1).rotateY(-a).translate(Math.cos(a) * 48, 0, Math.sin(a) * 48));
    }
    for (let i = 0; i < 96; i++) {
      const a = i / 96 * TAU;
      if (i % 4) sn.push(paint(box(.3, .8, 1.4, 0, 0, 0), i % 3 ? [2.6, 1.7, .5] : C.WH).rotateY(-a).translate(Math.cos(a) * 44.6, 0, Math.sin(a) * 44.6));
    }
    return { radius: 16, dock: v3(0, -2, 24) };
  }, [.05, .35, .6]),

  forge: () => station((h, n) => {
    h.push(paint(box(46, 18, 28, 0, 0, 0), C.H1), paint(box(20, 30, 20, -16, 6, -2), C.H2), paint(box(30, 8, 36, 4, -12, 0), C.H3),
           paint(box(14, 12, 14, 18, 14, -4), C.HR));
    for (let i = 0; i < 4; i++) {
      const x = -6 + i * 9;
      h.push(paint(new THREE.CylinderGeometry(2.6, 3.2, 26, 10).translate(x, 20, -8), C.H2), paint(hoop(3, .6, 0, 0, 0, 20).rotateX(Math.PI / 2).translate(x, 32, -8), C.H3));
      n.push(paint(new THREE.CylinderGeometry(2.1, 2.1, .6, 12).translate(x, 33.2, -8), C.OR), paint(hoop(3.1, .15, 0, 0, 0, 20).rotateX(Math.PI / 2).translate(x, 26, -8), C.RD));
    }
    for (const s of [-1, 1]) {
      h.push(paint(bar([s * 23, 0, 0], [s * 40, 14, 0], 1), C.H2), paint(bar([s * 40, 14, 0], [s * 40, -8, 8], .6), C.H2), paint(box(6, 4, 6, s * 40, -10, 8), C.HR));
      n.push(paint(bar([s * 23, -9, 14.2], [s * 23, 9, 14.2], .25), C.OR), paint(ball(1, s * 40, 15, 0), C.OR));
    }
    const r = seeded(17);
    for (let i = 0; i < 70; i++) n.push(paint(box(1.3, .6, .2, -22 + r() * 44, -7 + Math.floor(r() * 6) * 2.6, 14.15), r() < .7 ? C.OR : C.RD));
    n.push(paint(box(12, 7, .3, 4, -2, 14.3), [1.2, .35, .02]));
    dockFrame(n, 4, -2, 14.8, 7.5, 5, C.OR);
    return { radius: 26, dock: v3(4, -2, 20) };
  }, [.7, .22, .02]),

  relais: () => station((h, n, sh, sn) => {
    h.push(paint(bar([-46, 0, 0], [46, 0, 0], 1.2), C.H2), paint(bar([-46, 5, 0], [46, 5, 0], .5), C.H1));
    for (let x = -46; x < 46; x += 6) h.push(paint(bar([x, 0, 0], [x + 3, 5, 0], .3), C.H1), paint(bar([x + 3, 5, 0], [x + 6, 0, 0], .3), C.H1));
    h.push(paint(new THREE.CylinderGeometry(7, 7, 18, 14).rotateZ(Math.PI / 2), C.H2), paint(box(10, 8, 12, 0, -7, 3), C.H1));
    windowsOnCylinder(n, 4, -9, -4, 26, C.CY, 3);
    for (const x of [-44, 44]) {
      const dish = new THREE.LatheGeometry([[0, 0], [5, 1], [9, 3.6], [11, 6.4]].map(([a, b]) => new THREE.Vector2(a, b)), 24);
      h.push(paint(dish.translate(x, 6, 0), C.H2), paint(bar([x, 0, 0], [x, 14, 0], .35), C.H1));
      n.push(paint(ball(.7, x, 14.4, 0), C.CY), paint(hoop(11, .14, 0, 0, 0, 48).rotateX(Math.PI / 2).translate(x, 12.4, 0), C.CY));
    }
    n.push(paint(box(7, 4.5, .3, 0, -7, 9.2), [.05, .3, .6]));
    dockFrame(n, 0, -7, 9.5, 5, 3.4, C.CY);
    for (const x of [-26, 26]) for (const s of [-1, 1]) { h.push(paint(box(10, .3, 14, x, 2, s * 9), C.H3)); n.push(paint(box(9.6, .4, .2, x, 2, s * 16.1), C.CY)); }
    sh.push(paint(new THREE.TorusGeometry(13, 1.1, 8, 40).rotateY(Math.PI / 2), C.H2));
    sn.push(paint(new THREE.TorusGeometry(14.2, .14, 4, 80).rotateY(Math.PI / 2), C.CY));
    return { radius: 14, dock: v3(0, -7, 15), spinAxis: 'x' };
  }, [.1, .4, .7]),

  repaire: () => station((h, n) => {
    const rock = new THREE.IcosahedronGeometry(34, 4), p = rock.attributes.position, v = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + .2 * Math.sin(v.x * .13 + v.y * .09) * Math.cos(v.z * .17) + .1 * Math.sin(v.y * .31 + v.z * .23) + .05 * Math.sin(v.x * .7);
      p.setXYZ(i, v.x * k, v.y * k * .82, v.z * k);
    }
    rock.computeVertexNormals();
    h.push(paint(rock, [.16, .11, .1]));
    h.push(paint(box(24, 14, 12, 0, -2, 28), C.H3), paint(box(30, 3, 8, 0, 7, 28), C.HR));
    n.push(paint(box(15, 8, .3, 0, -2, 34.2), [.5, .02, .3]));
    dockFrame(n, 0, -2, 34.6, 9, 5.4, C.MG);
    const r = seeded(23);
    for (let i = 0; i < 90; i++) {
      v.set(r() - .5, (r() - .5) * .7, r() - .5).normalize().multiplyScalar(33 + r() * 5);
      v.y *= .82;
      n.push(paint(ball(.35 + r() * .5, v.x, v.y, v.z, 6, 5), r() < .55 ? C.MG : C.OR));
    }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      h.push(paint(bar([Math.cos(a) * 30, 0, Math.sin(a) * 30], [Math.cos(a) * 50, 6, Math.sin(a) * 50], .8), C.H2));
      n.push(paint(ball(1.1, Math.cos(a) * 50, 6, Math.sin(a) * 50), C.MG));
    }
    return { radius: 34, dock: v3(0, -2, 40) };
  }, [.55, .04, .35]),

  citadelle: () => station((h, n, sh, sn) => {
    h.push(paint(new THREE.CylinderGeometry(14, 20, 60, 6), C.H1), paint(new THREE.CylinderGeometry(0, 14, 60, 6).translate(0, 60, 0), C.H2),
           paint(new THREE.CylinderGeometry(20, 0, 46, 6).translate(0, -53, 0), C.H2));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + Math.PI / 6;
      h.push(paint(new THREE.ConeGeometry(3, 56, 4).translate(Math.sin(a) * 28, 12, Math.cos(a) * 28), C.H3),
             paint(bar([Math.sin(a) * 16, -8, Math.cos(a) * 16], [Math.sin(a) * 28, -8, Math.cos(a) * 28], 1.4), C.H2));
      n.push(paint(bar([Math.sin(a) * 15, -28, Math.cos(a) * 15], [Math.sin(a) * 12.5, 28, Math.cos(a) * 12.5], .35), C.RD), paint(ball(1, Math.sin(a) * 28, 41, Math.cos(a) * 28), C.RD));
    }
    windowsOnCylinder(n, 16.5, -24, 24, 130, C.WH, 31);
    h.push(paint(box(20, 14, 12, 0, -10, 19), C.H3));
    n.push(paint(box(13, 8, .3, 0, -10, 25.2), [.6, .02, .06]));
    dockFrame(n, 0, -10, 25.6, 8, 5.4, C.RD);
    sh.push(paint(new THREE.TorusGeometry(56, 2.6, 6, 6).rotateX(Math.PI / 2), C.H2), paint(new THREE.TorusGeometry(44, 1.2, 6, 6).rotateX(Math.PI / 2), C.H1));
    sn.push(paint(new THREE.TorusGeometry(56, .3, 4, 6).rotateX(Math.PI / 2).translate(0, 2.8, 0), C.RD), paint(new THREE.TorusGeometry(44, .2, 4, 6).rotateX(Math.PI / 2).translate(0, 1.4, 0), C.MG));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; sh.push(paint(bar([Math.cos(a) * 14, 0, Math.sin(a) * 14], [Math.cos(a) * 56, 0, Math.sin(a) * 56], .7), C.H1)); }
    return { radius: 26, dock: v3(0, -10, 30) };
  }, [.6, .03, .1])
};

function freighterModel() {       // le « Bellérophon »
  const group = new THREE.Group(), h = [], n = [];
  h.push(paint(loft([{ z: -9, w: .6, h: .5, y: 0 }, { z: -6.5, w: 1.6, h: 1.3, y: 0 }, { z: -4.5, w: .8, h: .8, y: 0 }, { z: 6, w: .8, h: .8, y: 0 }, { z: 7.5, w: 1.8, h: 1.4, y: 0 }, { z: 9, w: 1.4, h: 1.1, y: 0 }]), C.H2));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      h.push(paint(box(2.2, 2.2, 3.1, s * 2.1, 0, -2.6 + i * 3.4), i === 1 ? C.HR : C.H1));
      n.push(paint(box(.08, .25, 2.4, s * 3.23, .5, -2.6 + i * 3.4), C.CY));
    }
    n.push(paint(ball(.55, s * .7, 0, 9.3), C.OR), paint(box(.06, .3, 1.4, s * 1.3, .5, -6.6), C.CY), paint(ball(.2, s * 3.3, 0, 6), C.RD));
  }
  h.push(paint(box(.3, 2.4, 1.2, 0, 2, 6.5), C.H1));
  n.push(paint(ball(.25, 0, 3.3, 6.5), C.RD));
  meshPair(group, h, n, [.1, .7, .45], .8, .06);
  return group;                  // nez vers -Z
}
function beaconModel(color) {
  const group = new THREE.Group(), spin = new THREE.Group();
  const n = [paint(new THREE.OctahedronGeometry(1.6, 0), color)];
  group.add(new THREE.Mesh(mergeGeometries(n), neonMaterial()));
  spin.add(new THREE.Mesh(mergeGeometries([paint(new THREE.TorusGeometry(5, .14, 6, 64), color), paint(new THREE.TorusGeometry(6.2, .06, 4, 64), color).rotateY(Math.PI / 2)]), neonMaterial()));
  group.add(spin);
  const glow = new THREE.Mesh(quadGeo, glowMaterial('#' + new THREE.Color(color[0] / 3, color[1] / 3, color[2] / 3).getHexString(), .5));
  glow.scale.setScalar(10);
  group.add(glow);
  return { group, spin };
}
function crateModel() {
  const group = new THREE.Group(), h = [paint(box(1.1, 1.1, 1.1, 0, 0, 0), C.H1)], n = [];
  for (const a of [-.56, .56]) for (const b of [-.56, .56]) {
    n.push(paint(bar([-.56, a, b], [.56, a, b], .03), C.OR), paint(bar([a, -.56, b], [a, .56, b], .03), C.OR), paint(bar([a, b, -.56], [a, b, .56], .03), C.OR));
  }
  meshPair(group, h, n);
  return group;
}
function podModel(color = C.CY) {
  const group = new THREE.Group();
  meshPair(group, [paint(new THREE.CylinderGeometry(.8, .8, 1.8, 12), C.H2), paint(ball(.8, 0, .9, 0), C.H1), paint(ball(.8, 0, -.9, 0), C.HR)],
           [paint(hoop(.84, .07, 0, 0, 0, 24).rotateX(Math.PI / 2), color), paint(ball(.22, 0, 1.75, 0), color)], [.2, .8, 1]);
  return group;
}
function derelictModel() {       // l'épave du « Nomade »
  const group = new THREE.Group(), h = [], n = [];
  h.push(paint(loft([{ z: -11, w: .5, h: .4, y: 0 }, { z: -7, w: 2.4, h: 1.7, y: 0 }, { z: -1, w: 2.2, h: 1.6, y: .2 }]), C.H1));
  h.push(paint(loft([{ z: 1.5, w: 2.1, h: 1.5, y: -.6 }, { z: 6, w: 2.3, h: 1.7, y: -1.4 }, { z: 9, w: 1.2, h: .9, y: -1.8 }]), C.H3));
  const r = seeded(77);
  for (let i = 0; i < 46; i++) h.push(paint(new THREE.TetrahedronGeometry(.3 + r() * 1.1, 0), r() < .5 ? C.H2 : C.HR).rotateX(r() * 6).rotateY(r() * 6).translate((r() - .5) * 16, (r() - .5) * 9, (r() - .5) * 9));
  for (const s of [-1, 1]) {
    h.push(paint(plate([[s * 2, -6], [s * 8, -3], [s * 7.4, -1], [s * 2, -2]], .3, -.2), C.H2));
    n.push(paint(bar([s * 2.2, .1, -6], [s * 5.4, .1, -4.4], .08), C.CY), paint(ball(.35, s * 1.1, -1.8, 9.2), [.3, .05, .02]));
  }
  for (let i = 0; i < 9; i++) n.push(paint(box(.3, .18, .5, 2.3, .4, -7 + i * .7), i % 3 ? [.4, .02, .02] : C.RD));
  meshPair(group, h, n, [.25, .06, .12]);
  return group;
}
