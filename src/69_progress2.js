/* ============================================================ Progression : nouveaux vaisseaux, couleurs libres, modules visibles, équipage, base */

/* ---------- Trois vaisseaux de plus ---------- */
function lynxShip() {
  const p = emptyParts();
  const sec = [{ z: -3.2, w: .012, h: .012, y: -.02 }, { z: -2.5, w: .1, h: .07, y: -.01 }, { z: -1.5, w: .2, h: .15, y: .01 }, { z: -.5, w: .28, h: .21, y: .03 }, { z: .6, w: .36, h: .25, y: .03 }, { z: 1.35, w: .34, h: .24, y: .02 }];
  p.hull.push(loft(sec));
  p.accent.push(loft([{ z: -2.2, w: .04, h: .03, y: -.09 }, { z: -.6, w: .18, h: .1, y: -.15 }, { z: 1.1, w: .14, h: .08, y: -.14 }]));
  const canopy = [{ z: -1.5, w: .02, h: .02, y: .13 }, { z: -1.05, w: .13, h: .11, y: .2 }, { z: -.6, w: .17, h: .16, y: .26 }, { z: -.05, w: .09, h: .07, y: .27 }];
  p.glass.push(loft(canopy)); canopyFrame(p, canopy, -1.48, -.08); cockpitInside(p, .22, -.62);
  hullGreebles(p, sec, 41, 60, -2.4, 1.2, undefined, .8, [-1.5, .1]);
  hullStrip(p.cyan, sec, 2.0, -2.8, -.2, .009); hullStrip(p.cyan, sec, 6.0, -2.8, -.2, .009);
  p.magenta.push(bar([0, -.02, -3.25], [0, .0, -2.8], .014));
  antenna(p, .08, .27, .9, .24);
  nozzle(p, 0, 0, 1.75, .27, 12);
  p.armor.push(tube([[.001, 1.0], [.36, 1.1], [.34, 1.45], [.3, 1.6]], 0, 0, 0, 20));
  for (const s of [-1, 1]) {
    const wing = [[s * .28, .35], [s * 1.75, -.55], [s * 1.86, -.32], [s * .95, .95], [s * .3, 1.15]];
    p.hull.push(plate(wing, .05, -.06));
    plateGreebles(p, wing, -.033, 42 + s, 24);
    p.armor.push(plate([[s * .35, .4], [s * 1.2, -.08], [s * .85, .8], [s * .38, .95]], .035, -.02));
    p.accent.push(plate([[s * .14, -2.0], [s * .66, -1.6], [s * .62, -1.46], [s * .18, -1.5]], .028, -.02));
    p.cyan.push(bar([s * .3, -.04, .33], [s * 1.74, -.04, -.54], .011));
    p.accent.push(finPlate([[0, .8], [.62, 1.42], [.66, 1.72], [0, 1.5]], s > 0 ? 1.15 : Math.PI - 1.15, s * .26, .14));
    p.armor.push(tube([[.001, .55], [.09, .68], [.13, 1.0], [.12, 1.4]], s * .75, -.06, 0, 14));
    nozzle(p, s * .75, -.06, 1.45, .13, 8);
    cannon(p, s * 1.76, -.06, -.66, .85, .036);
    rcs(p, s * .2, .05, -2.0, s);
    p.orange.push(box(.16, .007, .035, s * .9, -.02, .45), box(.12, .007, .035, s * .84, -.02, .56));
  }
  return p;
}
function mantaShip() {
  const p = emptyParts();
  const sec = [{ z: -2.6, w: .06, h: .03, y: 0 }, { z: -1.9, w: .46, h: .13, y: .01 }, { z: -1.0, w: .78, h: .24, y: .02 }, { z: .1, w: .86, h: .28, y: .03 }, { z: 1.1, w: .66, h: .24, y: .02 }, { z: 1.8, w: .34, h: .15, y: .02 }];
  p.hull.push(loft(sec));
  const canopy = [{ z: -1.75, w: .03, h: .02, y: .14 }, { z: -1.3, w: .19, h: .1, y: .24 }, { z: -.8, w: .25, h: .15, y: .31 }, { z: -.25, w: .12, h: .07, y: .32 }];
  p.glass.push(loft(canopy)); canopyFrame(p, canopy, -1.72, -.28); cockpitInside(p, .28, -.85);
  p.armor.push(loft([{ z: -.2, w: .16, h: .08, y: .31 }, { z: .6, w: .3, h: .15, y: .29 }, { z: 1.6, w: .1, h: .06, y: .17 }]));
  vents(p, 0, .43, .5, .34, 7, .09);
  hullGreebles(p, sec, 51, 110, -2.0, 1.6, [0, 1, 6, 7], 1.2, [-1.8, -.2]);
  hullGreebles(p, sec, 52, 40, -1.4, 1.4, [3, 4], 1.4);
  hullStrip(p.cyan, sec, 2.0, -2.4, .6, .012); hullStrip(p.cyan, sec, 6.0, -2.4, .6, .012);
  p.dark.push(box(.5, .1, 1.3, 0, -.29, .1));
  for (const s of [-1, 1]) {
    const wing = [[s * .6, -1.25], [s * 1.7, -.2], [s * 2.75, 1.05], [s * 2.7, 1.45], [s * 1.75, 1.05], [s * 1.0, 1.55], [s * .5, 1.35]];
    p.hull.push(plate(wing, .08, -.02));
    plateGreebles(p, wing, .025, 53 + s, 70);
    plateGreebles(p, wing, -.07, 55 + s, 26);
    p.armor.push(plate([[s * .75, -.7], [s * 1.9, .35], [s * 2.3, .95], [s * 1.3, .8], [s * .8, .9]], .05, .05));
    p.accent.push(plate([[s * 1.0, -.55], [s * 1.55, -.02], [s * 1.35, .1], [s * .9, -.25]], .03, .09));
    p.cyan.push(bar([s * .62, .0, -1.28], [s * 2.73, .0, 1.04], .016), bar([s * 1.0, .09, .9], [s * 1.9, .09, .5], .008));
    p.magenta.push(bar([s * 1.75, -.02, 1.06], [s * 2.68, -.02, 1.45], .014));
    p.armor.push(tube([[.001, -.1], [.17, .05], [.25, .8], [.23, 1.5]], s * .45, -.02, 0, 22));
    p.dark.push(tube([[.001, -.2], [.11, -.1], [.17, .05], [.001, .05]], s * .45, -.02, 0, 14));
    p.magenta.push(hoop(.262, .01, s * .45, -.02, .9, 28));
    nozzle(p, s * .45, -.02, 1.9, .23, 14);
    cannon(p, s * 2.35, -.04, .1, .95, .045);
    p.armor.push(box(.1, .09, .7, s * 2.35, -.04, .85));
    p.accent.push(finPlate([[0, .75], [.5, 1.25], [.52, 1.55], [0, 1.45]], s > 0 ? 1.3 : Math.PI - 1.3, s * .78, .16));
    rcs(p, s * .42, .04, -1.75, s);
    for (let i = 0; i < 4; i++) p.white.push(box(.04, .008, .3, s * (1.2 + i * .3), .075, .55 + i * .14));
  }
  return p;
}
function chimeraShip() {
  const p = emptyParts();
  const sec = [{ z: -1.6, w: .34, h: .24, y: 0 }, { z: -1.0, w: .56, h: .38, y: .02 }, { z: .2, w: .68, h: .46, y: .03 }, { z: 1.4, w: .64, h: .42, y: .02 }, { z: 2.0, w: .42, h: .3, y: .0 }];
  p.hull.push(loft(sec));
  const canopy = [{ z: -1.5, w: .05, h: .03, y: .24 }, { z: -1.1, w: .24, h: .14, y: .38 }, { z: -.6, w: .3, h: .19, y: .48 }, { z: -.1, w: .16, h: .1, y: .5 }];
  p.glass.push(loft(canopy)); canopyFrame(p, canopy, -1.48, -.14); cockpitInside(p, .42, -.66);
  p.armor.push(loft([{ z: -.1, w: .22, h: .13, y: .48 }, { z: .9, w: .34, h: .2, y: .46 }, { z: 1.8, w: .12, h: .08, y: .32 }]));
  vents(p, 0, .66, .8, .36, 8, .095);
  antenna(p, -.18, .6, 1.3, .42); antenna(p, .22, .58, 1.6, .28);
  hullGreebles(p, sec, 61, 120, -1.4, 1.8, [0, 1, 6, 7], 1.45, [-1.5, 0]);
  hullGreebles(p, sec, 62, 44, -1.0, 1.6, [2, 5], 1.3);
  hullGreebles(p, sec, 63, 36, -1.0, 1.6, [3, 4], 1.6);
  hullStrip(p.magenta, sec, 2.0, -1.55, 1.2, .016); hullStrip(p.magenta, sec, 6.0, -1.55, 1.2, .016);
  p.dark.push(box(.7, .16, 1.9, 0, -.46, .3), bar([0, -.16, -2.5], [0, -.1, -1.55], .09));
  p.magenta.push(ball(.09, 0, -.16, -2.55), hoop(.13, .02, 0, -.15, -2.3, 20), hoop(.13, .02, 0, -.14, -2.05, 20));
  for (const s of [-1, 1]) {
    const prong = [{ z: -3.0, w: .02, h: .02, y: -.03 }, { z: -2.3, w: .13, h: .11, y: -.02 }, { z: -1.2, w: .2, h: .17, y: 0 }, { z: -.2, w: .18, h: .15, y: 0 }];
    p.armor.push(loft(prong).translate(s * .52, -.04, 0));
    hullStrip(p.cyan, prong.map(k => ({ ...k })), s > 0 ? 6.0 : 2.0, -2.8, -.5, .01);
    p.orange.push(box(.012, .05, .5, s * .73, -.02, -1.2));
    const wing = [[s * .55, -.35], [s * 1.85, .3], [s * 2.2, 1.0], [s * 2.15, 1.55], [s * 1.2, 1.3], [s * .6, 1.7]];
    p.hull.push(plate(wing, .12, -.12));
    plateGreebles(p, wing, -.055, 64 + s, 52);
    plateGreebles(p, wing, -.19, 66 + s, 24);
    p.armor.push(plate([[s * .7, 0], [s * 1.7, .5], [s * 1.95, 1.05], [s * .75, 1.2]], .07, -.03));
    p.accent.push(plate([[s * .9, .25], [s * 1.55, .6], [s * 1.5, .8], [s * .88, .6]], .035, .02));
    p.dark.push(box(.34, .34, 1.5, s * 2.1, -.12, .7), box(.4, .12, .3, s * 2.1, .12, .9));
    for (const y of [-.02, -.22]) for (const x of [-.09, .09]) p.dark.push(tube([[.001, -.35], [.055, -.3], [.06, .05], [.001, .05]], s * 2.1 + x, y, 0, 10)), p.orange.push(ball(.03, s * 2.1 + x, y, -.34, 6, 5));
    p.armor.push(tube([[.001, .1], [.2, .25], [.3, 1.0], [.28, 1.95]], s * .78, .04, 0, 22));
    p.dark.push(hoop(.315, .024, s * .78, .04, 1.0, 26), hoop(.31, .02, s * .78, .04, 1.55, 26));
    nozzle(p, s * .78, .04, 2.2, .27, 14);
    cannon(p, s * 1.45, -.16, -.3, 1.15, .06);
    p.accent.push(finPlate([[0, .9], [.8, 1.65], [.86, 2.05], [0, 1.75]], s > 0 ? 1.1 : Math.PI - 1.1, s * .5, .34));
    p.cyan.push(bar([s * .58, -.06, -.36], [s * 1.84, -.06, .29], .016));
    p.white.push(box(.05, .008, .4, s * 1.55, -.04, 1.0), box(.02, .008, .3, s * 1.66, -.04, .94));
    for (let i = 0; i < 6; i++) p.screen.push(box(.02, .035, .05, s * .665, .16, -.6 + i * .24));
  }
  nozzle(p, 0, .06, 2.25, .2, 10);
  return p;
}
Object.assign(SHIPS, {
  lynx:    { name: 'Lynx', price: 14000, size: .95, desc: 'Monoplace de course : le plus rapide et le plus vif. Fragile.', hull: 80, shield: 90, speed: 178, agility: 1.6, cargo: 6, dmg: 1.05 },
  manta:   { name: 'Manta', price: 68000, size: 1.15, desc: 'Aile volante de prestige. Bouclier exceptionnel, très maniable.', hull: 190, shield: 300, speed: 145, agility: 1.2, cargo: 18, dmg: 1.45 },
  chimere: { name: 'Chimère', price: 95000, size: 1.2, desc: 'Canonnière lourde du Consortium. La plus grosse puissance de feu.', hull: 340, shield: 240, speed: 122, agility: .95, cargo: 22, dmg: 1.85 }
});
SHIPS.atlas.size = 1.2;
Object.assign(SHIP_MODELS, {
  lynx: { build: lynxShip, scale: .84, engines: [v3(0, 0, 1.8), v3(-.75, -.06, 1.48), v3(.75, -.06, 1.48)], engineR: [.27, .13, .13],
    guns: [v3(-1.76, -.06, -.74), v3(1.76, -.06, -.74)], guns2: [v3(-.4, -.14, -1.7), v3(.4, -.14, -1.7)], wingX: 1.15, wingY: -.06, podX: .9,
    flaps: [{ pts: [[.45, 1.05], [.95, .9], [1.0, 1.1], [.48, 1.28]], y: -.06, hinge: .98 }],
    tips: v3(1.88, -.06, -.36), strobe: v3(0, -.28, .2), gear: [v3(-.4, -.24, .9), v3(.4, -.24, .9), v3(0, -.18, -1.4)], cockpit: v3(0, .4, -.75) },
  manta: { build: mantaShip, scale: .86, engines: [v3(-.45, -.02, 1.94), v3(.45, -.02, 1.94)], engineR: [.23, .23],
    guns: [v3(-2.35, -.04, -.05), v3(2.35, -.04, -.05)], guns2: [v3(-.75, -.12, -1.3), v3(.75, -.12, -1.3)], wingX: 1.9, wingY: -.02, podX: 1.5,
    flaps: [{ pts: [[1.05, 1.52], [1.7, 1.08], [1.82, 1.28], [1.15, 1.72]], y: -.02, hinge: 1.3 }],
    tips: v3(2.78, -.02, 1.22), strobe: v3(0, -.38, .2), gear: [v3(-.6, -.3, .9), v3(.6, -.3, .9), v3(0, -.24, -1.2)], cockpit: v3(0, .46, -.9) },
  chimere: { build: chimeraShip, scale: .9, engines: [v3(-.78, .04, 2.24), v3(.78, .04, 2.24), v3(0, .06, 2.29)], engineR: [.27, .27, .2],
    guns: [v3(-1.45, -.16, -.45), v3(1.45, -.16, -.45)], guns2: [v3(-.52, -.06, -3.05), v3(.52, -.06, -3.05)], wingX: 1.6, wingY: -.12, podX: 1.5,
    flaps: [{ pts: [[1.25, 1.35], [2.1, 1.58], [2.02, 1.8], [1.2, 1.56]], y: -.12, hinge: 1.55 }],
    tips: v3(2.3, -.12, 1.2), strobe: v3(0, -.58, .3), gear: [v3(-.7, -.46, 1.2), v3(.7, -.46, 1.2), v3(-.4, -.4, -.9), v3(.4, -.4, -.9)], cockpit: v3(0, .66, -.75) }
});

