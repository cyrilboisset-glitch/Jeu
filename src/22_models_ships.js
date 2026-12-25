/* ============================================================ Vaisseaux du joueur : trois châssis détaillés, peinture et équipements visibles */
const v3 = (x, y, z) => new V3(x, y, z);
const PART_KEYS = ['hull', 'armor', 'accent', 'dark', 'glass', 'cyan', 'magenta', 'orange', 'screen', 'glow', 'white'];
const emptyParts = () => Object.fromEntries(PART_KEYS.map(k => [k, []]));

function assembleShip(parts, paint, hurt = null) {
  const ship = new THREE.Group(), mats = {}, solids = [];
  const std = o => new THREE.MeshStandardMaterial(o);
  const neon = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) });
  const make = {
    hull:    () => hullShader(new THREE.MeshPhysicalMaterial({ color: paint.hull, metalness: .3, roughness: .5, clearcoat: .35, clearcoatRoughness: .28, envMapIntensity: 1.25 }), { dens: 1.05, lights: .02, hurt }),
    armor:   () => hullShader(new THREE.MeshPhysicalMaterial({ color: paint.armor, metalness: .18, roughness: .42, clearcoat: .45, clearcoatRoughness: .22, envMapIntensity: 1.2 }), { dens: 1.35, hurt }),
    accent:  () => hullShader(new THREE.MeshPhysicalMaterial({ color: paint.accent, metalness: .22, roughness: .38, clearcoat: .6, clearcoatRoughness: .18, envMapIntensity: 1.2 }), { dens: 1.5, hurt }),
    dark:    () => hullShader(std({ color: 0x14161b, metalness: .82, roughness: .42, envMapIntensity: 1.3 }), { wear: .7, hurt }),
    glass:   () => std({ color: 0x05080c, metalness: .95, roughness: .04, envMapIntensity: 3, transparent: true, opacity: .82, depthWrite: false }),
    cyan:    () => neon(paint.neon.map(v => v * .5)),
    magenta: () => neon(paint.neon2.map(v => v * .5)),
    orange:  () => neon([1.5, .5, .05]),
    screen:  () => neon([.2, 1.2, .8]),
    glow:    () => throatMat(),
    white:   () => hullShader(std({ color: 0xd4d8de, metalness: .1, roughness: .5 }), {})
  };
  for (const key of PART_KEYS) {
    const list = parts[key];
    if (!list || !list.length) continue;
    const geo = mergeGeometries(list.map(g => {
      const n = g.index ? g.toNonIndexed() : g;
      n.clearGroups();
      if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
      return n;
    }));
    const mesh = new THREE.Mesh(geo, mats[key] = make[key]());
    if (key === 'glass') mesh.renderOrder = 2;
    if (key === 'hull' || key === 'armor' || key === 'accent' || key === 'dark') solids.push(geo);
    ship.add(mesh);
  }
  if (solids.length) {
    const shell = new THREE.BufferGeometry().setAttribute('position', mergeGeometries(solids.map(g => new THREE.BufferGeometry().setAttribute('position', g.attributes.position))).attributes.position);
    shadeWith(shell, ...ship.children);
  }
  ship.userData.mats = mats;
  return ship;
}

