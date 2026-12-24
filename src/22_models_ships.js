/* ============================================================ Vaisseaux du joueur : trois châssis modélisés en code, plus leurs améliorations visibles */
const v3 = (x, y, z) => new V3(x, y, z);

function assembleShip(parts) {
  const ship = new THREE.Group();
  const add = (list, mat) => {
    if (!list || !list.length) return;
    const geo = mergeGeometries(list.map(g => { const n = g.index ? g.toNonIndexed() : g; n.clearGroups(); return n; }));
    ship.add(new THREE.Mesh(geo, mat));
  };
  const std = o => new THREE.MeshStandardMaterial(o);
  const neon = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  add(parts.hull, addPanelLines(std({ color: 0x59637a, metalness: .82, roughness: .34 })));
  add(parts.armor, addPanelLines(std({ color: 0x9aa6bd, metalness: .75, roughness: .3 })));
  add(parts.accent, addPanelLines(std({ color: 0x7a3348, metalness: .7, roughness: .4 })));
  add(parts.dark, std({ color: 0x14161f, metalness: .9, roughness: .45 }));
  add(parts.glass, std({ color: 0x04141c, metalness: 1, roughness: .06, emissive: 0x022a36, envMapIntensity: 2.5 }));
  add(parts.cyan, neon(.1, 2.6, 3.2));
  add(parts.magenta, neon(3.2, .15, 2.0));
  add(parts.orange, neon(3.0, 1.05, .1));
  return ship;
}

function falconShip() {          // chasseur à ailes en flèche inversée
  const p = { hull: [], armor: [], accent: [], dark: [], glass: [], cyan: [], magenta: [], orange: [] };
  p.hull.push(loft([{ z: -3.0, w: .015, h: .015, y: -.03 }, { z: -2.0, w: .17, h: .13, y: 0 }, { z: -.6, w: .36, h: .26, y: .02 },
    { z: .6, w: .5, h: .3, y: .03 }, { z: 1.45, w: .42, h: .25, y: .02 }, { z: 1.9, w: .28, h: .17, y: .02 }]));
  p.glass.push(loft([{ z: -1.6, w: .01, h: .01, y: .11 }, { z: -1.0, w: .15, h: .13, y: .2 }, { z: -.35, w: .19, h: .18, y: .26 }, { z: .3, w: .1, h: .08, y: .28 }]));
  for (const s of [-1, 1]) {
    p.hull.push(plate([[s*.35, .75], [s*1.95, -.95], [s*2.12, -.72], [s*1.66, .85], [s*.95, 1.5], [s*.4, 1.6]], .065, -.07));
    p.armor.push(plate([[s*.45, .8], [s*1.5, -.3], [s*1.35, .55], [s*.55, 1.25]], .045, 0));
    p.accent.push(plate([[s*.2, -1.9], [s*.9, -1.45], [s*.86, -1.28], [s*.25, -1.35]], .035, -.02));
    p.armor.push(tube([[.001, -.2], [.2, -.05], [.31, .7], [.29, 1.55], [.25, 1.98]], s*.56, -.03, 0));
    p.dark.push(tube([[.25, 1.92], [.32, 2.12], [.26, 2.15], [.22, 1.92]], s*.56, -.03, 0));
    p.dark.push(tube([[.001, -.28], [.14, -.18], [.2, -.05], [.001, -.05]], s*.56, -.03, 0, 12));
    p.dark.push(tube([[.001, -.5], [.04, -.46], [.055, .2], [.08, .35], [.08, .95], [.001, 1.05]], s*1.98, -.07, -.5, 10));
    p.cyan.push(tube([[.001, -.52], [.048, -.45], [.001, -.38]], s*1.98, -.07, -.5, 10));
    const fin = plate([[0, .7], [.85, 1.55], [.9, 1.95], [0, 1.6]], .04, 0).rotateZ(s > 0 ? 1.0 : Math.PI - 1.0);
    p.accent.push(fin.translate(s*.55, .18, 0));
    const tip = [s*(.55 + .85*.54), .18 + .85*.84];
    p.magenta.push(bar([tip[0], tip[1], 1.56], [tip[0] + s*.02, tip[1] + .03, 1.94], .024), bar([s*.57, .2, .72], [tip[0], tip[1], 1.55], .013));
    p.cyan.push(bar([s*.4, -.05, .72], [s*1.94, -.055, -.93], .02), bar([s*.14, .11, -2.2], [s*.36, .27, -.4], .012));
    p.orange.push(bar([s*1.66, -.05, .83], [s*.98, -.05, 1.48], .018), box(.3, .012, .05, s*1.1, -.02, .35), box(.22, .012, .05, s*.96, -.02, .52));
    for (let i = 0; i < 4; i++) p.dark.push(box(.3, .05, .05, s*.56, .26, .7 + i*.15));
    p.cyan.push(box(.022, .022, .8, s*.86, .01, 1.0));
  }
  p.dark.push(bar([0, .3, .9], [0, .62, 1.45], .012), box(.26, .09, .9, 0, -.25, .2));
  p.magenta.push(bar([0, -.04, -3.02], [0, .0, -2.6], .016));
  return assembleShip(p);
}