/* ---------- Couleurs libres ---------- */
const CUSTOM_DEFAULT = () => ({ hull: '#4a5a80', armor: '#c8d4ee', accent: '#b8366a', neon: '#27f3ff', neon2: '#ff2fc4' });
const customPaint = { id: 'perso', name: 'Ma livrée', price: 4000, hull: 0x4a5a80, armor: 0xc8d4ee, accent: 0xb8366a, neon: [.1, 2.6, 3.2], neon2: [3.2, .15, 2.0] };
PAINTS.push(customPaint);
function syncCustomPaint() {
  const c = G.custom || CUSTOM_DEFAULT(), int = h => parseInt(h.slice(1), 16), hdr = h => { const k = new THREE.Color(h); return [k.r * 3.1 + .05, k.g * 3.1 + .05, k.b * 3.1 + .05]; };
  const t = new THREE.Color(c.neon);
  Object.assign(customPaint, { hull: int(c.hull), armor: int(c.armor), accent: int(c.accent), neon: hdr(c.neon), neon2: hdr(c.neon2), trail: [t.r + .04, t.g + .04, t.b + .04] });
}
hook('apply', syncCustomPaint);
function customEditorHtml() {
  if (!G.paints.includes('perso')) return '<p class="note">Achetez « Ma livrée » pour choisir vous-même chaque couleur.</p>';
  const c = G.custom;
  return '<h4 class="sect">Mes couleurs</h4><div class="picks">' + [['hull', 'Coque'], ['armor', 'Blindage'], ['accent', 'Accent'], ['neon', 'Néons et traînées'], ['neon2', 'Néons secondaires']]
    .map(([k, label]) => `<label><input type="color" data-c="${k}" value="${c[k]}"><span>${label}</span></label>`).join('') + '</div>';
}
$('sbody').addEventListener('input', e => {
  const k = e.target.dataset?.c;
  if (!k || !/^#[0-9a-f]{6}$/i.test(e.target.value)) return;
  G.custom[k] = e.target.value;
  G.paint = 'perso';
  refreshShip();
  saveGame();
});

/* ---------- Les modules équipés se voient sur la coque ---------- */
const MODULE_PARTS = {
  focale(p, d, c) { const z = d.cockpit.z - 1.0, y = d.strobe.y + .04; p.dark.push(tube([[.001, -.45], [.09, -.38], [.1, .2], [.06, .34]], 0, y, z, 14)); p[c].push(hoop(.105, .016, 0, y, z - .36, 20), ball(.05, 0, y, z - .46)); },
  condens(p, d, c) { const z = d.cockpit.z + 1.6, y = d.cockpit.y - .1; for (const s of [-1, 1]) { p.dark.push(box(.11, .1, .55, s * .22, y, z)); p[c].push(ball(.065, s * .22, y + .08, z - .15), ball(.065, s * .22, y + .08, z + .15)); } },
  bobine(p, d, c) { const r = .42 * (d.wingX > 1.5 ? 1.45 : 1.05); for (const z of [.85, 1.05, 1.25]) p[c].push(hoop(r, .016, 0, .02, z, 36)); p.dark.push(box(.08, .08, .55, 0, r + .02, 1.05)); },
  plaque(p, d, c) { for (const s of [-1, 1]) { const x = d.wingX * .5; p.armor.push(plate([[s * x, .25], [s * (x + .55), .62], [s * (x + .48), .98], [s * (x - .05), .8]], .07, d.wingY + .13)); p[c].push(bar([s * x, d.wingY + .18, .25], [s * (x + .55), d.wingY + .18, .62], .016)); } },
  injecteur(p, d, c) { d.engines.forEach((e, i) => { p[c].push(hoop(d.engineR[i] * 1.52, .02, e.x, e.y, e.z - .1, 28)); p.dark.push(box(.07, .07, .36, e.x, e.y + d.engineR[i] * 1.5, e.z - .22)); }); },
  gyro(p, d, c) { const y = d.cockpit.y - .08, z = d.cockpit.z + 2.15; p.white.push(new THREE.SphereGeometry(.13, 14, 8, 0, TAU, 0, Math.PI / 2).translate(0, y, z)); p[c].push(new THREE.TorusGeometry(.18, .018, 6, 24).rotateX(Math.PI / 2).translate(0, y + .02, z)); },
  nano(p, d, c) { for (let i = 0; i < 7; i++) for (const s of [-1, 1]) p[c].push(ball(.028, s * (.34 + (i % 2) * .05), d.cockpit.y - .26, -.5 + i * .24, 6, 5)); },
  aimant(p, d, c) { const y = d.strobe.y - .03; p[c].push(new THREE.TorusGeometry(.22, .04, 8, 24, Math.PI).rotateX(-Math.PI / 2).translate(0, y, .65)); for (const s of [-1, 1]) p.white.push(box(.09, .07, .16, s * .22, y, .73)); }
};
SHIP_EXTRAS.push((p, def) => {
  for (const m of equipped()) MODULE_PARTS[m.t]?.(p, def, ['white', 'cyan', 'magenta', 'orange'][m.r] || 'cyan');
});

/* ---------- Équipage ---------- */
const CREW = {
  oren:   { name: 'Oren', role: 'engineer', cost: 9000, at: 'forge', suit: 0x8a5a2a, desc: 'Mécanicien. Avaries réparées deux fois plus vite, et la coque se ressoude en vol.' },
  tamsin: { name: 'Tamsin', role: 'tech', cost: 12000, at: 'relais', suit: 0x2a6a8a, desc: 'Technicienne. Pouvoirs rechargés 25 % plus vite, radar insensible au brouillage.' },
  mira:   { name: 'Mira', role: 'trader', cost: 10000, at: 'port', suit: 0x6a3a7a, desc: 'Négociante. Vous achetez 8 % moins cher et vendez 8 % plus cher.' },
  kael:   { name: 'Kael', role: 'gunner', cost: 15000, at: 'repaire', suit: 0x7a2a3a, desc: 'Artilleur. +15 % de dégâts, lasers comme missiles.' }
};
Object.assign(CHARS, {
  oren:   { name: 'OREN — mécanicien', color: '#ffb04a', pitch: .72 },
  tamsin: { name: 'TAMSIN — technicienne', color: '#5ad8ff', pitch: 1.35 },
  mira:   { name: 'MIRA — négociante', color: '#d88cff', pitch: 1.15 },
  kael:   { name: 'KAEL — artilleur', color: '#ff6a7a', pitch: .68 }
});
const CHATTER = {
  oren:   ['Ce réacteur gauche fait un bruit. Ne demandez pas lequel des bruits.', 'Votre sœur réparait au ruban adhésif. J’en trouve encore partout.', 'Si la coque grince, c’est bon signe : elle est encore là.', 'J’ai dormi dans la soute. Les caisses sont plus confortables que la couchette.'],
  tamsin: ['J’ai recalibré les capteurs. Deux fois. La première, c’était pour m’amuser.', 'Vous saviez que la Porte émet encore ? Très faiblement. Personne n’écoute.', 'Le radar voit des choses que je ne lui ai pas demandées.', 'ÉCHO et moi ne sommes pas d’accord sur la définition d’« urgence ».'],
  mira:   ['Les perles d’Ysol à Port Ambre. Je dis ça, je ne dis rien. Enfin si, je le dis.', 'Ne vendez jamais au premier qui sourit.', 'Une soute vide, c’est de l’argent qui dort.', 'Halden taxe tout. Même les silences, un jour.'],
  kael:   ['Donnez-moi une cible. N’importe laquelle. Une caisse qui nous regarde mal.', 'Les Corbeaux tirent d’abord. Ils visent ensuite.', 'J’ai graissé les canons. Ils vous remercient.', 'Quand ça brûle, visez le cœur. Toujours.']
};
const crewCapacity = () => ({ pie: 2, faucon: 2, atlas: 4, lynx: 1, manta: 3, chimere: 3 }[G.ship] || 2) + (G.base?.mods.quartiers || 0);
hasCrew = role => !!G.crew?.some(id => CREW[id].role === role);
hook('newGame', g => { g.crew = []; g.crewOwned = []; g.base = null; g.custom = CUSTOM_DEFAULT(); });
hook('apply', () => {
  if (!G.crew) return;
  if (G.crew.length > crewCapacity()) G.crew.length = crewCapacity();
  if (hasCrew('gunner')) { ST.dmg *= 1.15; ST.missileDmg *= 1.15; }
  if (hasCrew('engineer')) ST.repair += .8;
  if (G.base?.mods.forge) { ST.hull = Math.round(ST.hull * 1.1); ST.shield = Math.round(ST.shield * 1.1); }
});
function crewHtml() {
  return `<h4 class="sect">Équipage · ${G.crew.length}/${crewCapacity()} à bord</h4>` + Object.entries(CREW).map(([id, c]) => {
    const owned = G.crewOwned.includes(id), aboard = G.crew.includes(id), here = c.at === dockedAt || dockedAt === 'base';
    const right = aboard ? 'À BORD' : owned ? 'À TERRE' : fmt(c.cost) + ' CR';
    const action = !owned ? (c.at === dockedAt ? btn('crew-hire', 'Recruter', id, G.credits < c.cost) : `<span>À recruter à ${stationById(c.at).name}</span>`)
      : aboard ? btn('crew-rest', 'Débarquer', id) : here ? btn('crew-call', 'Embarquer', id, G.crew.length >= crewCapacity()) : btn('crew-call', 'Faire venir', id, G.crew.length >= crewCapacity());
    return `<div class="card ${aboard ? 'active-card' : ''}"><h3>${c.name}<em>${right}</em></h3><p>${c.desc}</p><div class="foot"><span></span>${action}</div></div>`;
  }).join('');
}
STATION_SECTIONS.unshift(crewHtml);
STATION_ACTS['crew-hire'] = id => {
  const c = CREW[id];
  if (!c || G.crewOwned.includes(id) || c.at !== dockedAt || G.credits < c.cost) return;
  G.credits -= c.cost; G.crewOwned.push(id);
  if (G.crew.length < crewCapacity()) G.crew.push(id);
  Sound.fx.cash(); say([[id, CHATTER[id][0]]]); refreshShip();
};
STATION_ACTS['crew-rest'] = id => { G.crew = G.crew.filter(x => x !== id); refreshShip(); };
STATION_ACTS['crew-call'] = id => { if (G.crewOwned.includes(id) && !G.crew.includes(id) && G.crew.length < crewCapacity()) { G.crew.push(id); refreshShip(); } };
let chatterT = 150;
hook('always', dt => {
  if (mode !== 'flight' || !G.crew?.length || enemies.length || comms.cur || comms.queue.length) return;
  if ((chatterT -= dt) > 0) return;
  chatterT = rand(170, 280);
  const id = G.crew[Math.floor(Math.random() * G.crew.length)];
  say([[id, CHATTER[id][Math.floor(Math.random() * CHATTER[id].length)]]]);
});

/* ---------- Votre base ---------- */
const BASE_COST = 15000;
const BASE_MODS = {
  mine:       { name: 'Foreuses', desc: 'Revenus passifs : 90 crédits par minute de jeu et par niveau.', costs: [8000, 16000, 30000] },
  jardin:     { name: 'Serre', desc: 'Fait pousser des vivres, à récupérer à la base.', costs: [6000] },
  raffinerie: { name: 'Raffinerie', desc: 'Produit des métaux, à récupérer à la base.', costs: [10000] },
  quartiers:  { name: 'Quartiers', desc: 'Une place d’équipage de plus à bord.', costs: [7000] },
  forge:      { name: 'Forge de bord', desc: '+10 % de coque et de bouclier pour tous vos vaisseaux.', costs: [12000] },
  entrepot:   { name: 'Entrepôt', desc: 'Stockez jusqu’à 60 caisses de marchandises.', costs: [5000] },
  balise:     { name: 'Balise de saut', desc: 'Rentrez à la base depuis n’importe quelle station, d’un système à l’autre.', costs: [14000] }
};
const STORE_MAX = 60, YIELD = { mine: 90, jardin: .7, raffinerie: .5 };
const newBase = () => ({ mods: Object.fromEntries(Object.keys(BASE_MODS).map(k => [k, 0])), t: G.stats.time, credits: 0, vivres: 0, metaux: 0, store: {} });
function accrue() {
  const b = G.base;
  if (!b) return;
  const min = Math.max(0, G.stats.time - b.t) / 60;
  b.t = G.stats.time;
  b.credits = Math.min(b.mods.mine * YIELD.mine * 90, b.credits + b.mods.mine * YIELD.mine * min);
  if (b.mods.jardin) b.vivres = Math.min(20, b.vivres + YIELD.jardin * min);
  if (b.mods.raffinerie) b.metaux = Math.min(16, b.metaux + YIELD.raffinerie * min);
}
const stored = () => Object.values(G.base.store).reduce((a, b) => a + b, 0);
function baseHtml() {
  if (!G.base) return `<div class="card active-card"><h3>Le Rocher<em>${fmt(BASE_COST)} CR</em></h3><p>Un astéroïde à vous, entre Cendre et la Ceinture. Vous pourrez l’agrandir module par module, le visiter à pied et en tirer des revenus.</p>` +
    `<div class="foot"><span>La concession apparaît sur la carte</span>${btn('base-buy', 'Acquérir', '', G.credits < BASE_COST)}</div></div>`;
  accrue();
  const b = G.base, here = dockedAt === 'base';
  let html = '';
  if (here) {
    html += `<div class="card active-card"><h3>Production<em>${fmt(Math.floor(b.credits))} CR</em></h3><p>Vivres prêts : ${Math.floor(b.vivres)} · Métaux prêts : ${Math.floor(b.metaux)}</p><div class="foot"><span></span>${btn('base-collect', 'Récupérer', '', b.credits < 1 && b.vivres < 1 && b.metaux < 1)}</div></div>`;
    if (b.mods.entrepot) {
      const goods = [...new Set([...Object.keys(G.cargo), ...Object.keys(b.store)])];
      html += `<h4 class="sect">Entrepôt · ${stored()}/${STORE_MAX}</h4>` + (goods.length ? goods.map(g => `<div class="card"><h3>${GOODS[g].name}<em>soute ${G.cargo[g] || 0} · stock ${b.store[g] || 0}</em></h3><div class="foot">${btn('base-put', 'Déposer', g, !G.cargo[g] || stored() >= STORE_MAX)}${btn('base-take', 'Reprendre', g, !b.store[g] || !cargoFree())}</div></div>`).join('') : '<p class="note">Rien à stocker pour l’instant.</p>');
    }
  } else {
    html += `<div class="card"><h3>Le Rocher<em>${fmt(Math.floor(b.credits))} CR en attente</em></h3><p>Vos revenus se récupèrent sur place.</p>` +
      `<div class="foot"><span>${b.mods.balise ? 'Balise de saut prête' : 'Voir la carte pour y aller'}</span>${b.mods.balise ? btn('base-jump', 'Rentrer à la base', '') : ''}</div></div>`;
  }
  return html + '<h4 class="sect">Modules</h4>' + Object.entries(BASE_MODS).map(([id, m]) => {
    const lvl = b.mods[id], cost = m.costs[lvl];
    return `<div class="card ${lvl ? 'active-card' : ''}"><h3>${m.name}<em>${m.costs.length > 1 ? `NIV. ${lvl}/${m.costs.length}` : lvl ? 'CONSTRUIT' : ''}</em></h3><p>${m.desc}</p>` +
      `<div class="foot"><span>${cost ? fmt(cost) + ' CR' : 'Terminé'}</span>${cost ? btn('base-build', lvl ? 'Améliorer' : 'Construire', id, G.credits < cost) : ''}</div></div>`;
  }).join('');
}
STATION_TABS.base = baseHtml;
STATION_ACTS['base-buy'] = () => {
  if (G.base || G.credits < BASE_COST) return;
  G.credits -= BASE_COST; G.base = newBase(); Sound.fx.cash(); note('base');
  say([['echo', 'Concession enregistrée : Le Rocher. Il est sur la carte. C’est chez vous, maintenant.']]);
};
STATION_ACTS['base-build'] = id => {
  const m = BASE_MODS[id], cost = m?.costs[G.base?.mods[id]];
  if (!cost || G.credits < cost) return;
  accrue();
  G.credits -= cost; G.base.mods[id]++; Sound.fx.cash(); refreshShip();
};
STATION_ACTS['base-collect'] = () => {
  if (dockedAt !== 'base') return;
  accrue();
  const b = G.base, cr = Math.floor(b.credits);
  if (cr) { b.credits -= cr; earn(cr); }
  const got = [];
  for (const g of ['vivres', 'metaux']) { const n = addCargo(g, Math.floor(b[g])); if (n) { b[g] -= n; got.push(`${n} ${GOODS[g].name}`); } }
  Sound.fx.cash(); toast([cr ? `+${fmt(cr)} CR` : '', ...got].filter(Boolean).join(' · ') || 'Soute pleine');
};
STATION_ACTS['base-put'] = g => { const n = removeCargo(g, Math.min(999, STORE_MAX - stored())); if (n) G.base.store[g] = (G.base.store[g] || 0) + n; };
STATION_ACTS['base-take'] = g => { const n = addCargo(g, G.base.store[g] || 0); G.base.store[g] -= n; if (!G.base.store[g]) delete G.base.store[g]; };
STATION_ACTS['base-jump'] = () => {
  if (!G.base?.mods.balise || dockedAt === 'base') return;
  closeStation(); Sound.fx.warp(); fx.flash = .8; fx.flashColor.set(.7, .5, 1);
  arrive('base');
};
hook('station', () => {
  const home = dockedAt === 'base';
  for (const b of $('stabs').children) b.classList.toggle('hidden', home && (b.dataset.tab === 'missions' || b.dataset.tab === 'marche'));
});
hook('always', () => {                                    // la base grandit à vue d'œil
  const s = stationObj('base');
  s.model.group.visible = !!G.base && env === 'space';
  if (G.base) for (const [id, g] of Object.entries(s.model.mods)) g.visible = G.base.mods[id] > 0;
});
DECKS.base = {
  a: C.OR, b: C.CY, who: 'echo', name: 'ÉCHO', sky: '#d88a2a', visitors: 0, tabs: [['base', 'BASE'], ['atelier', 'ATELIER'], ['hangar', 'HANGAR'], ['equipage', 'ÉQUIPAGE']],
  lines: [['Bienvenue chez vous. J’ai monté le chauffage.', 'Sacha voulait un endroit comme celui-ci. Sans oser le dire.'], ['Les foreuses tournent. Vous gagnez de l’argent en ne faisant rien : savourez.']],
  populate(place) {
    Object.keys(CREW).filter(id => G.crewOwned.includes(id)).forEach((id, i) => {
      let k = 0;
      makeNpc(place, { who: id, name: CREW[id].name, x: -2 + i * 5, z: 11 + (i % 2) * 3, suit: CREW[id].suit, trim: 0xe0c060, wander: 5, lines: () => [[id, CHATTER[id][k++ % CHATTER[id].length]]] });
    });
  }
};
CONTRACT_KINDS.base = [];