/* ---------- « La Pie », le courrier de Sacha ---------- */
function pieShip() {
  const p = emptyParts();
  const hullSec = [
    { z: -2.55, w: .015, h: .015, y: -.04 }, { z: -2.25, w: .09, h: .07, y: -.03 }, { z: -1.9, w: .18, h: .13, y: -.02 }, { z: -1.45, w: .25, h: .17, y: -.005 },
    { z: -1.0, w: .34, h: .22, y: .01 }, { z: -.55, w: .42, h: .27, y: .025 }, { z: -.1, w: .5, h: .33, y: .045 }, { z: .4, w: .56, h: .34, y: .05 },
    { z: .8, w: .55, h: .33, y: .05 }, { z: 1.15, w: .46, h: .28, y: .045 }, { z: 1.45, w: .36, h: .24, y: .04 }, { z: 1.7, w: .22, h: .17, y: .04 }];
  p.hull.push(loft(hullSec));
  p.accent.push(loft([{ z: -1.5, w: .05, h: .04, y: -.16 }, { z: -.6, w: .24, h: .13, y: -.19 }, { z: .7, w: .3, h: .15, y: -.2 }, { z: 1.4, w: .1, h: .07, y: -.14 }]));   // quille
  const canopy = [{ z: -1.38, w: .02, h: .02, y: .16 }, { z: -1.0, w: .15, h: .13, y: .25 }, { z: -.55, w: .215, h: .2, y: .33 }, { z: -.1, w: .2, h: .18, y: .37 }, { z: .3, w: .11, h: .08, y: .37 }];
  p.glass.push(loft(canopy));
  canopyFrame(p, canopy, -1.36, .28);
  cockpitInside(p, .33, -.52);
  p.armor.push(loft([{ z: .26, w: .14, h: .1, y: .36 }, { z: .8, w: .2, h: .15, y: .35 }, { z: 1.45, w: .08, h: .06, y: .27 }]));                              // dos
  vents(p, 0, .51, .55, .2, 6, .09);
  antenna(p, .1, .46, .92, .34);
  p.dark.push(bar([0, -.04, -2.95], [0, -.04, -2.5], .013), ball(.1, 0, -.2, -1.35, 14, 10), box(.2, .07, .3, 0, -.24, -.95));
  p.magenta.push(ball(.022, 0, -.04, -2.97), hoop(.1, .008, 0, -.2, -1.35, 20).rotateX(0));
  p.cyan.push(ball(.035, 0, -.3, -1.38, 8, 6));
  hullGreebles(p, hullSec, 11, 90, -1.75, 1.6, undefined, 1, [-1.45, .35]);
  hullGreebles(p, hullSec, 12, 34, -1.0, 1.4, [2, 5]);
  hullGreebles(p, hullSec, 13, 26, -.9, 1.3, [3, 4], 1.3);
  hullStrip(p.cyan, hullSec, 2.0, -2.0, -.2, .011);
  hullStrip(p.magenta, hullSec, 6.0, -2.0, -.2, .011);
  hullStrip(p.dark, hullSec, 1.5, -1.6, 1.5, .012); hullStrip(p.dark, hullSec, 6.5, -1.6, 1.5, .012);

  for (const s of [-1, 1]) {
    const wing = [[s*.38, -.45], [s*2.1, .55], [s*2.2, 1.25], [s*1.55, 1.05], [s*1.1, 1.4], [s*.45, 1.2]];
    p.hull.push(plate(wing, .07, -.09));
    plateGreebles(p, wing, -.05, 30 + s, 46);
    plateGreebles(p, wing, -.135, 40 + s, 22);
    p.armor.push(plate([[s*.55, .05], [s*1.75, .72], [s*1.7, .92], [s*.7, .95]], .05, -.028));
    plateGreebles(p, [[s*.55, .05], [s*1.75, .72], [s*1.7, .92], [s*.7, .95]], .004, 50 + s, 16);
    p.dark.push(bar([s*.42, -.09, -.47], [s*2.1, -.09, .53], .034), bar([s*.5, -.04, .25], [s*1.95, -.045, 1.0], .011));
    p.white.push(box(.05, .006, .5, s*1.45, -.046, .72), box(.02, .006, .34, s*1.55, -.046, .78));
    // canards
    const canard = [[s*.2, -1.55], [s*.82, -1.0], [s*.8, -.82], [s*.27, -.9]];
    p.armor.push(plate(canard, .035, -.04));
    p.cyan.push(bar([s*.24, -.03, -1.5], [s*.81, -.03, -.99], .009));
    plateGreebles(p, canard, -.018, 60 + s, 6);
    // nacelles moteur
    p.armor.push(tube([[.001, -.75], [.14, -.66], [.27, -.3], [.3, .55], [.25, 1.2], [.23, 1.42]], s*.62, -.02, 0, 24));
    p.dark.push(tube([[.001, -.84], [.09, -.76], [.14, -.66], [.001, -.66]], s*.62, -.02, 0, 16));
    p.dark.push(hoop(.235, .028, s*.62, -.02, -.42, 28), hoop(.305, .016, s*.62, -.02, .18, 28), hoop(.29, .016, s*.62, -.02, .9, 28));
    p.cyan.push(hoop(.208, .008, s*.62, -.02, -.47, 28));
    p.magenta.push(hoop(.302, .009, s*.62, -.02, .62, 32));
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU + .2;
      p.dark.push(box(.05, .022, .3, 0, 0, 0).translate(0, .31, 0).rotateZ(a).translate(s*.62, -.02, .4));
    }
    nozzle(p, s*.62, -.02, 1.64, .2);
    // canons de bout d'aile
    cannon(p, s*2.12, -.1, -.52, 1.05, .044);
    p.armor.push(tube([[.001, .5], [.07, .55], [.11, .8], [.11, 1.3], [.05, 1.52], [.001, 1.52]], s*2.14, -.1, 0, 12));
    // dérives inclinées
    const angle = s > 0 ? 1.15 : Math.PI - 1.15;
    p.hull.push(finPlate([[0, .65], [.62, 1.25], [.66, 1.62], [0, 1.45]], angle, s*.72, .2));
    p.accent.push(finPlate([[.18, .95], [.5, 1.26], [.52, 1.46], [.18, 1.4]], angle, s*.72, .2, .056));
    const tip = [s*(.72 + .62*.408), .2 + .62*.913];
    p.magenta.push(bar([tip[0], tip[1], 1.27], [tip[0] + s*.016, tip[1] + .037, 1.62], .02), bar([s*.73, .22, .66], [tip[0], tip[1], 1.25], .011));
    p.dark.push(box(.03, .03, .2, tip[0], tip[1] + .01, 1.68));
    // néons et marquages
    p.cyan.push(bar([s*.4, -.05, -.45], [s*2.09, -.05, .545], .013));
    p.orange.push(bar([s*1.55, -.09, 1.06], [s*1.12, -.09, 1.39], .014), box(.16, .008, .04, s*1.3, -.044, .84), box(.11, .008, .04, s*1.24, -.044, .93));
    p.cyan.push(box(.022, .022, .72, s*.9, .02, .4));
    // mécanique
    for (let i = 0; i < 5; i++) p.dark.push(box(.3, .045, .042, s*.62, .27, .55 + i*.12));
    p.dark.push(box(.12, .12, .34, s*.47, .16, -.05), box(.5, .09, .2, s*1.0, -.12, .7), bar([s*.34, .2, -.2], [s*.55, .24, .5], .022), bar([s*.55, .24, .5], [s*.6, .26, 1.3], .022), bar([s*.42, -.22, .1], [s*.62, -.3, 1.2], .026));
    p.armor.push(box(.18, .08, .24, s*.3, -.26, .2), box(.1, .05, .18, s*.34, .3, .2));
    rcs(p, s*.29, -.01, -1.55, s);
    p.orange.push(box(.012, .05, .012, s*.31, .1, -1.2));
  }
  nozzle(p, 0, .04, 1.8, .15, 10);
  p.dark.push(tube([[.16, 1.5], [.19, 1.66]], 0, .04, 0, 20));
  return p;
}