function atlasShip() {           // cargo lourd
  const p = { hull: [], armor: [], accent: [], dark: [], glass: [], cyan: [], magenta: [], orange: [] };
  p.hull.push(loft([{ z: -2.6, w: .3, h: .18, y: 0 }, { z: -1.8, w: .66, h: .46, y: .02 }, { z: -.2, w: .76, h: .52, y: .02 },
    { z: 1.5, w: .74, h: .5, y: 0 }, { z: 2.2, w: .52, h: .36, y: 0 }]));
  p.armor.push(loft([{ z: -1.9, w: .12, h: .08, y: .5 }, { z: -1.3, w: .42, h: .3, y: .56 }, { z: -.55, w: .34, h: .2, y: .56 }]));
  p.glass.push(loft([{ z: -2.02, w: .1, h: .05, y: .54 }, { z: -1.62, w: .33, h: .17, y: .68 }, { z: -1.25, w: .28, h: .12, y: .72 }]));
  for (const s of [-1, 1]) {
    for (const [z, mat] of [[-.45, 'accent'], [.75, 'armor']]) {
      p[mat].push(box(.66, .66, 1.05, s*1.28, -.02, z));
      for (const k of [-.36, 0, .36]) p.dark.push(box(.69, .69, .07, s*1.28, -.02, z + k));
      p.orange.push(box(.02, .1, .5, s*1.62, .12, z));
    }
    p.dark.push(box(.42, .12, .2, s*.85, .12, -.45), box(.42, .12, .2, s*.85, .12, .75), box(.18, .18, 2.7, s*1.28, .42, .15));
    p.armor.push(tube([[.001, -.5], [.12, -.42], [.17, .1], [.12, .25]], s*1.6, .46, -.55, 10));
    p.dark.push(tube([[.001, -.85], [.045, -.82], [.055, .1], [.001, .1]], s*1.6, .5, -.9, 8));
    p.cyan.push(ball(.05, s*1.6, .5, -1.76), bar([s*1.3, .53, -1.1], [s*1.3, .53, 1.4], .016));
    p.magenta.push(bar([s*1.62, -.3, -.95], [s*1.62, -.3, 1.25], .02), bar([s*.68, .3, -1.7], [s*.77, .34, 1.4], .016));
    for (const y of [-.24, .24]) {
      p.dark.push(tube([[.2, 2.0], [.27, 2.42], [.21, 2.45], [.17, 2.0]], s*.42, y, 0));
      p.armor.push(tube([[.001, 1.5], [.24, 1.6], [.22, 2.1]], s*.42, y, 0, 14));
    }
    p.hull.push(plate([[s*.5, 1.2], [s*2.2, 1.9], [s*2.15, 2.2], [s*.55, 2.0]], .08, -.3));
    p.orange.push(bar([s*.6, -.26, 1.25], [s*2.2, -.26, 1.9], .018));
    for (let i = 0; i < 6; i++) p.cyan.push(box(.012, .06, .12, s*.77, .12, -1.0 + i*.3));
  }
  p.dark.push(bar([0, .5, .4], [0, 1.05, .9], .016), box(.7, .1, 1.6, 0, -.55, .2), box(.3, .1, .3, .2, .58, .6));
  p.magenta.push(ball(.05, 0, 1.06, .92));
  return assembleShip(p);
}

