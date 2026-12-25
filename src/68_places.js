/* ============================================================ Lieux à explorer : hangars de station, villes au sol, épaves géantes */
Object.assign(CHARS, {
  bosco: { name: 'BOSCO — contremaître', color: '#ffb04a', pitch: .65 },
  lina:  { name: 'Dr LINA ORSO', color: '#8fd8ff', pitch: 1.15 },
  drake: { name: 'OFFICIER DRAKE', color: '#ff6a80', pitch: .8 },
  yuna:  { name: 'YUNA — l’Arche', color: '#4dffd0', pitch: 1.3 },
  seth:  { name: 'SETH — astronome', color: '#c89cff', pitch: .9 },
  colon: { name: 'COLON', color: '#9affb0', pitch: 1.0 },
  marchand: { name: 'MARCHAND', color: '#ffd070', pitch: .85 }
});
const dim = (c, k) => c.map(v => v * k);
const boxWall = (x, z, w, d, h) => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h });
function glowSign(n, x, y, z, w, col, ry = 0) { n.push(paint(box(w, .09, .09, x, y, z, ry), col), paint(box(w * .7, .05, .06, x, y - .28, z, ry), dim(col, .5))); }

/* ---------- Hangar et promenade des stations ---------- */
const DECKS = {
  port:        { a: C.CY, b: C.MG, who: 'mara', name: 'Mara', sky: '#2a6ad8', lines: [['Alors, on se dégourdit les jambes ? Les terminaux sont le long du mur.', 'Un tuyau : les perles d’Ysol se paient très cher ici.'], ['Sacha s’asseyait là, au comptoir. Elle ne payait jamais.', 'Faites attention aux patrouilles quand votre soute sent le soufre.']] },
  forge:       { a: C.OR, b: C.RD, who: 'bosco', name: 'Bosco', sky: '#d85a1a', lines: [['La Forge ne dort jamais. Moi non plus, et ça se voit.', 'La ferrite de la Ceinture, je la prends toute.'], ['Un bon blindage, ça se forge. Passez à l’atelier.', 'Les épaves anciennes valent leur poids en métal. Et en ennuis.']] },
  relais:      { a: C.CY, b: C.WH, who: 'lina', name: 'Dr Orso', sky: '#6ac8ff', lines: [['Nos capteurs entendent chanter le Siphon. Un trou noir ne chante pas, en principe.', 'Si vous croisez la baleine d’Aube, regardez-la. Sans tirer.'], ['La Cathédrale dérive loin d’ici. Elle n’est à aucune flotte connue.', 'Explorez-la à pied, si vous avez le cœur solide.']] },
  repaire:     { a: C.MG, b: C.OR, who: 'rook', name: 'Rook', sky: '#a83ad8', lines: [['Tu marches comme ta sœur : comme si le sol te devait de l’argent.', 'La contrebande se revend bien chez Halden. Délicieux, non ?'], ['Mes Corbeaux te foutront la paix si tu arrêtes de les abattre.', 'Nyx cherche du travail. Elle mord, mais elle couvre bien.']] },
  citadelle:   { a: C.RD, b: C.WH, who: 'drake', name: 'Officier Drake', sky: '#d83a5a', lines: [['Le Consortium veille. Gardez vos papiers à portée de main.', 'Nos patrouilles scannent les soutes. Soyez en règle.'], ['Une amende se paie de n’importe quelle station. Je dis ça pour vous.', 'La Porte ? Affaire classée. Circulez.']] },
  arche:       { a: C.GN, b: C.CY, who: 'yuna', name: 'Yuna', sky: '#2ad8b8', lines: [['Vous venez de l’autre côté ? Nous avions cessé d’y croire.', 'Nos perles se revendent une fortune à Port Ambre.'], ['L’Argo nous a amenés ici. Sa carcasse dérive encore.', 'N’y allez pas sans lampe. Ni sans arme.']] },
  observatoire: { a: [1.2, .5, 3.2], b: C.CY, who: 'seth', name: 'Seth', sky: '#7a4ad8', lines: [['Le Puits avale la lumière. Il rend parfois des choses.', 'Les épaves de Scorie sont plus vieilles que nos deux soleils.'], ['L’Aïeule chante depuis avant la colonie.', 'Ceux qui ont bâti la Porte ne sont pas morts. Ils se sont tus.']] }
};
function skyTexture(tint, seed) {                        // ce que l'on voit par la baie vitrée
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  const g = cv.getContext('2d'), r = seeded(seed);
  g.fillStyle = '#02040a'; g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${190 + r() * 65},${200 + r() * 55},255,${.2 + r() * .8})`; const s = r() < .03 ? 2.2 : 1; g.fillRect(r() * 1024, r() * 256, s, s); }
  const x = 700, y = 300, rad = 230, grd = g.createRadialGradient(x - 80, y - 190, 20, x, y, rad);
  grd.addColorStop(0, '#dff4ff'); grd.addColorStop(.25, tint); grd.addColorStop(1, '#04060e');
  g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  g.strokeStyle = tint; g.lineWidth = 3; g.globalAlpha = .7; g.beginPath(); g.arc(x, y, rad + 3, 0, TAU); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildStationDeck(stationId) {
  const d = DECKS[stationId], def = stationById(stationId);
  const group = new THREE.Group(), h = [], n = [], walls = [], W = 34, D = 24, H = 12, r = seeded(hashStr(stationId));
  const wall = (x, y, z, w, hh, dp, col = C.H1) => h.push(paint(box(w, hh, dp, x, y, z), col));
  wall(0, -.2, 0, W * 2, .4, D * 2, C.H3);
  for (let x = -W + 4; x < W; x += 6) n.push(paint(box(.05, .02, D * 2 - 1, x, .02, 0), dim(d.a, .09)));
  for (let z = -D + 3; z < D; z += 6) n.push(paint(box(W * 2 - 1, .02, .05, 0, .02, z), dim(d.a, .09)));
  wall(-W, H / 2, 0, 1, H, D * 2); wall(W, H / 2, 0, 1, H, D * 2); wall(0, H / 2, D, W * 2, H, 1);
  wall(-27, H / 2, -D, 14, H, 1); wall(23, H / 2, -D, 22, H, 1); wall(-4, H - 1.6, -D, 32, 3.2, 1); wall(-4, .7, -D, 32, 1.4, 1, C.H2);
  for (let x = -20; x <= 12; x += 8) { wall(x, H / 2, -D + .1, .5, H, .6, C.H2); n.push(paint(box(.06, H - 4, .06, x, H / 2 - .6, -D + .45), dim(d.a, .35))); }
  n.push(paint(box(32, .1, .1, -4, 1.45, -D + .6), dim(d.a, .7)), paint(box(32, .1, .1, -4, H - 3.25, -D + .6), dim(d.a, .7)));
  walls.push(boxWall(-W, 0, 2, D * 2), boxWall(W, 0, 2, D * 2), boxWall(0, D, W * 2, 2), boxWall(0, -D, W * 2, 2));
  for (const s of [-1, 1]) {                             // panneaux et liserés des murs latéraux
    for (let z = -D + 5; z < D; z += 8) { wall(s * (W - .7), H / 2, z, .6, H, 1.2, C.H2); n.push(paint(box(.08, 5, .08, s * (W - 1.05), 4, z), dim(d.b, .45))); }
    n.push(paint(box(.08, .09, D * 2 - 2, s * (W - .56), .9, 0), dim(d.a, .55)), paint(box(.08, .09, D * 2 - 2, s * (W - .56), H - 2.4, 0), dim(d.b, .55)));
  }
  n.push(paint(box(W * 2 - 2, .09, .08, 0, .9, D - .56), dim(d.a, .55)), paint(box(W * 2 - 2, .09, .08, 0, H - 2.4, D - .56), dim(d.b, .55)));
  for (let x = -22; x <= 22; x += 11) { wall(x, H + .3, 0, .9, .6, D * 2, C.H2); for (let z = -16; z <= 16; z += 16) n.push(paint(box(.45, .08, 5.5, x, H - .05, z), [.55, .65, .8])); }
  for (const x of [-21, 19]) for (const z of [-11, 14]) { wall(x, H / 2, z, 1.5, H, 1.5, C.HR); n.push(paint(box(1.56, .14, 1.56, x, 1.3, z), dim(d.a, .6)), paint(box(1.56, .14, 1.56, x, 8, z), dim(d.b, .6))); walls.push(boxWall(x, z, 1.5, 1.5)); }
  for (let i = 0; i < 16; i++) {                         // caisses empilées dans les coins
    const cx = (i % 2 ? -1 : 1) * (24 + r() * 7), cz = 14 + r() * 7 - (i % 4 > 1 ? 34 : 0), s = 1.2 + r() * 1.3;
    if (cx > 20 && cz < 8) continue;
    wall(cx, s / 2, cz, s, s, s, r() < .5 ? C.HR : C.H2); n.push(paint(box(s * .7, .06, .04, cx, s * .72, cz + s / 2 + .02), r() < .5 ? d.a : d.b));
    walls.push(boxWall(cx, cz, s, s, s));
  }
  /* aire du vaisseau */
  const sx = -15, sz = 4;
  wall(sx, .06, sz, 13, .12, 13, C.H2);
  n.push(paint(new THREE.TorusGeometry(7.4, .09, 5, 72).rotateX(Math.PI / 2).translate(sx, .14, sz), dim(d.a, .8)), paint(new THREE.TorusGeometry(5, .05, 4, 64).rotateX(Math.PI / 2).translate(sx, .14, sz), dim(d.b, .5)));
  walls.push(boxWall(sx, sz, 9, 10, 4));
  /* comptoir */
  wall(5, .6, -15, 14, 1.2, 1.5, C.H2); wall(5, 1.28, -15, 14.4, .16, 1.9, C.H1);
  n.push(paint(box(13.6, .07, .05, 5, .95, -14.2), d.b), paint(box(13.6, .05, .05, 5, .3, -14.2), dim(d.a, .7)));
  for (let x = 0; x <= 11; x += 2.2) { wall(x, .45, -13.2, .18, .9, .18, C.H3); wall(x, .93, -13.2, .75, .14, .75, C.HR); }
  wall(5, 2.2, -19.5, 12, .12, .7, C.H3); wall(5, 3.4, -19.5, 12, .12, .7, C.H3);
  for (let i = 0; i < 40; i++) n.push(paint(box(.14, .3 + r() * .28, .14, -.6 + r() * 11.2, (i % 2 ? 2.45 : 3.65), -19.5), [d.a, d.b, C.GN, C.OR][i % 4].map(v => v * .45)));
  glowSign(n, 5, 5.3, -D + .7, 7, d.b);
  walls.push(boxWall(5, -15, 14.4, 1.9, 1.4));
  /* table holographique */
  wall(5, .55, 2, 2.6, 1.1, 2.6, C.H2);
  n.push(paint(new THREE.TorusGeometry(1.6, .05, 4, 48).rotateX(Math.PI / 2).translate(5, 1.15, 2), d.a));
  walls.push(boxWall(5, 2, 2.8, 2.8, 1.2));
  const holo = new THREE.Group();
  const wire = (geo, c) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), wireframe: true, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
  holo.add(wire(new THREE.SphereGeometry(1.05, 18, 12), dim(d.a, .6)), wire(new THREE.TorusGeometry(1.6, .02, 3, 40), dim(d.b, .8)));
  holo.children[1].rotation.x = 1.25;
  holo.position.set(5, 2.7, 2);
  group.add(holo);
  /* terminaux */
  const spots = [], tabs = d.tabs || [['missions', 'MISSIONS'], ['atelier', 'ATELIER'], ['marche', 'MARCHÉ'], ['hangar', 'HANGAR'], ['equipage', 'ÉQUIPAGE'], ['base', 'VOTRE BASE']];
  let openTab = null;
  tabs.forEach(([tab, label], i) => {
    const z = -13 + i * (tabs.length > 5 ? 6.2 : 7.2), x = W - 3.4, col = i % 2 ? d.b : d.a;
    wall(x, .65, z, 1.5, 1.3, 2.6, C.H2); wall(x + .5, 2.6, z, .25, 2.4, 2.9, C.H3);
    n.push(paint(box(.04, 1.9, 2.5, x + .34, 2.65, z), dim(col, .12)), paint(box(.06, .08, 2.6, x + .33, 3.75, z), col), paint(box(.06, .08, 2.6, x + .33, 1.55, z), col), paint(box(.9, .05, 1.9, x - .2, 1.34, z), dim(col, .5)));
    for (let k = 0; k < 6; k++) n.push(paint(box(.03, .07, .5 + r() * 1.5, x + .31, 2.05 + k * .26, z - .4 + r() * .8), dim(col, .55)));
    walls.push(boxWall(x + .2, z, 2, 2.9, 3.6));
    spots.push({ p: new V3(x - 2, 0, z), r: 2.9, label: 'TERMINAL · ' + label, marker: { label, color: i % 2 ? '#ff5ad8' : '#27f3ff', lift: 4.6 }, fn: () => { openTab = tab; exitFoot(); } });
  });
  meshPair(group, h, n, [.05, .1, .2], .42, .07);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(80, 20), new THREE.MeshBasicMaterial({ map: skyTexture(d.sky, hashStr(stationId) % 9973), color: 0xb0b8c8 }));
  view.position.set(-4, 5.5, -D - 2.5);
  group.add(view);
  /* le vaisseau du joueur, garé sur son aire */
  const paintDef = paintFor(G.paint), model = SHIP_MODELS[G.ship];
  const ship = new THREE.Group();
  ship.add(assembleShip(model.build(), paintDef), assembleShip(shipAttachments(model, G.up), paintDef));
  ship.scale.setScalar(model.scale * 1.15);
  ship.position.set(sx, 2.3, sz); ship.rotation.y = -.75;
  group.add(ship);
  deck.add(group);
  const place = makePlace({
    scene: deck, group, walls, spots, ceil: H, title: def.name, goal: () => 'Les terminaux sont le long du mur de droite',
    spawn: new V3(-5, 0, 8), yaw: -1.25, camDist: 7, gravity: 16,
    tick: () => { holo.rotation.y = worldTime * .5; },
    exit: silent => {
      deck.remove(group); disposeGroup(group);
      if (silent) return;
      openStation(stationId);
      if (openTab) { stationTab = openTab; renderStation(); }
    }
  });
  spots.push({ p: new V3(sx + 6.5, 0, sz), r: 4.2, label: 'REMONTER À BORD', marker: { label: 'Votre vaisseau', color: '#4dffa6', lift: 4.4 }, fn: () => exitFoot() });
  let talk = 0;
  makeNpc(place, { who: d.who, name: d.name, x: 8, z: -16.6, r: 4.6, face: Math.PI, suit: 0x33384a, trim: d.who === 'rook' ? 0xb02a80 : 0xd8862a, lines: () => d.lines[talk++ % d.lines.length].map(t => [d.who, t]) });
  const colors = [0x6a7488, 0x8a6a5a, 0x50688a, 0x6a8a70, 0x8a5a7a];
  d.populate?.(place);
  for (let i = 0; i < (d.visitors ?? 5); i++) makeNpc(place, { name: 'Voyageur', x: -4 + r() * 20, z: -7 + r() * 24, suit: colors[i], trim: [0x2ad8d8, 0xd84aa0, 0xe0902a][i % 3], wander: 9 });
  return place;
}
let paintFor = id => PAINTS.find(p => p.id === id) || PAINTS[0];
function enterStationDeck() {
  if (mode !== 'station' || !DECKS[dockedAt]) return;
  closeStation(); clearComms();
  enterFoot(buildStationDeck(dockedAt));
  banner(stationById(dockedAt).name.toUpperCase(), 'Pont d’accueil', '#27f3ff', 2200);
}

/* ---------- Sorties sur les planètes : village, habitants, sites à découvrir, rover ---------- */
const PLANET_GOOD = { verdance: 'vivres', boree: 'glace', cendre: 'metaux', colosse: 'gaz', ossane: 'electro', ysol: 'perles', mycene: 'spores', scorie: 'metaux' };
const COLONS = {
  cendre: 'La Fonderie tourne jour et nuit. Trois de nos balises ont fondu.',
  verdance: 'Les tempêtes ont couché trois balises météo. Sans elles, on sème à l’aveugle.',
  ossane: 'Le sable avale tout. Trois balises à relancer, si le cœur vous en dit.',
  boree: 'Le gel a tué trois balises. Dehors, ne traînez pas.',
  colosse: 'Trois balises de portance ont lâché sur la plateforme. Nous penchons.',
  ysol: 'La marée a noyé trois balises. Sans elles, impossible de repérer les bancs de perles.',
  mycene: 'Les spores étouffent nos balises. Relancez-en trois et je vous paie.',
  scorie: 'Trois balises muettes entre les cratères. Personne ne veut y aller.'
};
const RUINS = {
  cendre: 'Sous la cendre, une fresque : des milliers de silhouettes se tiennent par la main, et une seule bouche chante.',
  verdance: 'Une stèle moussue : « La clé ouvre ce que la voix referme. »',
  ossane: 'Des gravures : un cercle de voix et, au centre, une clé. La même que la vôtre.',
  boree: 'Sous la glace, une machine éteinte. Elle a la forme exacte de la Porte, en miniature.',
  ysol: 'Une arche engloutie. Ses inscriptions comptent à rebours.',
  mycene: 'Les champignons poussent sur des serveurs de pierre. Quelque chose y calcule encore.',
  scorie: 'Un mémorial : « Nous avons bâti le Chœur pour que plus personne ne soit seul. Personne ne nous a demandé comment en sortir. »',
  colosse: 'Un débris pris dans la nacelle porte un sceau très ancien : une bouche ouverte, entourée d’étoiles.'
};
let town = null;
function townGround(x, z) {
  if (surfType === 'gas') return PAD_Y - 1.1;
  const r = Math.hypot(x, z);
  if (r < 27) return PAD_Y - 1.1;
  if (r < 31) return PAD_Y - 2;
  return surfType === 'terra' || surfType === 'ocean' ? Math.max(heightAt(x, z), .4) : heightAt(x, z);
}
function townPassable(x, z) {
  const r = Math.hypot(x, z);
  if (surfType === 'gas') return r < 31.5;
  if (r > 1400) return false;
  return !(surfType === 'terra' || surfType === 'ocean') || r < 40 || heightAt(x, z) > .9;
}
function lightPillar(color, height = 90) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, height, 8, 1, true).translate(0, height / 2, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(...color).multiplyScalar(.22), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  return m;
}
function siteModel(kind, good, seed) {
  const g = new THREE.Group(), h = [], n = [], r = seeded(seed);
  if (kind === 'gisement') {
    const col = good === 'cristal' ? [.2, 2.0, 2.8] : [2.8, 1.0, .1];
    h.push(paint(new THREE.DodecahedronGeometry(2.4, 0).scale(1, .5, 1).translate(0, .4, 0), C.H3));
    for (let i = 0; i < 9; i++) { const s = .35 + r() * .9; n.push(paint(new THREE.OctahedronGeometry(s, 0).scale(.55, 1.8, .55).rotateZ((r() - .5) * 1.1).rotateY(r() * 6).translate((r() - .5) * 3.4, .8 + s, (r() - .5) * 3.4), dim(col, .45))); }
  } else if (kind === 'sonde') {
    h.push(paint(new THREE.CylinderGeometry(1.1, 1.4, 3.2, 10).rotateZ(.7).translate(0, 1.2, 0), C.H1), paint(box(4.6, .12, 1.7, -2.6, .9, .4, .4), C.H3), paint(box(3.4, .12, 1.6, 2.7, .35, -.8, -.3), C.H3), paint(bar([0, 2, 0], [1.2, 4.6, .6], .08), C.H2));
    n.push(paint(ball(.22, 1.2, 4.7, .6), C.RD), paint(box(4.2, .03, .1, -2.6, .98, .4, .4), dim(C.CY, .5)), paint(new THREE.TorusGeometry(1.25, .06, 4, 24).rotateX(Math.PI / 2).rotateZ(.7).translate(0, 1.2, 0), C.OR));
  } else if (kind === 'ruine') {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU, x = Math.cos(a) * 5.5, z = Math.sin(a) * 5.5, hh = 3.5 + r() * 5;
      h.push(paint(box(1.3, hh, .8, x, hh / 2 - .3, z, -a), C.H2));
      for (let k = 0; k < 4; k++) n.push(paint(box(.5, .09, .06, Math.cos(a) * 5.06, .9 + k * .7, Math.sin(a) * 5.06, -a + Math.PI / 2), dim([1.2, .5, 3], .7)));
    }
    h.push(paint(new THREE.CylinderGeometry(2.2, 2.6, .8, 8).translate(0, .2, 0), C.H1));
    n.push(paint(new THREE.TorusGeometry(1.5, .09, 6, 40).translate(0, 2.8, 0), [1.4, .5, 3.2]), paint(ball(.32, 0, 2.8, 0), [2, 1.2, 3.4]));
  } else {
    const c = crateModel(); c.scale.setScalar(2.2); c.position.y = .9; g.add(c);
    h.push(paint(box(3.6, .25, 3.6, 0, .05, 0), C.H3));
    n.push(paint(new THREE.TorusGeometry(2.6, .07, 4, 40).rotateX(Math.PI / 2).translate(0, .3, 0), C.GN));
  }
  if (h.length) meshPair(g, h, n.length ? n : [paint(ball(.01, 0, -9, 0), C.CY)], [.4, .5, .9], .7, .4);
  return g;
}
const SITE_KINDS = ['gisement', 'sonde', 'ruine', 'gisement', 'caisse'];
function findLand(rnd, min, max) {
  for (let i = 0; i < 80; i++) {
    const a = rnd() * TAU, d = min + rnd() * (max - min), x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z);
    if ((surfType === 'terra' || surfType === 'ocean') && y < 4) continue;
    if (surfType === 'lava' && y < 6) continue;
    if (Math.abs(heightAt(x + 4, z) - y) > 3 || Math.abs(heightAt(x, z + 4) - y) > 3) continue;
    return new V3(x, y, z);
  }
  return null;
}
function buildTown(planet) {
  const group = new THREE.Group(), h = [], n = [], walls = [...surfBuildings], spots = [];
  const gas = planet.type === 'gas', rnd = seeded(Math.round(planet.seed * 71)), gy = townGround;
  const stall = gas ? [-19, -16] : [-38, 24], office = gas ? [19, -16] : [36, 30];
  const solidBox = (x, z, w, hh, d, col) => { h.push(paint(box(w, hh, d, x, gy(x, z) + hh / 2, z), col)); walls.push(boxWall(x, z, w, d, gy(x, z) + hh)); };
  /* étal du marchand */
  { const [x, z] = stall, y = gy(x, z);
    solidBox(x, z, 6, 1.1, 1.4, C.H2);
    for (const s of [-3, 3]) for (const t of [-1.8, 1.6]) h.push(paint(bar([x + s, y, z + t], [x + s, y + 3.6, z + t], .12), C.H3));
    h.push(paint(box(7, .2, 4.6, x, y + 3.7, z - .1), C.HR));
    n.push(paint(box(7, .08, .08, x, y + 3.62, z + 2.2), C.OR), paint(box(5.8, .05, .05, x, y + 1.15, z + .72), C.CY));
    for (let i = 0; i < 5; i++) solidBox(x - 2.2 + i * 1.1, z - 2.6, .9, .9 + rnd() * .7, .9, i % 2 ? C.HR : C.H1);
  }
  /* bureau des colons */
  { const [x, z] = office, y = gy(x, z);
    solidBox(x + 3.6, z, 3.6, 3.4, 4.4, C.H1); h.push(paint(box(4.2, .3, 5, x + 3.6, y + 3.55, z), C.H2));
    n.push(paint(box(.05, 1.2, 2.4, x + 1.78, y + 1.9, z), dim(C.CY, .3)), paint(box(.08, .08, 4.4, x + 1.76, y + 3.2, z), C.MG), paint(ball(.3, x + 3.6, y + 4.6, z), C.GN));
  }
  /* lampadaires */
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + .5, rr = gas ? 29 : 30.5, x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = gy(x, z);
    h.push(paint(bar([x, y, z], [x, y + 4.6, z], .13), C.H3));
    n.push(paint(ball(.34, x, y + 4.85, z), i % 2 ? C.OR : C.CY));
    walls.push(boxWall(x, z, .5, .5));
  }
  meshPair(group, h, n, [.3, .45, .7], .8, .6);
  const place = makePlace({
    scene: surf, group, walls, spots, title: planet.site, gravity: planet.type === 'moon' ? 6 : 16, camDist: 7.5,
    ground: townGround, passable: townPassable, spawn: new V3(7, 0, 9), yaw: .65, goal: () => quest.on ? (quest.done.every(Boolean) ? 'Retournez voir le colon' : `Relancez les balises (${quest.done.filter(Boolean).length}/3)`) : 'Explorez les environs'
  });
  walls.push(boxWall(0, 0, 8.4, 9.6, PAD_Y + 2.2));
  spots.push({ p: new V3(0, 0, 0), r: 9, label: 'REMONTER À BORD', marker: { label: 'Votre vaisseau', color: '#4dffa6', lift: 20 }, fn: () => exitFoot() });
  /* le marchand */
  const good = PLANET_GOOD[planet.id], price = Math.round(GOODS[good].base * .55);
  let stock = 10;
  spots.push({ p: new V3(stall[0], 0, stall[1] + 2.2), r: 3.6, get label() { return stock > 0 ? `ACHETER · ${GOODS[good].name.split(' ')[0].toUpperCase()} ${fmt(price)} CR` : 'ÉTAL VIDE'; }, marker: { label: 'Marchand', color: '#ffd070' },
    fn: () => {
      if (stock <= 0) return toast('Revenez plus tard : l’étal est vide');
      if (G.credits < price) { Sound.fx.deny(); return toast('Pas assez de crédits'); }
      if (!addCargo(good, 1)) { Sound.fx.deny(); return toast('Soute pleine'); }
      G.credits -= price; stock--; Sound.fx.cash(); toast(`+1 ${GOODS[good].name} · encore ${stock} à vendre`); saveGame();
    } });
  makeNpc(place, { name: 'Marchand', who: 'marchand', x: stall[0], z: stall[1] - 1.4, face: Math.PI, suit: 0x8a6a40, trim: 0x2ab0a0 });
  /* le colon et ses balises */
  const quest = (G.quests ||= {})[planet.id] ||= { on: false, done: [false, false, false] };
  const beacons = [0, 1, 2].map(i => {
    const a = i / 3 * TAU + rnd() * 1.4 + .4;
    let p = gas ? null : findLand(rnd, 75, 190);
    p ||= new V3(Math.cos(a) * 26, gy(Math.cos(a) * 26, Math.sin(a) * 26), Math.sin(a) * 26);
    const g = new THREE.Group(), bh = [paint(bar([0, 0, 0], [0, 3.4, 0], .2), C.H2), paint(box(1.4, .5, 1.4, 0, .2, 0), C.H1), paint(bar([-.8, 2.6, 0], [.8, 2.6, 0], .07), C.H3)];
    meshPair(g, bh, [paint(ball(.12, -.85, 2.6, 0), C.CY), paint(ball(.12, .85, 2.6, 0), C.CY)]);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 10), new THREE.MeshBasicMaterial());
    lamp.position.y = 3.8; g.add(lamp);
    g.position.copy(p); group.add(g);
    const color = () => lamp.material.color.setRGB(...(quest.done[i] ? [.2, 2.4, 1] : [2.8, .2, .15]));
    color();
    spots.push({ p, r: 3.4, label: 'RELANCER LA BALISE', visible: () => quest.on && !quest.done[i], marker: { label: 'Balise', color: '#ff6a2a', edge: true, lift: 5 },
      fn: () => { quest.done[i] = true; color(); Sound.fx.scan(); sparkAt(tmp.copy(p).add(tmp2.set(0, 3.8, 0)), .2, 1, .5, 14, 10); toast(`Balise relancée (${quest.done.filter(Boolean).length}/3)`); saveGame(); } });
    return p;
  });
  const reward = () => Math.round((1500 + (planet.R % 700) * 2) * rewardK());
  const paid = () => !!G.zones['quest-' + planet.id];
  makeNpc(place, { name: 'Colon', who: 'colon', x: office[0] - .4, z: office[1], face: Math.PI / 2, suit: 0x5a7a68, trim: 0xe0a02a,
    lines: () => {
      if (paid()) return [['colon', 'Les balises tiennent. Revenez boire un verre quand vous voulez.']];
      if (!quest.on) return [['colon', COLONS[planet.id]], ['colon', `Il y a ${fmt(reward())} crédits pour vous. ${planet.type === 'gas' ? 'Elles sont sur la plateforme.' : 'Le rover est à votre disposition.'}`]];
      if (quest.done.every(Boolean)) return [['colon', 'Toutes les trois ! Voilà votre paie. Vous nous sauvez la saison.']];
      return [['colon', `Il en reste ${quest.done.filter(x => !x).length}. Suivez les repères orange.`]];
    },
    onTalk: () => {
      if (paid()) return;
      if (!quest.on) { quest.on = true; saveGame(); }
      else if (quest.done.every(Boolean)) { G.zones['quest-' + planet.id] = true; quest.on = false; earn(reward()); gainXP(180); repAdd('libre', 8); Sound.fx.cash(); banner('SERVICE RENDU', `+ ${fmt(reward())} CR`, '#4dffa6', 3000); note('quest'); saveGame(); }
    } });
  for (let i = 0; i < 4; i++) makeNpc(place, { name: 'Habitant', x: (gas ? 0 : -6) + (i % 2 ? -1 : 1) * (gas ? 14 : 24) + rnd() * 6, z: (i < 2 ? 1 : -1) * (gas ? 12 : 22) + rnd() * 5, suit: [0x6a7488, 0x8a6a5a, 0x50688a, 0x6a8a70][i], trim: [0x2ad8d8, 0xd84aa0, 0xe0902a, 0x8ad02a][i], wander: gas ? 6 : 14 });
  /* sites à découvrir et rover */
  if (!gas) {
    SITE_KINDS.forEach((kind, i) => {
      const p = findLand(rnd, 230, 760);
      if (!p) return;
      const key = `site-${planet.id}-${i}`, ore = planet.type === 'ice' || planet.type === 'ocean' || planet.type === 'bio' ? 'cristal' : 'ferrite';
      const model = siteModel(kind, ore, Math.round(planet.seed * 10) + i);
      model.position.copy(p); group.add(model);
      const color = { gisement: [2.6, 1.2, .2], sonde: [.2, 1.8, 2.8], ruine: [1.6, .5, 3], caisse: [.2, 2.4, 1] }[kind];
      const beam = lightPillar(color); beam.position.copy(p); group.add(beam);
      beam.visible = !G.zones[key];
      walls.push(boxWall(p.x, p.z, kind === 'ruine' ? 3.4 : 2.6, kind === 'ruine' ? 3.4 : 2.6, p.y + 2));
      const label = { gisement: 'Gisement', sonde: 'Sonde écrasée', ruine: 'Ruines', caisse: 'Cache' }[kind];
      spots.push({ p, r: 7.5, label: { gisement: 'EXTRAIRE LE MINERAI', sonde: 'FOUILLER LA SONDE', ruine: 'DÉCHIFFRER LES RUINES', caisse: 'OUVRIR LA CACHE' }[kind], visible: () => !G.zones[key],
        marker: { label, color: { gisement: '#ffb23e', sonde: '#27f3ff', ruine: '#b88cff', caisse: '#4dffa6' }[kind], lift: 7 },
        fn: () => {
          if (kind === 'gisement') {
            let got = 0;
            for (let k = 0; k < (ore === 'cristal' ? 3 : 5); k++) if (addCargo(ore, 1)) got++;
            if (!got) { Sound.fx.deny(); return toast('Soute pleine : impossible d’extraire'); }
            toast(`+${got} ${GOODS[ore].name}`); Sound.fx.pickup();
          } else if (kind === 'sonde') { const cr = Math.round((700 + rnd() * 900) * rewardK()); earn(cr); Sound.fx.cash(); toast(`Mémoire de la sonde revendue : +${fmt(cr)} CR`); }
          else if (kind === 'ruine') { gainXP(220); Sound.fx.scan(); say([['echo', RUINS[planet.id]]]); note('ruin'); emit('ruin', planet.id); }
          else { const kinds = Object.keys(MODULES); takeModule({ t: kinds[Math.floor(Math.random() * kinds.length)], r: Math.random() < .12 ? 3 : 2 }); Sound.fx.loot(2); }
          G.zones[key] = true; beam.visible = false;
          sparkAt(tmp.copy(p).add(tmp2.set(0, 2, 0)), color[0] / 3, color[1] / 3, color[2] / 3, 22, 12);
          note('site'); saveGame();
        } });
    });
    rover.model ||= roverModel();
    if (rover.model.group.parent !== group) group.add(rover.model.group);
    rover.p.set(31, gy(31, -10), -10); rover.heading = -1.2; rover.speed = 0;
    spots.push({ p: rover.p, r: 4.6, label: 'MONTER DANS LE ROVER', marker: { label: 'Rover', color: '#9fd8ff', lift: 5 }, fn: enterRover });
  }
  let burn = 0;
  place.tick = dt => {
    if (surfType === 'lava' && !foot.rover && (burn -= dt) <= 0 && foot.p.y < 3.4 && Math.hypot(foot.p.x, foot.p.z) > 40) { burn = .5; hurtHero(14); toast('La lave ! Éloignez-vous'); }
    if (foot.rover) Sound.engine(clamp(Math.abs(rover.speed) / 45, .05, .6), true);
  };
  return place;
}
function leaveShip() {
  if (mode !== 'landed' || loadingCargo) return;
  if (town?.group.parent !== surfGroup) {
    if (rover.model) { rover.model.group.removeFromParent(); disposeGroup(rover.model.group); rover.model = null; }
    town = buildTown(planetHere);
    surfGroup.add(town.group);
  } else if (rover.model) { rover.p.set(31, townGround(31, -10), -10); rover.heading = -1.2; rover.speed = 0; }
  town.exit = silent => { if (!silent) stationAngle = Math.atan2(camera.position.x, camera.position.z); };
  clearComms();
  if (rover.model) { const place = foot.place; foot.place = town; placeRover(); foot.place = place; }
  enterFoot(town);
  banner(planetHere.site.toUpperCase(), planetHere.name, '#ffb23e', 2400);
}

/* ---------- Épaves géantes ---------- */
const WRECKS = [
  { id: 'cathedrale', name: 'La Cathédrale', pos: orbit(12500, 318, 500), seed: 5, level: 1, reward: 9000, tint: [1.4, .5, 3],
    desc: 'Un vaisseau long d’un demi-kilomètre qui n’appartient à aucune flotte connue.',
    logs: [['Gravure sur le sas : « Nous avons bâti le Chœur pour que plus personne ne soit seul. »'], ['Un registre : « La Porte est prête. De l’autre côté, une étoile bleue. »'], ['Des mots griffés : « Les voix ne s’arrêtent plus. Fermez la Porte. Gardez la clé. »']],
    core: ['La mémoire de la Cathédrale. Elle parle d’une machine à voix multiples, endormie derrière la Porte.', 'Et d’une clé capable de la faire taire.'] },
  { id: 'argo', name: 'L’Argo', pos: nadirAt(8200, 318, -150), seed: 9, level: 2, reward: 14000, tint: [.2, 2, 2.6],
    desc: 'Le vaisseau colonial des exilés. Il n’est jamais reparti.',
    logs: [['Journal de la capitaine Vautrin : « La Porte s’est refermée derrière nous. »'], ['« Les voix ont commencé la troisième nuit. Elles connaissaient nos prénoms. »'], ['« J’ai coupé les réacteurs moi-même. Mieux vaut échouer ici que les ramener chez nous. »']],
    core: ['Le cœur de navigation de l’Argo. Il contient la position exacte du Chœur.', 'La capitaine a laissé une dernière phrase : « Si vous lisez ceci, ne l’écoutez pas. »'] },
  { id: 'nomade', name: 'Le Nomade', pos: SITES.derelict.pos, seed: 3, level: 1, reward: 4200, tint: [3, 1.2, .2], small: true,
    desc: 'L’épave où Sacha avait caché ses notes.',
    logs: [['Notes de Sacha : « Si on lit ça, c’est que j’ai encore eu raison de me méfier. »'], ['« Halden ne veut pas la Clé pour s’en servir. Il veut qu’on le croie capable de s’en servir. »'], ['« Petite pensée pour ma famille : La Pie tire un peu à gauche. Ne le dis à personne. »']],
    core: ['La réserve personnelle de Sacha. Des crédits, et une photo de vous, enfant, aux commandes d’un simulateur.'] }
];
function wreckExterior(w) {
  const g = new THREE.Group(), h = [], n = [], r = seeded(w.seed * 31);
  const sec = list => loft(list.map(([z, wd, ht]) => ({ z, w: wd, h: ht, y: 0 })));
  h.push(paint(sec([[-170, 4, 4], [-115, 22, 15], [-40, 26, 18], [12, 15, 11]]), C.H1));
  h.push(paint(sec([[48, 12, 10], [78, 30, 21], [142, 34, 23], [160, 22, 15]]).translate(18, -12, 0), C.H2));
  for (let i = 0; i < 8; i++) { const z = 14 + i * 4.6, k = 1 - Math.abs(i - 4) * .06; h.push(paint(new THREE.TorusGeometry(14 * k, 1.1, 5, 20, TAU * (.55 + r() * .4)).rotateZ(r() * 6).translate(i * 2.2, -i * 1.4, z), C.H3)); }
  for (let i = 0; i < 130; i++) {
    const z = -125 + r() * 280;
    if (z > 8 && z < 52) continue;
    const a = r() * TAU, rad = z < 20 ? 17 : 24, off = z > 40 ? [18, -12] : [0, 0];
    h.push(paint(box(2 + r() * 8, 1 + r() * 4, 3 + r() * 14, off[0] + Math.cos(a) * rad, off[1] + Math.sin(a) * rad * .7, z, a + Math.PI / 2), r() < .5 ? C.H3 : C.HR));
    if (i % 3 === 0) n.push(paint(box(.6, .6, 2 + r() * 5, off[0] + Math.cos(a) * (rad + 2.2), off[1] + Math.sin(a) * (rad + 2.2) * .7, z), r() < .6 ? dim(w.tint, .7) : dim(C.OR, .5)));
  }
  for (const [x, y, z, len] of [[0, 18, -70, 46], [0, 15, -30, 28], [18, 8, 105, 52], [-22, 0, -50, 30], [40, -14, 100, 34]]) { h.push(paint(bar([x, y, z], [x * 1.5, y + len * .7, z + 8], 2.6), C.H2)); n.push(paint(ball(1.3, x * 1.5, y + len * .7 + 1.5, z + 8), C.RD)); }
  meshPair(g, h, n, [.25, .35, .8], .08, .25);
  if (w.small) g.scale.setScalar(.01);
  g.position.copy(w.pos);
  g.rotation.set(r() * .5 - .25, r() * 6, r() * .5 - .25);
  return g;
}
for (const w of WRECKS) if (!w.small) { w.mesh = wreckExterior(w); scene.add(w.mesh); w.mesh.updateMatrixWorld(true); }

function sentry(place, x, z, level, cell) {
  const g = new THREE.Group(), h = [paint(new THREE.IcosahedronGeometry(.55, 1), C.H2), paint(new THREE.TorusGeometry(.8, .1, 6, 24).rotateX(Math.PI / 2), C.H1), paint(box(.16, .16, .7, .66, 0, -.3), C.H3), paint(box(.16, .16, .7, -.66, 0, -.3), C.H3)];
  meshPair(g, h, [paint(ball(.2, 0, 0, -.5), C.RD), paint(hoop(.34, .03, 0, 0, -.52, 20), C.RD), paint(ball(.07, 0, .6, 0), C.OR)], [1, .2, .1], 1.4, .6);
  place.group.add(g);
  const s = { g, p: g.position, alive: true, hp: 2 + level, max: 2 + level, fireT: rand(1, 2.2), phase: rand(0, 6), home: new V3(x, 2.3, z), cell, awake: false };
  s.p.copy(s.home);
  s.hurt = () => {
    s.awake = true;
    sparkAt(s.p, 1, .5, .2, 6, 8);
    if (--s.hp > 0) return Sound.fx.hit();
    s.alive = false; g.visible = false;
    explode(s.p, .22, false); Sound.fx.boom(.5);
    const cr = 60 * level; earn(cr); toast(`Sentinelle détruite : +${cr} CR`);
  };
  place.sentries.push(s);
  return s;
}
const clearLine = (a, b, walls) => { for (let i = 1; i < 12; i++) { const x = lerp(a.x, b.x, i / 12), z = lerp(a.z, b.z, i / 12); if (walls.some(w => !w.thin && x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && (w.h ?? 99) > 2)) return false; } return true; };
function updateSentries(dt) {
  const place = foot.place;
  for (const s of place.sentries) {
    if (!s.alive) continue;
    const d = Math.hypot(foot.p.x - s.p.x, foot.p.z - s.p.z);
    const sees = d < 24 && clearLine(s.p, foot.p, place.walls);
    if (sees) s.awake = true;
    let tx = s.home.x + Math.cos(worldTime * .6 + s.phase) * 2.6, tz = s.home.z + Math.sin(worldTime * .6 + s.phase) * 2.6;
    if (s.awake && sees && d > 7.5) { tx = foot.p.x; tz = foot.p.z; }
    else if (s.awake && sees) { tx = s.p.x + Math.cos(worldTime + s.phase) * 2; tz = s.p.z + Math.sin(worldTime + s.phase) * 2; }
    const dx = tx - s.p.x, dz = tz - s.p.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l, 3.4 * dt);
    const nx = s.p.x + dx / l * v, nz = s.p.z + dz / l * v;
    if (!place.walls.some(w => nx > w.x0 - .6 && nx < w.x1 + .6 && nz > w.z0 - .6 && nz < w.z1 + .6 && (w.h ?? 99) > 2)) { s.p.x = nx; s.p.z = nz; }
    s.p.y = 2.3 + Math.sin(worldTime * 2.4 + s.phase) * .25;
    s.g.rotation.y = Math.atan2(s.p.x - foot.p.x, s.p.z - foot.p.z);
    if (sees && (s.fireT -= dt) <= 0) {
      s.fireT = rand(1.3, 2.3);
      const aim = tmp.set(foot.p.x, foot.p.y + 1.3, foot.p.z).sub(s.p).normalize();
      spawnFootShot(tmp2.copy(s.p).addScaledVector(aim, .9), aim, true);
      Sound.fx.enemyShot();
    }
  }
}
function buildWreckDeck(w) {
  const COLS = w.small ? 3 : 5, ROWS = w.small ? 4 : 6, S = 12, H = 6.4, rnd = seeded(w.seed * 101);
  const group = new THREE.Group(), h = [], n = [], walls = [], spots = [];
  const key = (i, j) => i + ',' + j, links = new Set(), mid = (COLS - 1) / 2;
  const link = (a, b) => { links.add(a + '|' + b); links.add(b + '|' + a); };
  const nbrs = (i, j) => [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && a < COLS && b >= 0 && b < ROWS);
  const seen = new Set([key(mid, 0)]), stack = [[mid, 0]];
  while (stack.length) {
    const [i, j] = stack[stack.length - 1], free = nbrs(i, j).filter(([a, b]) => !seen.has(key(a, b)));
    if (!free.length) { stack.pop(); continue; }
    const [a, b] = free[Math.floor(rnd() * free.length)];
    link(key(i, j), key(a, b)); seen.add(key(a, b)); stack.push([a, b]);
  }
  for (let k = 0; k < (w.small ? 2 : 7); k++) { const i = Math.floor(rnd() * COLS), j = Math.floor(rnd() * ROWS), list = nbrs(i, j), [a, b] = list[Math.floor(rnd() * list.length)]; link(key(i, j), key(a, b)); }
  const depth = new Map([[key(mid, 0), 0]]), queue = [[mid, 0]];
  while (queue.length) { const [i, j] = queue.shift(); for (const [a, b] of nbrs(i, j)) if (links.has(key(i, j) + '|' + key(a, b)) && !depth.has(key(a, b))) { depth.set(key(a, b), depth.get(key(i, j)) + 1); queue.push([a, b]); } }
  const far = [...depth.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
  const cx = i => (i - mid) * S, cz = j => -j * S;
  const slab = (x, z, wd, dp, broken) => {
    h.push(paint(box(wd, H, dp, x, H / 2, z), broken ? C.HR : C.H1));
    const along = wd > dp;
    n.push(paint(box(along ? wd : dp + .04, .07, along ? dp + .04 : wd > 1 ? wd : .04, x, H - .7, z, 0), [.0, .0, .0]));
    n.push(paint(box(along ? wd * .9 : wd + .06, .06, along ? dp + .06 : dp * .9, x, .35, z), dim(w.tint, .2)));
    if (rnd() < .3) n.push(paint(box(along ? 1.6 : wd + .08, .9, along ? dp + .08 : 1.6, x, 3.1, z), dim(rnd() < .5 ? C.RD : w.tint, .22)));
    walls.push(boxWall(x, z, wd, dp));
  };
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    const x = cx(i), z = cz(j);
    h.push(paint(box(S, .4, S, x, -.2, z), (i + j) % 2 ? C.H3 : [.06, .06, .1]));
    for (let k = -4; k <= 4; k += 4) n.push(paint(box(S - 1, .015, .05, x, .012, z + k), dim(w.tint, .05)));
    if (i < COLS - 1 && !links.has(key(i, j) + '|' + key(i + 1, j))) slab(x + S / 2, z, .9, S + .9, rnd() < .3);
    if (j < ROWS - 1 && !links.has(key(i, j) + '|' + key(i, j + 1))) slab(x, z - S / 2, S + .9, .9, rnd() < .3);
    if (i === 0) slab(x - S / 2, z, .9, S + .9);
    if (i === COLS - 1) slab(x + S / 2, z, .9, S + .9);
    if (j === 0) slab(x, z + S / 2, S + .9, .9);
    if (j === ROWS - 1) slab(x, z - S / 2, S + .9, .9);
    h.push(paint(box(.5, .5, S, x - 3, H + .1, z), C.H3), paint(box(S, .4, .5, x, H + .2, z + 3), C.H3));
    if (rnd() < .55) n.push(paint(box(2.2, .06, .3, x + (rnd() - .5) * 4, H - .15, z + (rnd() - .5) * 4), dim(rnd() < .4 ? C.RD : [1.4, 1.8, 2.4], .45)));
    for (let k = 0; k < 3; k++) { const s = .25 + rnd() * .7; h.push(paint(box(s * 2, s * .5, s, x + (rnd() < .5 ? -1 : 1) * (4 + rnd()), s * .2, z + (rnd() < .5 ? -1 : 1) * (4 + rnd()), rnd() * 6), C.HR)); }
  }
  meshPair(group, h, n, [.05, .07, .16], .5, .03);
  deck.add(group);
  const place = makePlace({
    scene: deck, group, walls, spots, ceil: H, armed: true, dark: true, gravity: 9, camDist: 5.6, title: w.name,
    spawn: new V3(cx(mid), 0, 2.5), yaw: 0,
    goal: () => G.zones['core-' + w.id] ? 'Regagnez le sas' : 'Trouvez le cœur de l’épave'
  });
  const cells = [...depth.keys()].map(k => k.split(',').map(Number)).filter(([i, j]) => !(i === mid && j === 0) && !(i === far[0] && j === far[1]));
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const takeCell = () => cells.pop() || [mid, 1];
  /* sas */
  n.length = 0;
  const lock = new THREE.Mesh(new THREE.TorusGeometry(2.6, .14, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(.2, 2.2, 1) }));
  lock.position.set(cx(mid), 2.8, S / 2 - .6); group.add(lock);
  spots.push({ p: new V3(cx(mid), 0, 3.6), r: 3.4, label: 'REGAGNER LE VAISSEAU', marker: { label: 'Sas', color: '#4dffa6', lift: 4 }, fn: () => exitFoot() });
  /* caisses */
  for (let c = 0; c < (w.small ? 2 : 5); c++) {
    const [i, j] = takeCell(), p = new V3(cx(i) + (rnd() - .5) * 5, 0, cz(j) + (rnd() - .5) * 5), k = `w-${w.id}-c${c}`;
    const box3 = crateModel(); box3.scale.setScalar(1.5); box3.position.set(p.x, .8, p.z); group.add(box3);
    box3.visible = !G.zones[k];
    walls.push({ ...boxWall(p.x, p.z, 1.6, 1.6, 1.4), thin: true });
    spots.push({ p, r: 2.8, label: 'OUVRIR LA CAISSE', visible: () => !G.zones[k], marker: { label: 'Caisse', color: '#ffd070', lift: 2.4 },
      fn: () => {
        G.zones[k] = true; box3.visible = false;
        if (Math.random() < .35) { const kinds = Object.keys(MODULES); takeModule({ t: kinds[Math.floor(Math.random() * kinds.length)], r: w.level > 1 ? 2 : 1 }); Sound.fx.loot(2); }
        else { const cr = Math.round((400 + Math.random() * 500) * w.level * rewardK()); earn(cr); Sound.fx.cash(); toast(`Caisse : +${fmt(cr)} CR`); }
        sparkAt(tmp.set(p.x, 1.4, p.z), 1, .8, .3, 16, 8); saveGame();
      } });
  }
  /* journaux */
  w.logs.forEach((lines, l) => {
    const [i, j] = takeCell(), p = new V3(cx(i) + (rnd() - .5) * 6, 0, cz(j) + (rnd() - .5) * 6);
    const tab = new THREE.Mesh(new THREE.BoxGeometry(.9, .6, .08), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .5, 2.4) }));
    tab.position.set(p.x, 1.3, p.z); group.add(tab);
    place.tablets ||= []; place.tablets.push(tab);
    spots.push({ p, r: 2.8, label: 'LIRE LE JOURNAL', marker: { label: 'Journal', color: '#b88cff', lift: 2.4 }, fn: () => { if (comms.cur) return skipLine(); G.zones[`w-${w.id}-l${l}`] = true; Sound.fx.radio(); say(lines.map(t => ['echo', t])); } });
  });
  /* câbles sous tension */
  const cables = [];
  for (let c = 0; c < (w.small ? 2 : 6); c++) {
    const [i, j] = takeCell(), x = cx(i) + (rnd() - .5) * 4, z = cz(j) + (rnd() - .5) * 4;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 3.6, 5), new THREE.MeshStandardMaterial({ color: 0x20242e, roughness: .5, metalness: .7 }));
    rod.position.set(x, H - 1.8, z); group.add(rod);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial()); tip.position.set(x, H - 3.7, z); group.add(tip);
    cables.push({ x, z, tip, phase: rnd() * 6 });
    cells.unshift([i, j]);
  }
  /* sentinelles */
  const deep = [...depth.entries()].filter(([, d]) => d > 2).map(([k]) => k.split(',').map(Number));
  for (let s = 0; s < (w.small ? 3 : 4 + w.level * 2) && deep.length; s++) { const [i, j] = deep[Math.floor(rnd() * deep.length)]; sentry(place, cx(i) + (rnd() - .5) * 5, cz(j) + (rnd() - .5) * 5, w.level); }
  /* le cœur */
  const core = new THREE.Group(), cp = new V3(cx(far[0]), 0, cz(far[1]));
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.9, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(...dim(w.tint, .8)) }));
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.7, .06, 6, 40), gem.material), ringB = ringA.clone();
  core.add(gem, ringA, ringB); core.position.set(cp.x, 2.6, cp.z); group.add(core);
  core.visible = !G.zones['core-' + w.id];
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2, .8, 8), new THREE.MeshStandardMaterial({ color: 0x2a2f42, metalness: .8, roughness: .35 }));
  plinth.position.set(cp.x, .4, cp.z); group.add(plinth);
  walls.push({ ...boxWall(cp.x, cp.z, 3, 3, .9), thin: true });
  spots.push({ p: cp, r: 3.8, label: 'RÉCUPÉRER LE CŒUR', visible: () => !G.zones['core-' + w.id], marker: { label: 'Signal', color: '#8fd8ff', lift: 4 },
    fn: () => {
      G.zones['core-' + w.id] = true; core.visible = false;
      const pay = Math.round(w.reward * rewardK());
      earn(pay); gainXP(400); note('wreck');
      Sound.fx.level(); fx.flash = .7; fx.flashColor.set(.6, .7, 1);
      banner('CŒUR RÉCUPÉRÉ', `+ ${fmt(pay)} CR · les sentinelles s’éveillent`, '#8fd8ff', 3400);
      say(w.core.map(t => ['echo', t]));
      for (let s = 0; s < 2 + w.level; s++) sentry(place, cp.x + rand(-4, 4), cp.z + rand(-4, 4), w.level).awake = true;
      emit('core', w.id); saveGame();
    } });
  let zap = 0;
  place.tick = dt => {
    updateSentries(dt);
    zap -= dt;
    for (const c of cables) {
      const live = Math.sin(worldTime * 2.2 + c.phase) > 0;
      c.tip.material.color.setRGB(...(live ? [1.2, 2.2, 3.4] : [.2, .25, .4]));
      if (live && Math.random() < dt * 14) sparks.spawn(c.x, H - 3.7, c.z, rand(-3, 3), rand(-7, -1), rand(-3, 3), rand(.2, .5), rand(.2, .5), .5, .8, 1, 2);
      if (live && zap <= 0 && Math.hypot(foot.p.x - c.x, foot.p.z - c.z) < 1.4 && foot.p.y < 2.6) { zap = .7; hurtHero(12); toast('Câble sous tension !'); }
    }
    core.rotation.y = worldTime; ringA.rotation.x = worldTime * 1.4; ringB.rotation.z = worldTime * 1.1;
    for (const t of place.tablets || []) { t.rotation.y = worldTime * 1.3; t.position.y = 1.3 + Math.sin(worldTime * 2) * .12; }
  };
  place.exit = () => { deck.remove(group); disposeGroup(group); player.invuln = 2; };
  return place;
}
function enterWreck(w) {
  if (mode !== 'flight' || env !== 'space') return;
  dropCruise(); player.auto = null; player.vel.set(0, 0, 0); player.throttle = 0;
  clearCombat(); clearComms();
  enterFoot(buildWreckDeck(w));
  banner(w.name.toUpperCase(), 'Gravité faible · lampe allumée · arme prête', '#8fd8ff', 2800);
  G.zones['seen-' + w.id] = true;
}
ACTIONS.push(() => {
  for (const w of WRECKS) {
    if (w.pos.distanceTo(player.pos) > (w.small ? 95 : 360)) continue;
    if (enemies.some(e => !e.passive && e.p.distanceTo(player.pos) < 420) || mines.some(m => m.alive && m.p.distanceTo(player.pos) < 90)) return null;
    return [`EXPLORER · ${w.name.toUpperCase()}`, () => enterWreck(w)];
  }
  return null;
});
DESTINATIONS.push(() => WRECKS.filter(w => !w.small && systemAt(w.pos) === here()).map(w => ({ type: 'wreck', name: w.name, desc: w.desc + ' Explorable à pied.', p: w.pos, color: '#ffd070' })));
hook('markers', () => {
  if (env !== 'space' || enemies.length) return;
  for (const w of WRECKS) {
    const d = w.pos.distanceTo(player.pos);
    if (!w.small && d > 380 && d < 7000) mark(w.pos, 'place', w.name, '#ffd070', false);
  }
});
hook('flight', () => {                                    // on ne traverse pas les grandes coques
  if (env !== 'space') return;
  for (const w of WRECKS) {
    if (w.small || w.pos.distanceTo(player.pos) > 260) continue;
    for (const z of [-110, -60, -10]) pushOut(tmp3.set(0, 0, z).applyMatrix4(w.mesh.matrixWorld), 24, .08);
    for (const z of [85, 135]) pushOut(tmp3.set(18, -12, z).applyMatrix4(w.mesh.matrixWorld), 30, .08);
  }
});

/* ---------- Boutons : marcher en station, sortir du vaisseau ---------- */
$('swalk').addEventListener('click', e => { Sound.init(); enterStationDeck(); e.currentTarget.blur(); });
$('btnout').addEventListener('click', e => { Sound.init(); leaveShip(); e.currentTarget.blur(); });
hook('hud', () => { const can = mode === 'landed' && !loadingCargo; $('btnout').classList.toggle('hidden', !can); $('hud').classList.toggle('canout', can); });
hook('newGame', g => { g.quests = {}; });
hook('reset', () => { exitFoot(true); town = null; });