/* ---------- Faucon : chasseur à ailes en flèche inversée ---------- */
function falconShip() {
  const p = emptyParts();
  const hullSec = [{ z: -3.0, w: .015, h: .015, y: -.03 }, { z: -2.55, w: .09, h: .07, y: -.02 }, { z: -2.0, w: .18, h: .14, y: 0 }, { z: -1.3, w: .27, h: .2, y: .01 },
    { z: -.6, w: .36, h: .26, y: .02 }, { z: 0, w: .44, h: .29, y: .025 }, { z: .6, w: .5, h: .3, y: .03 }, { z: 1.45, w: .42, h: .25, y: .02 }, { z: 1.9, w: .28, h: .17, y: .02 }];
  p.hull.push(loft(hullSec));
  p.accent.push(loft([{ z: -2.0, w: .05, h: .04, y: -.12 }, { z: -.8, w: .22, h: .12, y: -.16 }, { z: .8, w: .28, h: .14, y: -.16 }, { z: 1.6, w: .09, h: .06, y: -.11 }]));
  const canopy = [{ z: -1.7, w: .02, h: .02, y: .12 }, { z: -1.25, w: .14, h: .12, y: .2 }, { z: -.8, w: .2, h: .19, y: .28 }, { z: -.3, w: .18, h: .17, y: .32 }, { z: .2, w: .1, h: .08, y: .31 }];
  p.glass.push(loft(canopy));
  canopyFrame(p, canopy, -1.68, .18);
  cockpitInside(p, .28, -.76);
  p.armor.push(loft([{ z: .15, w: .12, h: .09, y: .31 }, { z: .8, w: .17, h: .13, y: .3 }, { z: 1.7, w: .06, h: .05, y: .2 }]));
  vents(p, 0, .43, .6, .17, 7, .085);
  antenna(p, -.09, .4, 1.1, .3);
  hullGreebles(p, hullSec, 21, 84, -2.3, 1.8, undefined, 1, [-1.75, .25]);
  hullGreebles(p, hullSec, 22, 30, -1.4, 1.6, [2, 5]);
  hullGreebles(p, hullSec, 23, 20, -1.0, 1.4, [3, 4], 1.2);
  hullStrip(p.cyan, hullSec, 2.0, -2.6, -.3, .01); hullStrip(p.cyan, hullSec, 6.0, -2.6, -.3, .01);
  hullStrip(p.dark, hullSec, 1.4, -2.1, 1.7, .011); hullStrip(p.dark, hullSec, 6.6, -2.1, 1.7, .011);
  p.magenta.push(bar([0, -.04, -3.02], [0, 0, -2.6], .016));
  p.dark.push(bar([0, -.04, -3.35], [0, -.03, -2.95], .01), box(.26, .09, .9, 0, -.25, .2));

  for (const s of [-1, 1]) {
    const wing = [[s*.35, .75], [s*1.95, -.95], [s*2.12, -.72], [s*1.66, .85], [s*.95, 1.5], [s*.4, 1.6]];
    p.hull.push(plate(wing, .065, -.07));
    plateGreebles(p, wing, -.033, 70 + s, 44);
    plateGreebles(p, wing, -.11, 75 + s, 18);
    const inner = [[s*.45, .8], [s*1.5, -.3], [s*1.35, .55], [s*.55, 1.25]];
    p.armor.push(plate(inner, .045, -.012));
    plateGreebles(p, inner, .02, 80 + s, 16);
    p.accent.push(plate([[s*.2, -1.9], [s*.9, -1.45], [s*.86, -1.28], [s*.25, -1.35]], .035, -.02));
    p.cyan.push(bar([s*.24, -.01, -1.85], [s*.89, -.01, -1.44], .009));
    p.dark.push(bar([s*.38, -.07, .73], [s*1.95, -.07, -.93], .03), bar([s*.55, -.02, .95], [s*1.75, -.025, -.35], .01));
    p.white.push(box(.045, .006, .42, s*1.62, -.03, .05), box(.018, .006, .3, s*1.72, -.03, -.05));
    p.armor.push(tube([[.001, -.2], [.2, -.05], [.31, .7], [.29, 1.55], [.25, 1.9]], s*.56, -.03, 0, 24));
    p.dark.push(tube([[.001, -.3], [.13, -.2], [.2, -.05], [.001, -.05]], s*.56, -.03, 0, 16));
    p.dark.push(hoop(.245, .022, s*.56, -.03, .22, 28), hoop(.315, .016, s*.56, -.03, .75, 28), hoop(.3, .016, s*.56, -.03, 1.45, 28));
    p.magenta.push(hoop(.314, .009, s*.56, -.03, 1.15, 32));
    nozzle(p, s*.56, -.03, 2.12, .26, 14);
    cannon(p, s*1.98, -.07, -1.02, 1.1, .046);
    p.armor.push(tube([[.001, -.05], [.075, .02], [.09, .5], [.085, 1.0], [.001, 1.12]], s*1.98, -.07, 0, 12));
    const angle = s > 0 ? 1.0 : Math.PI - 1.0;
    p.accent.push(finPlate([[0, .7], [.85, 1.55], [.9, 1.95], [0, 1.6]], angle, s*.55, .18));
    p.armor.push(finPlate([[.2, 1.05], [.66, 1.5], [.7, 1.72], [.2, 1.55]], angle, s*.55, .18, .054));
    const tip = [s*(.55 + .85*.54), .18 + .85*.84];
    p.magenta.push(bar([tip[0], tip[1], 1.56], [tip[0] + s*.02, tip[1] + .03, 1.94], .02), bar([s*.57, .2, .72], [tip[0], tip[1], 1.55], .01));
    p.cyan.push(bar([s*.4, -.025, .72], [s*1.94, -.03, -.93], .012));
    p.orange.push(bar([s*1.66, -.05, .83], [s*.98, -.05, 1.48], .014), box(.22, .008, .04, s*1.1, -.028, .5), box(.15, .008, .04, s*1.02, -.028, .62));
    for (let i = 0; i < 5; i++) p.dark.push(box(.3, .045, .045, s*.56, .265, .6 + i*.14));
    p.cyan.push(box(.02, .02, .7, s*.86, .02, .95));
    p.dark.push(bar([s*.3, .18, -.1], [s*.5, .24, .6], .02), bar([s*.4, -.2, .2], [s*.56, -.3, 1.5], .024));
    rcs(p, s*.26, 0, -1.9, s);
  }
  return p;
}