const SHIP_MODELS = {
  pie: { build: pieShip, scale: .8, engines: [v3(-.62, -.02, 1.62), v3(.62, -.02, 1.62), v3(0, .04, 1.78)], engineR: [.21, .21, .16],
         guns: [v3(-2.12, -.1, -.35), v3(2.12, -.1, -.35)], guns2: [v3(-.8, -.12, -1.15), v3(.8, -.12, -1.15)], wingX: 1.45, wingY: -.09, podX: 1.25 },
  faucon: { build: falconShip, scale: .82, engines: [v3(-.56, -.03, 2.1), v3(.56, -.03, 2.1)], engineR: [.27, .27],
         guns: [v3(-1.98, -.07, -.9), v3(1.98, -.07, -.9)], guns2: [v3(-.5, -.18, -1.9), v3(.5, -.18, -1.9)], wingX: 1.2, wingY: -.07, podX: 1.05 },
  atlas: { build: atlasShip, scale: .92, engines: [v3(-.42, -.24, 2.42), v3(.42, -.24, 2.42), v3(-.42, .24, 2.42), v3(.42, .24, 2.42)], engineR: [.2, .2, .2, .2],
         guns: [v3(-1.6, .5, -1.7), v3(1.6, .5, -1.7)], guns2: [v3(-.45, -.3, -2.45), v3(.45, -.3, -2.45)], wingX: 1.95, wingY: -.3, podX: 2.0 }
};

/* équipements visibles selon les niveaux d'amélioration */
function shipAttachments(def, up) {
  const p = { armor: [], dark: [], cyan: [], magenta: [], orange: [] };
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, g = def.guns[i], g2 = def.guns2[i];
    if (up.canons >= 2) {
      p.dark.push(tube([[.001, -1.0], [.05, -.95], [.065, 0], [.001, .05]], g.x * .86, g.y - .08, g.z + .4, 8));
      p.cyan.push(ball(.05, g.x * .86, g.y - .08, g.z - .62));
    }
    if (up.canons >= 4) {
      p.armor.push(box(.16, .14, .8, g2.x, g2.y, g2.z + .8));
      p.dark.push(tube([[.001, -.5], [.045, -.45], [.055, .4], [.001, .4]], g2.x, g2.y, g2.z + .4, 8));
      p.magenta.push(ball(.05, g2.x, g2.y, g2.z - .12));
    }
    if (up.coque >= 2) p.armor.push(plate([[s*.42, -.2], [s*def.wingX*.95, .45], [s*def.wingX*.9, .82], [s*.48, .65]], .09, def.wingY + .07));
    if (up.coque >= 4) p.armor.push(box(.1, .14, 1.3, s*.55, .2, -.55));
    if (up.soute >= 2) {
      p.armor.push(tube([[.001, -.7], [.17, -.52], [.2, .45], [.001, .62]], s*def.podX, def.wingY - .24, .5, 10));
      p.orange.push(hoop(.185, .016, s*def.podX, def.wingY - .24, .3, 14));
    }
    for (let m = 0; m < Math.min(up.missiles, 3); m++) {
      const x = s * (def.wingX * .55 + m * .17);
      p.dark.push(tube([[.001, -.35], [.06, -.25], [.06, .4], [.001, .4]], x, def.wingY - .13, .55, 6));
      p.orange.push(ball(.038, x, def.wingY - .13, .19, 6, 5));
    }
  }
  if (up.moteurs >= 2) def.engines.forEach((e, i) => {
    p.magenta.push(hoop(def.engineR[i] * 1.22, .016, e.x, e.y, e.z - .24, 24));
    if (up.moteurs >= 4) p.cyan.push(hoop(def.engineR[i] * 1.28, .014, e.x, e.y, e.z - .5, 24));
  });
  return assembleShip(p);
}