/* ---------- Atlas : cargo blindé ---------- */
function atlasShip() {
  const p = emptyParts();
  const hullSec = [{ z: -2.6, w: .3, h: .18, y: 0 }, { z: -2.2, w: .5, h: .34, y: .01 }, { z: -1.8, w: .66, h: .46, y: .02 }, { z: -.2, w: .76, h: .52, y: .02 },
    { z: 1.5, w: .74, h: .5, y: 0 }, { z: 2.2, w: .52, h: .36, y: 0 }];
  p.hull.push(loft(hullSec));
  p.armor.push(loft([{ z: -1.9, w: .12, h: .08, y: .5 }, { z: -1.3, w: .42, h: .3, y: .56 }, { z: -.55, w: .34, h: .2, y: .56 }, { z: .1, w: .16, h: .1, y: .54 }]));
  const canopy = [{ z: -2.14, w: .1, h: .05, y: .55 }, { z: -1.85, w: .3, h: .16, y: .7 }, { z: -1.5, w: .36, h: .2, y: .78 }, { z: -1.15, w: .24, h: .12, y: .78 }];
  p.glass.push(loft(canopy));
  canopyFrame(p, canopy, -2.12, -1.18);
  cockpitInside(p, .72, -1.62);
  hullGreebles(p, hullSec, 31, 130, -2.3, 2.0, [0, 1, 6, 7], 1.5);
  hullGreebles(p, hullSec, 32, 50, -1.6, 1.8, [2, 5], 1.3);
  hullGreebles(p, hullSec, 33, 40, -1.6, 1.8, [3, 4], 1.7);
  hullStrip(p.dark, hullSec, 1.0, -2.4, 2.0, .022); hullStrip(p.dark, hullSec, 7.0, -2.4, 2.0, .022);
  hullStrip(p.cyan, hullSec, 2.0, -2.45, -.7, .016); hullStrip(p.cyan, hullSec, 6.0, -2.45, -.7, .016);
  for (let z = -1.5; z <= 1.5; z += .6) p.armor.push(box(.5, .05, .1, 0, .55, z));
  vents(p, 0, .53, .7, .42, 9, .1);
  antenna(p, -.22, .55, .2, .55); antenna(p, .3, .52, 1.3, .3);
  p.dark.push(bar([0, .5, .4], [0, 1.05, .9], .016), box(.7, .1, 1.6, 0, -.55, .2), box(.3, .1, .3, .2, .58, .6), bar([0, 1.05, .9], [.0, 1.05, .55], .012));
  p.armor.push(new THREE.SphereGeometry(.16, 16, 8, 0, TAU, 0, Math.PI / 2).translate(-.3, .5, .85));
  p.magenta.push(ball(.05, 0, 1.06, .92));
  p.orange.push(box(.5, .012, .05, 0, -.61, -.5), box(.5, .012, .05, 0, -.61, .9));
  for (let i = 0; i < 9; i++) p.screen.push(box(.02, .035, .05, .755, .2, -1.2 + i*.22), box(.02, .035, .05, -.755, .2, -1.2 + i*.22));

  for (const s of [-1, 1]) {
    for (const [z, key] of [[-.45, 'accent'], [.75, 'armor']]) {
      p[key].push(box(.66, .66, 1.05, s*1.28, -.02, z));
      for (const k of [-.36, -.12, .12, .36]) p.dark.push(box(.69, .69, .045, s*1.28, -.02, z + k));
      for (const x of [-.335, .335]) for (const y of [-.335, .335]) p.dark.push(box(.07, .07, 1.1, s*1.28 + x, -.02 + y, z));
      p.orange.push(box(.02, .1, .42, s*1.625, .12, z));
      p.white.push(box(.012, .06, .26, s*1.622, -.12, z - .15));
      for (let i = 0; i < 3; i++) p.screen.push(box(.014, .03, .03, s*1.622, -.2, z + .1 + i*.07));
    }
    p.dark.push(box(.42, .12, .2, s*.85, .12, -.45), box(.42, .12, .2, s*.85, .12, .75), box(.18, .18, 2.7, s*1.28, .42, .15), box(.12, .12, 2.6, s*1.28, -.44, .15));
    for (let z = -1.0; z <= 1.3; z += .33) p.armor.push(box(.22, .22, .06, s*1.28, .42, z));
    p.dark.push(bar([s*.8, .36, -1.2], [s*1.2, .46, -1.0], .035), bar([s*.8, -.2, 1.5], [s*1.25, -.3, 1.3], .045), bar([s*.82, .28, .1], [s*.98, .42, .2], .025));
    p.armor.push(tube([[.001, -.5], [.12, -.42], [.17, .1], [.12, .25]], s*1.6, .46, -.55, 14));
    cannon(p, s*1.6, .5, -1.72, 1.0, .05);
    p.cyan.push(bar([s*1.3, .53, -1.1], [s*1.3, .53, 1.4], .016));
    p.magenta.push(bar([s*1.62, -.3, -.95], [s*1.62, -.3, 1.25], .02), bar([s*.68, .3, -1.7], [s*.77, .34, 1.4], .016));
    for (const y of [-.24, .24]) {
      nozzle(p, s*.42, y, 2.42, .2, 10);
      p.armor.push(tube([[.001, 1.5], [.24, 1.6], [.22, 2.1]], s*.42, y, 0, 18));
    }
    const wing = [[s*.5, 1.2], [s*2.2, 1.9], [s*2.15, 2.2], [s*.55, 2.0]];
    p.hull.push(plate(wing, .08, -.3));
    plateGreebles(p, wing, -.255, 90 + s, 26);
    p.dark.push(bar([s*.55, -.3, 1.22], [s*2.2, -.3, 1.9], .034));
    p.orange.push(bar([s*.6, -.26, 1.25], [s*2.2, -.26, 1.9], .015));
    for (let i = 0; i < 6; i++) p.cyan.push(box(.012, .06, .12, s*.775, .1, -1.0 + i*.3));
    rcs(p, s*.56, .1, -2.15, s); rcs(p, s*.62, .1, 1.9, s);
  }
  return p;
}

/* positions en coordonnées du modèle : tuyères, bouches de canons, volets, feux, train */
const SHIP_MODELS = {
  pie: { build: pieShip, scale: .8, engines: [v3(-.62, -.02, 1.64), v3(.62, -.02, 1.64), v3(0, .04, 1.8)], engineR: [.2, .2, .15],
    guns: [v3(-2.12, -.1, -.54), v3(2.12, -.1, -.54)], guns2: [v3(-.8, -.12, -1.15), v3(.8, -.12, -1.15)], wingX: 1.45, wingY: -.09, podX: 1.25,
    flaps: [{ pts: [[.56, 1.2], [1.05, 1.36], [1.02, 1.6], [.58, 1.46]], y: -.09, hinge: 1.27 }, { pts: [[1.6, 1.09], [2.12, 1.25], [2.06, 1.46], [1.56, 1.3]], y: -.09, hinge: 1.16 }],
    tips: v3(2.22, -.09, 1.25), strobe: v3(0, -.36, .3), gear: [v3(-.62, -.26, .75), v3(.62, -.26, .75), v3(0, -.24, -1.15)], cockpit: v3(0, .52, -.62) },
  faucon: { build: falconShip, scale: .82, engines: [v3(-.56, -.03, 2.12), v3(.56, -.03, 2.12)], engineR: [.26, .26],
    guns: [v3(-1.98, -.07, -1.04), v3(1.98, -.07, -1.04)], guns2: [v3(-.5, -.18, -1.9), v3(.5, -.18, -1.9)], wingX: 1.2, wingY: -.07, podX: 1.05,
    flaps: [{ pts: [[1.0, 1.46], [1.6, .92], [1.76, 1.1], [1.18, 1.66]], y: -.07, hinge: 1.22 }, { pts: [[.45, 1.6], [.92, 1.52], [.96, 1.78], [.48, 1.84]], y: -.07, hinge: 1.62 }],
    tips: v3(2.14, -.07, -.72), strobe: v3(0, -.32, .3), gear: [v3(-.56, -.3, 1.1), v3(.56, -.3, 1.1), v3(0, -.22, -1.4)], cockpit: v3(0, .46, -.9) },
  atlas: { build: atlasShip, scale: .92, engines: [v3(-.42, -.24, 2.42), v3(.42, -.24, 2.42), v3(-.42, .24, 2.42), v3(.42, .24, 2.42)], engineR: [.2, .2, .2, .2],
    guns: [v3(-1.6, .5, -1.75), v3(1.6, .5, -1.75)], guns2: [v3(-.45, -.3, -2.45), v3(.45, -.3, -2.45)], wingX: 1.95, wingY: -.3, podX: 2.0,
    flaps: [{ pts: [[.9, 2.06], [2.14, 2.21], [2.06, 2.48], [.92, 2.34]], y: -.3, hinge: 2.14 }],
    tips: v3(2.24, -.3, 2.05), strobe: v3(0, -.66, .2), gear: [v3(-.55, -.52, 1.25), v3(.55, -.52, 1.25), v3(-.55, -.52, -1.3), v3(.55, -.52, -1.3)], cockpit: v3(0, .98, -1.75) }
};

/* équipements visibles selon les niveaux d'amélioration */
function shipAttachments(def, up) {
  const p = emptyParts();
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, g = def.guns[i], g2 = def.guns2[i];
    if (up.canons >= 2) {
      cannon(p, g.x * .86, g.y - .1, g.z - .1, .95, .04);
      p.armor.push(box(.05, .1, .4, g.x * .86, g.y - .03, g.z + .5));
    }
    if (up.canons >= 4) {
      p.armor.push(box(.16, .14, .8, g2.x, g2.y, g2.z + .8));
      cannon(p, g2.x, g2.y, g2.z, .9, .045);
    }
    if (up.coque >= 2) {
      const pts = [[s*.42, -.2], [s*def.wingX*.95, .45], [s*def.wingX*.9, .82], [s*.48, .65]];
      p.armor.push(plate(pts, .09, def.wingY + .07));
      plateGreebles(p, pts, def.wingY + .125, 100 + s, 12);
    }
    if (up.coque >= 4) p.armor.push(box(.1, .14, 1.3, s*.55, .2, -.55), box(.04, .2, .9, s*.6, .08, -.6));
    if (up.bouclier >= 2) {
      p.dark.push(box(.12, .09, .22, s*def.wingX*.8, def.wingY + .12, .9));
      p.cyan.push(ball(up.bouclier >= 4 ? .06 : .04, s*def.wingX*.8, def.wingY + .19, .9, 10, 8));
    }
    if (up.soute >= 2) {
      p.armor.push(tube([[.001, -.7], [.17, -.52], [.2, .45], [.001, .62]], s*def.podX, def.wingY - .24, .5, 14));
      p.orange.push(hoop(.185, .016, s*def.podX, def.wingY - .24, .3, 18));
      p.dark.push(box(.05, .14, .4, s*def.podX, def.wingY - .09, .5), hoop(.205, .012, s*def.podX, def.wingY - .24, .75, 18));
    }
    for (let m = 0; m < Math.min(up.missiles, 3); m++) {
      const x = s * (def.wingX * .55 + m * .17);
      p.dark.push(tube([[.001, -.35], [.055, -.25], [.055, .4], [.001, .4]], x, def.wingY - .14, .55, 8), box(.025, .06, .3, x, def.wingY - .07, .6));
      p.white.push(tube([[.001, -.46], [.05, -.34]], x, def.wingY - .14, .55, 8));
      p.orange.push(ball(.028, x, def.wingY - .14, .08, 6, 5), box(.12, .008, .07, x, def.wingY - .14, .9));
    }
  }
  if (up.tracteur >= 1) p.magenta.push(hoop(.09 + up.tracteur * .015, .012, 0, -.34, -.45, 20).rotateX(0));
  if (up.moteurs >= 2) def.engines.forEach((e, i) => {
    p.magenta.push(hoop(def.engineR[i] * 1.33, .014, e.x, e.y, e.z - .27, 28));
    if (up.moteurs >= 4) p.cyan.push(hoop(def.engineR[i] * 1.4, .012, e.x, e.y, e.z - .46, 28));
  });
  for (const f of SHIP_EXTRAS) f(p, def, up);
  return p;
}
