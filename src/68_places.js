/* ============================================================ Lieux à explorer : hangars de station, villes au sol, épaves géantes */
Object.assign(CHARS, {
  bosco: { name: 'Bosco — contremaître', color: '#ffb04a', pitch: .65 },
  lina:  { name: 'Dr Lina Orso', color: '#8fd8ff', pitch: 1.15 },
  drake: { name: 'Officier Drake', color: '#ff6a80', pitch: .8 },
  yuna:  { name: 'Yuna — l’Arche', color: '#4dffd0', pitch: 1.3 },
  seth:  { name: 'Seth — astronome', color: '#c89cff', pitch: .9 },
  colon: { name: 'Colon', color: '#9affb0', pitch: 1.0 },
  marchand: { name: 'Marchand', color: '#ffd070', pitch: .85 }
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
/* la baie vitrée : la planète voisine, éclairée, sous un vrai ciel d'étoiles */
function skyView(tint, seed) {
  return new THREE.ShaderMaterial({ fog: false,
    uniforms: { uTint: { value: new THREE.Color(tint) }, uSeed: { value: seed % 97 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vP = position.xy; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`
      uniform vec3 uTint; uniform float uSeed, uT; varying vec2 vP; varying vec3 vW; ${NOISE}
      void main(){
        vec3 rd = normalize(vW - cameraPosition), sun = normalize(vec3(-.62,.38,.42)); vec3 col = vec3(0.);
        vec3 g = rd*150., c = floor(g); float h = hash(c + uSeed); col += step(.985, h)*smoothstep(.17,0.,length(fract(g) - .5))*(.4 + 2.2*fract(h*917.))*mix(vec3(.7,.8,1.), vec3(1.,.8,.65), fract(h*331.));
        float nb = fbmN(rd*2.3 + uSeed, 5); col += uTint*uTint*pow(nb, 3.)*.55;
        vec3 C = normalize(vec3(.36, -.10, -1.)); float R = .50, b = dot(rd, C), d2 = 1. - b*b, rr = R*R;            // globe
        if (d2 < rr && b > 0.) {
          float t = b - sqrt(rr - d2); vec3 n = normalize(rd*t - C), q = n*2.2 + uSeed; q.x += uT*.003;
          float a = fbmN(q*1.6, 6), k = ridge(q*2.4, 4), cl = smoothstep(.46,.72, fbmN(q*vec3(1.5,3.,1.5) + a*1.6 + 9., 5));
          vec3 land = mix(uTint*.25, uTint*.75 + .12, smoothstep(.35,.62,a))*(.65 + .5*k); land = mix(land, vec3(.92,.94,.97), cl*.85);
          float lit = max(dot(n, sun), 0.), f = pow(1. - max(dot(n, -rd), 0.), 3.);
          col = land*lit*1.9 + mix(uTint, vec3(1.), .25)*f*smoothstep(-.25,.5,dot(n,sun))*1.3 + land*.012;
        } else if (b > 0.) { float e = (sqrt(d2) - R)/R; col += mix(uTint, vec3(1.), .2)*exp(-e*26.)*.7*smoothstep(-.3,.5, dot(normalize(rd - C*b), sun)); }
        gl_FragColor = vec4(col, 1.);
      }` });
}
/* mur de pont : panneaux en retrait, nervures, conduites ; face tournée vers +Z local, base en y = 0 */
function deckWall(len, H, seed, a, b, o = {}) {
  const p = { h: [], n: [] }, r = seeded(seed), k = Math.max(1, Math.round(len / 4)), st = len / k, L = len / 2;
  p.h.push(paint(box(len, H, .6, 0, H / 2, -.3), SK.D), paint(box(len, 1.0, .5, 0, .5, .0), SK.G), paint(box(len, .16, .62, 0, 1.06, .02), o.accent || SK.O));
  for (let i = 0; i < k; i++) {
    const x = -L + (i + .5) * st, w = st - .5;
    p.h.push(paint(box(.42, H, .55, x - st / 2, H / 2, .08), SK.G), paint(box(.18, H - .5, .16, x - st / 2, H / 2, .40), SK.D));
    p.h.push(paint(box(w, 2.5, .22, x, 2.55, .06), SK.W), paint(box(w, H - 6.4, .22, x, 4.1 + (H - 6.4) / 2, .06), r() < .3 ? SK.G : SK.W));
    if (r() < .5) greebleFace(p.h, x - w / 2 + .3, x + w / 2 - .3, 1.6, 3.4, 5, seed * 7 + i, mtx(0, 0, .16), .22);
    if (r() < .35) { p.h.push(paint(box(w * .6, 1.0, .08, x, 5.6, .18), SK.D)); for (let q = 0; q < 6; q++) p.h.push(paint(box(w * .54, .05, .06, x, 5.2 + q * .16, .24), SK.G)); }
    if (r() < .4) p.n.push(paint(box(.42, .22, .03, x + w * .3, 2.9, .19), dim(r() < .5 ? a : b, .35)), paint(box(.28, .05, .03, x + w * .3, 2.66, .19), dim(a, .5)));
    p.n.push(paint(box(st - .9, .05, .05, x, 3.95, .16), dim(a, .32)));
  }
  for (const [y, z, R, c] of [[H - 1.1, .42, .17, SK.W], [H - 1.55, .36, .10, SK.O], [H - 1.85, .36, .08, SK.D]]) p.h.push(paint(bar([-L, y, z], [L, y, z], R), c));
  for (let i = 0; i <= k; i += 1) p.h.push(paint(box(.12, 1.25, .5, -L + i * st, H - 1.45, .3), SK.D));
  p.n.push(paint(box(len - .4, .06, .05, 0, .97, .28), dim(b, .22)));
  return p;
}
function cargoCrate(h, n, x, z, s, col, a, y = 0) {
  h.push(paint(box(s, s, s, x, y + s / 2, z), col), paint(box(s * 1.04, s * .09, s * 1.04, x, y + s * .06, z), SK.D), paint(box(s * 1.04, s * .09, s * 1.04, x, y + s * .94, z), SK.D));
  for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) h.push(paint(box(s * .1, s, s * .1, x + u * s * .48, y + s / 2, z + v * s * .48), SK.G));
  for (const t of [-1, 1]) { h.push(paint(box(s * .5, s * .34, .05, x, y + s * .5, z + t * s * .5), SK.D)); n.push(paint(box(s * .16, s * .06, .03, x + s * .1, y + s * .55, z + t * (s * .5 + .035)), dim(a, .7))); }
}
function buildStationDeck(stationId) {
  const d = DECKS[stationId], def = stationById(stationId);
  const group = new THREE.Group(), h = [], n = [], walls = [], W = 34, D = 24, H = 12, r = seeded(hashStr(stationId));
  const wall = (x, y, z, w, hh, dp, col = SK.G) => h.push(paint(box(w, hh, dp, x, y, z), col));
  const accent = { forge: SK.O, citadelle: SK.R, repaire: SK.R, relais: SK.T, arche: SK.T, observatoire: SK.T }[stationId] || SK.O;
  /* sol : dalles métalliques, caniveaux grillagés, bandes de guidage */
  const floorH = [];
  floorH.push(paint(box(W * 2, .4, D * 2, 0, -.2, 0), [.10, .105, .115]));
  for (let x = -W + 4; x < W; x += 6) floorH.push(paint(box(.10, .012, D * 2 - 1, x, .004, 0), SK.D));
  for (let z = -D + 3; z < D; z += 6) floorH.push(paint(box(W * 2 - 1, .012, .10, 0, .004, z), SK.D));
  for (const z of [-8.6, 12.4]) { floorH.push(paint(box(W * 2 - 2, .014, .22, 0, .008, z), accent)); for (let x = -W + 2; x < W; x += .5) floorH.push(paint(box(.12, .02, .9, x, .008, z - .75), SK.D)); }
  /* murs */
  const put = (len, x, z, ry, seed, hh = H) => putPart(h, n, deckWall(len, hh, seed + r() * 999 | 0, d.a, d.b, { accent }), mtx(x, 0, z, 0, ry, 0));
  put(D * 2, -W + .6, 0, Math.PI / 2, 1); put(D * 2, W - .6, 0, -Math.PI / 2, 2); put(W * 2, 0, D - .6, Math.PI, 3); put(14, -27, -D + .6, 0, 4); put(22, 23, -D + .6, 0, 5);
  walls.push(boxWall(-W, 0, 2, D * 2), boxWall(W, 0, 2, D * 2), boxWall(0, D, W * 2, 2), boxWall(0, -D, W * 2, 2));
  /* grande baie : appui, montants inclinés, linteau technique */
  wall(-4, H - 1.4, -D + .1, 32, 2.8, 1.4, SK.G); wall(-4, .55, -D + .2, 32, 1.1, 1.6, SK.G); wall(-4, 1.16, -D + .45, 32.2, .14, 1.9, accent); wall(-4, H - 2.9, -D + .5, 32, .2, .9, SK.D);
  for (let x = -20; x <= 12; x += 8) { h.push(paint(box(.55, H - 3.6, .8, 0, 0, 0), SK.G).rotateX(.0).translate(x, H / 2 - .6, -D + .3), paint(box(.2, H - 3.6, .3, x, H / 2 - .6, -D + .78), SK.D)); if (x < 12) h.push(paint(box(7.5, .13, .3, x + 4, 5.3, -D + .2), SK.D)); }
  n.push(paint(box(31.6, .07, .06, -4, 1.28, -D + 1.36), dim(d.a, .8)), paint(box(31.6, .07, .06, -4, H - 2.86, -D + .98), dim(d.b, .5)));
  /* charpente du plafond, luminaires, gaines */
  const roofH = [paint(box(W * 2, .5, D * 2, 0, H + 1.9, 0), SK.D)];
  for (let x = -24; x <= 24; x += 12) { const q = { h: [], n: [] }; putPart(q.h, q.n, trussPart(D * 2, 1.5, 12), mtx(x, H + .7, D, 0, Math.PI / 2, 0)); h.push(...q.h); }
  for (const z of [-15, 0, 15]) { const q = { h: [], n: [] }; putPart(q.h, q.n, trussPart(W * 2, 1.2, 15), mtx(-W, H + .5, z)); h.push(...q.h); }
  for (let x = -18; x <= 18; x += 12) for (const z of [-9, 8]) { wall(x, H - .55, z, 5.4, .22, .95, SK.G); wall(x - 2.2, H, z, .1, 1.1, .1, SK.D); wall(x + 2.2, H, z, .1, 1.1, .1, SK.D); n.push(paint(box(5.0, .04, .6, x, H - .68, z), [1.5, 1.45, 1.35])); }
  for (const [z, R, c] of [[-4, .55, SK.W], [-2.6, .22, accent], [18, .4, SK.G]]) h.push(paint(bar([-W + 1, H - .2, z], [W - 1, H - .2, z], R), c));
  /* piliers */
  for (const x of [-21, 19]) for (const z of [-11, 14]) {
    wall(x, H / 2, z, 1.1, H, 1.1, SK.W); wall(x, .45, z, 1.75, .9, 1.75, SK.G); wall(x, H - .5, z, 1.7, 1, 1.7, SK.G); wall(x, 4.2, z, 1.24, .5, 1.24, accent);
    for (const s of [-1, 1]) for (const t of [-1, 1]) wall(x + s * .5, H / 2, z + t * .5, .22, H - 1, .22, SK.D);
    n.push(paint(box(1.16, .07, 1.16, x, 1.0, z), dim(d.a, .6)), paint(box(.10, 2.6, 1.15, x, 6.5, z), dim(d.b, .25)));
    walls.push(boxWall(x, z, 1.5, 1.5));
  }
  for (let i = 0; i < 16; i++) {                         // fret empilé dans les coins
    const cx = (i % 2 ? -1 : 1) * (24 + r() * 7), cz = 14 + r() * 7 - (i % 4 > 1 ? 34 : 0), s = 1.2 + r() * 1.3;
    if (cx > 20 && cz < 8) continue;
    cargoCrate(h, n, cx, cz, s, [SK.O, SK.T, SK.W, SK.G, SK.R][Math.floor(r() * 5)], r() < .5 ? d.a : d.b); if (s > 1.7 && r() < .6) cargoCrate(h, n, cx + .1, cz, s * .7, SK.T, d.a, s);
    walls.push(boxWall(cx, cz, s, s, s));
  }
  /* aire du vaisseau */
  const sx = -15, sz = 4;
  h.push(paint(tubeY([[8.4, 0], [8.2, .13], [7.5, .15], [.1, .15]], sx, 0, sz, 64), SK.D), paint(tubeY([[7.35, .15], [7.3, .17], [6.7, .17], [6.65, .15]], sx, 0, sz, 64), SK.O));
  for (let i = 0; i < 4; i++) h.push(paint(box(.3, .05, 2.4, 0, .16, 4.2), SK.W).rotateY(i * Math.PI / 2).translate(sx, 0, sz));
  for (const [ax, az, ry] of [[-9.6, -4, .5], [8.6, 6.8, -2.2]]) {                                  // servantes et ombilicaux
    const q = { h: [], n: [] }; q.h.push(paint(box(1.6, 1.5, 1.0, 0, .95, 0), SK.O), paint(box(1.7, .12, 1.1, 0, 1.76, 0), SK.D), paint(bar([-.6, 1.8, 0], [-.6, 3.4, 0], .07), SK.G), paint(box(.7, .45, .08, -.6, 3.3, .1), SK.D)); for (const u of [-.6, .6]) q.h.push(paint(ball(.22, u, .2, .4, 10, 8), SK.D), paint(ball(.22, u, .2, -.4, 10, 8), SK.D));
    q.n.push(paint(box(.6, .35, .02, -.6, 3.3, .15), dim(d.a, .4))); putPart(h, n, q, mtx(sx + ax, 0, sz + az, 0, ry, 0));
  }
  n.push(paint(new THREE.TorusGeometry(7.4, .09, 5, 72).rotateX(Math.PI / 2).translate(sx, .19, sz), dim(d.a, .5)), paint(new THREE.TorusGeometry(5, .05, 4, 64).rotateX(Math.PI / 2).translate(sx, .17, sz), dim(d.b, .3)));
  walls.push(boxWall(sx, sz, 9, 10, 4));
  /* comptoir */
  wall(5, .6, -15, 14, 1.2, 1.3, SK.D); wall(5, 1.28, -15, 14.4, .13, 1.9, SK.W); for (let x = -1.6; x <= 12; x += 1.7) wall(x, .62, -14.32, 1.5, 1.0, .1, accent);
  n.push(paint(box(13.6, .07, .05, 5, .95, -14.2), d.b), paint(box(13.6, .05, .05, 5, .3, -14.2), dim(d.a, .7)));
  for (let x = 0; x <= 11; x += 2.2) { h.push(paint(tubeY([[.3, 0], [.28, .05], [.06, .09], [.06, .82], [.34, .86], [.37, .94], [.3, 1.0], [.02, 1.02]], x, 0, -13.2, 18), SK.G), paint(tubeY([[.38, .9], [.39, .93], [.36, .98], [.3, 1.01]], x, 0, -13.2, 18), SK.R)); }
  wall(5, 2.2, -19.5, 12, .12, .7, SK.G); wall(5, 3.4, -19.5, 12, .12, .7, SK.G); wall(5, 2.7, -19.9, 12.4, 3.4, .16, SK.D); for (const x of [-1.1, 5, 11.1]) wall(x, 2.2, -19.6, .16, 4.4, .6, SK.G);
  for (let i = 0; i < 40; i++) n.push(paint(box(.14, .3 + r() * .28, .14, -.6 + r() * 11.2, (i % 2 ? 2.45 : 3.65), -19.5), [d.a, d.b, C.GN, C.OR][i % 4].map(v => v * .28)));
  glowSign(n, 5, 5.3, -D + .7, 7, d.b);
  walls.push(boxWall(5, -15, 14.4, 1.9, 1.4));
  /* table holographique */
  h.push(paint(tubeY([[1.5, 0], [1.4, .12], [.7, .3], [.62, .7], [1.5, .98], [1.62, 1.05], [1.62, 1.14], [.02, 1.15]], 5, 0, 2, 32), SK.G));
  n.push(paint(new THREE.TorusGeometry(1.6, .05, 4, 48).rotateX(Math.PI / 2).translate(5, 1.15, 2), d.a));
  walls.push(boxWall(5, 2, 2.8, 2.8, 1.2));
  const holo = new THREE.Group();
  const wire = (geo, c) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), wireframe: true, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
  holo.add(wire(new THREE.SphereGeometry(1.05, 18, 12), dim(d.a, .6)), wire(new THREE.TorusGeometry(1.6, .02, 3, 40), dim(d.b, .8)));
  holo.children[1].rotation.x = 1.25;
  holo.position.set(5, 2.7, 2);
  group.add(holo);
  /* terminaux */
  const spots = [], tabs = d.tabs || [['missions', 'Missions'], ['atelier', 'Atelier'], ['marche', 'Marché'], ['hangar', 'Hangar'], ['equipage', 'Équipage'], ['base', 'Votre base']];
  let openTab = null;
  tabs.forEach(([tab, label], i) => {
    const z = -13 + i * (tabs.length > 5 ? 6.2 : 7.2), x = W - 3.4, col = i % 2 ? d.b : d.a;
    wall(x + .1, .5, z, 1.2, 1.0, 2.3, SK.D); wall(x - .1, 1.12, z, 1.7, .26, 2.7, SK.W); wall(x + .5, 2.65, z, .22, 2.5, 3.0, SK.D); wall(x + .62, 2.65, z, .1, 2.7, 3.2, accent); for (const t of [-1, 1]) wall(x + .75, 1.9, z + t * 1.2, .16, 3.8, .16, SK.G);
    n.push(paint(box(.04, 1.9, 2.5, x + .34, 2.65, z), dim(col, .12)), paint(box(.06, .08, 2.6, x + .33, 3.75, z), col), paint(box(.06, .08, 2.6, x + .33, 1.55, z), col), paint(box(.9, .05, 1.9, x - .2, 1.34, z), dim(col, .5)));
    for (let k = 0; k < 6; k++) n.push(paint(box(.03, .07, .5 + r() * 1.5, x + .31, 2.05 + k * .26, z - .4 + r() * .8), dim(col, .55)));
    walls.push(boxWall(x + .2, z, 2, 2.9, 3.6));
    spots.push({ p: new V3(x - 2, 0, z), r: 2.9, label: 'Terminal · ' + label, marker: { label, color: i % 2 ? '#ff5ad8' : '#27f3ff', lift: 4.6 }, fn: () => { openTab = tab; exitFoot(); } });
  });
  meshPair(group, h, n, [.01, .015, .02], .27, 0);
  const floor = new THREE.Mesh(mergeGeometries(floorH), hullShader(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .38, envMapIntensity: 1.2 }), { dens: .34, wear: 1.3 }));
  const roof = new THREE.Mesh(mergeGeometries(roofH), hullMaterial([0, 0, 0], .3, 0)); roof.userData.noCast = true;
  group.add(floor, roof);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), skyView(d.sky, hashStr(stationId) % 9973));
  view.position.set(-4, 5.5, -D - 22);
  group.add(view);
  /* le vaisseau du joueur, garé sur son aire */
  const paintDef = paintFor(G.paint), model = SHIP_MODELS[G.ship];
  const ship = new THREE.Group();
  ship.add(assembleShip(model.build(), paintDef, playerHurt), assembleShip(shipAttachments(model, G.up), paintDef, playerHurt));
  ship.scale.setScalar(model.scale * 1.15);
  ship.position.set(sx, 2.3, sz); ship.rotation.y = -.75;
  group.add(ship);
  deck.add(group);
  const place = makePlace({
    scene: deck, group, walls, spots, ceil: H, title: def.name, goal: () => 'Les terminaux sont le long du mur de droite',
    spawn: new V3(-5, 0, 8), yaw: -1.25, camDist: 7, gravity: 16,
    accents: [{ p: [5, 5, -17], c: d.b.map(v => v * .3 + .4), k: 26 }, { p: [W - 7, 5, 2], c: d.a.map(v => v * .3 + .4), k: 34 }],
    tick: () => { holo.rotation.y = worldTime * .5; view.material.uniforms.uT.value = worldTime; },
    exit: silent => {
      deck.remove(group); disposeGroup(group);
      if (silent) return;
      openStation(stationId);
      if (openTab) { stationTab = openTab; renderStation(); }
    }
  });
  spots.push({ p: new V3(sx + 6.5, 0, sz), r: 4.2, label: 'Remonter à bord', marker: { label: 'Votre vaisseau', color: '#4dffa6', lift: 4.4 }, fn: () => exitFoot() });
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
  const y = r > 300 ? lerp(heightAt(x, z), meshAt(x, z), smooth(r, 300, 460)) : heightAt(x, z);              // au loin, le relief affiché est plus simple
  return surfType === 'terra' || surfType === 'ocean' ? Math.max(y, .4) : y;
}
function townPassable(x, z) {
  const r = Math.hypot(x, z);
  if (surfType === 'gas') return r < 31.5;
  if (r > 2060) return false;
  return !(surfType === 'terra' || surfType === 'ocean') || r < 40 || heightAt(x, z) > .9;
}
function lightPillar(color, height = 90) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, height, 8, 1, true).translate(0, height / 2, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(...color).multiplyScalar(.22), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  return m;
}
const siteRock = {};
function siteModel(kind, good, seed) {
  const g = new THREE.Group(), h = [], n = [], r = seeded(seed);
  if (kind === 'gisement') {                                           // affleurement : la même roche que les astéroïdes, plantée dans le sol
    const cristal = good === 'cristal', mat = siteRock[good] ||= cristal ? rockMaterial({ color: 0x4a505c, dust: 0x8a93a2, vein: [.10, .95, 1.35], crystal: true }) : rockMaterial({ color: 0x5e463c, dust: 0x9a6248, vein: [2.6, .85, .10] });
    const m = new THREE.Mesh(crystalRock(9, cristal ? 6 : 3, cristal ? 34 : 9), mat);
    m.scale.set(2.5, 2.1, 2.5); m.position.y = .35; m.rotation.y = r() * 6; g.add(m);
    for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(m.geometry, mat), t = i * 1.7 + r(); q.scale.setScalar(.35 + r() * .5); q.position.set(Math.cos(t) * (2.6 + r()), .1, Math.sin(t) * (2.6 + r())); q.rotation.set(r(), r() * 6, r()); g.add(q); }
    castAll(g);
    return g;
  }
  if (kind === 'sonde') {                                              // sonde tombée : corps couché, ailes tordues, parabole fêlée, sillon de terre
    const body = [], lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.25, .3, 1.12)).setPosition(0, 1.35, 0);
    body.push(paint(tubeY([[.35, -1.9], [.85, -1.7], [1.1, -1.35], [1.1, 1.1], [.95, 1.35], [.6, 1.5]], 0, 0, 0, 24), SK.W), paint(tubeY([[1.12, -.35], [1.18, -.3], [1.18, .1], [1.12, .15]], 0, 0, 0, 24), SK.O), paint(tubeY([[1.12, .6], [1.16, .63], [1.16, .8], [1.12, .83]], 0, 0, 0, 24), SK.D), paint(tubeY([[.02, -1.95], [.5, -2.6], [.62, -2.62], [.38, -1.85]].reverse(), 0, 0, 0, 20), SK.D));
    for (let i = 0; i < 6; i++) { const t = i * TAU / 6; body.push(paint(box(.34, .55, .2, 0, 0, 0).translate(0, .3 - (i % 2) * 1.2, 1.12).rotateY(t), SK.G)); }
    const bn = [paint(box(.36, .07, .02, 0, 0, 0).translate(0, .95, 1.14), [2.2, .5, .1]), paint(ball(.1, 0, 1.62, 0, 10, 8), C.RD)];
    putPart(h, n, { h: body, n: bn }, lean);
    putPart(h, n, dishPart(1.2), mtx(1.75, 2.35, .3, -.4, 0, -1.0));
    putPart(h, n, solarPart(3.4, 1.7), mtx(-1.1, 1.0, .4, .3, 2.85, .34)); putPart(h, n, solarPart(2.6, 1.7), mtx(1.5, .7, -.9, -.5, .35, -.10));
    for (let i = 0; i < 9; i++) h.push(paint(plate([[-.35, -.2], [.3, -.28], [.38, .15], [-.2, .3]], .04, .02, .008), i % 3 ? SK.G : SK.W).rotateX(r() * 1.2 - .6).rotateY(r() * 6).translate((r() - .5) * 8, .12 + r() * .1, 2 + r() * 4));
  } else if (kind === 'ruine') {                                       // cercle de stèles gravées, socle à degrés, anneau suspendu
    const ST = [.20, .19, .20], SD = [.10, .095, .105], VI = [.95, .42, 2.1];
    h.push(paint(tubeY([[4.6, -.6], [4.6, .02], [4.4, .10], [3.5, .11], [3.4, .34], [2.6, .36], [2.5, .62], [1.9, .66], [.02, .66]], 0, 0, 0, 40), ST));
    for (let i = 0; i < 24; i++) h.push(paint(box(.03, .02, .8, 0, 0, 0).translate(0, .112, 3.95).rotateY(i * TAU / 24), SD));
    n.push(paint(new THREE.TorusGeometry(2.05, .022, 5, 60).rotateX(Math.PI / 2).translate(0, .675, 0), VI));
    for (let i = 0; i < 6; i++) {
      const t = i / 6 * TAU, H = 4.2 + r() * 3.6, broke = r() < .35, H2 = broke ? H * .55 : H, tilt = (r() - .5) * .14, M = mtx(Math.cos(t) * 5.9, -.4, Math.sin(t) * 5.9, tilt, -t - Math.PI / 2, tilt * .6), ph = [], pn = [];
      const shape = broke ? [[-.72, 0], [.72, 0], [.64, H2 * .8], [.30, H2], [.05, H2 * .86], [-.35, H2 * .95], [-.65, H2 * .7]] : [[-.72, 0], [.72, 0], [.60, H2 * .86], [.18, H2], [-.18, H2 * 1.02], [-.60, H2 * .84]];
      ph.push(paint(plate(shape, .62, 0, .07).rotateX(-Math.PI / 2).translate(0, 0, .1), ST), paint(plate([[-.44, .5], [.44, .5], [.38, H2 * .74], [-.38, H2 * .74]], .05, 0, .02).rotateX(-Math.PI / 2).translate(0, 0, -.27), SD));
      for (let k = 0; k < Math.floor(H2 * 1.5); k++) {                 // glyphes : un trait, un arc ou un point
        const y = .85 + k * .42, q = r(); if (y > H2 * .68) break;
        pn.push(paint(q < .4 ? box(.34, .035, .02, 0, y, -.32) : q < .75 ? new THREE.TorusGeometry(.12, .02, 4, 14, 3.6).rotateZ(r() * 6).translate((r() - .5) * .2, y, -.32) : box(.05, .22, .02, (r() - .5) * .4, y, -.32), VI.map(v => v * (.35 + r() * .8))));
      }
      if (!pn.length) pn.push(paint(box(.3, .035, .02, 0, .8, -.32), VI));
      putPart(h, n, { h: ph, n: pn }, M);
    }
    for (let i = 0; i < 12; i++) h.push(paint(new THREE.DodecahedronGeometry(.2 + r() * .45, 0).scale(1, .6, 1.2).rotateY(r() * 6).translate((r() - .5) * 15, .05, (r() - .5) * 15), ST));
    h.push(paint(new THREE.TorusGeometry(1.55, .13, 8, 48).translate(0, 3.0, 0), SD)); n.push(paint(new THREE.TorusGeometry(1.40, .028, 6, 60).translate(0, 3.0, 0), VI), paint(ball(.16, 0, 3.0, 0, 16, 12), [2.2, 1.3, 3.6]));
  } else {
    const c = crateModel(); c.scale.setScalar(2.2); c.position.y = 1.45; g.add(c);
    h.push(paint(box(3.6, .22, 3.6, 0, .08, 0), SK.D), paint(box(3.3, .06, 3.3, 0, .22, 0), SK.G)); for (const u of [-1, 1]) for (const v of [-1, 1]) h.push(paint(box(.5, .34, .5, u * 1.7, .12, v * 1.7), SK.O));
    n.push(paint(new THREE.TorusGeometry(1.75, .03, 5, 48).rotateX(Math.PI / 2).translate(0, .27, 0), dim(C.GN, .6)));
  }
  if (h.length) meshPair(g, h, n, [.04, .05, .08], .7, 0);
  castAll(g);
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
    solidBox(x, z, 6, 1.0, 1.4, SK.G); h.push(paint(box(6.3, .10, 1.7, x, y + 1.06, z), SK.D));
    for (let i = 0; i < 6; i++) h.push(paint(box(.9, .8, .05, x - 2.5 + i, y + .5, z + .72), i % 2 ? SK.T : SK.O));
    for (const s of [-3.2, 3.2]) for (const t of [-1.9, 1.7]) h.push(paint(bar([x + s, y, z + t], [x + s, y + (t > 0 ? 3.3 : 3.9), z + t], .07), SK.D));
    for (let i = 0; i < 9; i++) {                                      // auvent de toile rayée, creusé entre les mâts
      const u0 = -3.6 + i * .8; for (let k = 0; k < 6; k++) { const sag = q => Math.sin(q / 6 * Math.PI) * .28, z0 = -2.3 + k * .78, dy = q => 3.95 - q * .11 - sag(q); h.push(paint(box(.8, .035, .80, 0, 0, 0).rotateX(Math.atan2(dy(k) - dy(k + 1), .78)).translate(x + u0 + .4, y + (dy(k) + dy(k + 1)) / 2, z + z0 + .39), i % 2 ? SK.W : SK.R)); }
    }
    for (let i = 0; i < 5; i++) { h.push(paint(bar([x - 2.6 + i * 1.3, y + 3.25, z + 1.9], [x - 2.6 + i * 1.3, y + 2.95, z + 1.9], .012), SK.D)); n.push(paint(ball(.085, x - 2.6 + i * 1.3, y + 2.88, z + 1.9, 10, 8), [2.6, 1.5, .55])); }
    for (let i = 0; i < 4; i++) { h.push(paint(box(.95, .28, .8, x - 2.2 + i * 1.45, y + 1.24, z), SK.D)); for (let k = 0; k < 9; k++) h.push(paint(ball(.13, x - 2.55 + i * 1.45 + (k % 3) * .32, y + 1.42, z - .24 + Math.floor(k / 3) * .24, 8, 6), [[.55, .12, .04], [.12, .32, .08], [.60, .42, .08], [.25, .10, .35]][i])); }
    for (let i = 0; i < 5; i++) { const s = .95 + rnd() * .35; cargoCrate(h, n, x - 2.6 + i * 1.3, z - 2.9, s, i % 2 ? SK.T : SK.O, [1.6, .8, .2], y); walls.push(boxWall(x - 2.6 + i * 1.3, z - 2.9, s, s, y + s)); }
  }
  /* bureau des colons */
  { const [x, z] = office, y = gy(x, z);
    solidBox(x + 3.6, z, 3.6, 3.1, 4.4, SK.W); h.push(paint(box(4.5, .18, 5.3, x + 3.45, y + 3.2, z), SK.G), paint(box(3.8, .30, 4.6, x + 3.6, y + .12, z), SK.D));
    for (const t of [-2.2, 2.2]) for (const s of [1.8, 5.4]) h.push(paint(box(.22, 3.2, .22, x + s, y + 1.6, z + t), SK.O));
    for (let i = 0; i < 6; i++) h.push(paint(box(3.0, 2.3, .06, x + 3.6, y + 1.6, z + (i < 3 ? -1 : 1) * 2.23).translate((i % 3) * .02, 0, 0), SK.G));
    h.push(paint(box(.10, 2.3, 1.15, x + 1.77, y + 1.35, z - 1.2), SK.D), paint(box(.12, 1.25, 1.95, x + 1.77, y + 1.85, z + .75), SK.D), paint(box(1.1, .5, 1.1, x + 4.4, y + 3.5, z - 1), SK.G), paint(tubeY([[.4, 0], [.42, .02], [.42, .10], [.4, .12]], x + 4.4, y + 3.72, z - 1, 18), SK.D));
    n.push(paint(box(.03, 1.05, 1.75, x + 1.70, y + 1.85, z + .75), [.95, .62, .28]), paint(box(.03, .05, .9, x + 1.70, y + 2.62, z - 1.2), [.4, 1.2, 1.5]));
    putPart(h, n, dishPart(.8), mtx(x + 3.2, y + 3.6, z + 1.3, -.6, .5, 0)); putPart(h, n, mastPart(3.2, 4), mtx(x + 4.9, y + 3.3, z + 1.7));
  }
  /* lampadaires */
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + .5, rr = gas ? 29 : 30.5, x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = gy(x, z);
    h.push(paint(tubeY([[.26, 0], [.24, .3], [.10, .42], [.065, 4.3], [.05, 4.4]], x, y, z, 12), SK.D), paint(bar([x, y + 4.3, z], [x - Math.cos(a) * 1.0, y + 4.72, z - Math.sin(a) * 1.0], .05), SK.D), paint(box(.62, .10, .26, 0, 0, 0).rotateY(-a).translate(x - Math.cos(a) * 1.15, y + 4.72, z - Math.sin(a) * 1.15), SK.G));
    n.push(paint(box(.52, .03, .19, 0, 0, 0).rotateY(-a).translate(x - Math.cos(a) * 1.15, y + 4.66, z - Math.sin(a) * 1.15), [3.0, 1.9, .85]));
    walls.push(boxWall(x, z, .5, .5));
  }
  meshPair(group, h, n, [.03, .04, .06], .38, 0);
  const place = makePlace({
    scene: surf, group, walls, spots, title: planet.site, gravity: planet.type === 'moon' ? 6 : 16, camDist: 7.5,
    ground: townGround, passable: townPassable, spawn: new V3(7, 0, 9), yaw: .65, goal: () => quest.on ? (quest.done.every(Boolean) ? 'Retournez voir le colon' : `Relancez les balises (${quest.done.filter(Boolean).length}/3)`) : 'Explorez les environs'
  });
  place.ship = new V3(); walls.push(place.shipWall = boxWall(0, 0, 8.4, 9.6, PAD_Y + 2.2)); farSpots(place);
  spots.push({ p: place.ship, r: 9, label: 'Remonter à bord', marker: { label: 'Votre vaisseau', color: '#4dffa6', lift: 20 }, fn: () => exitFoot() });
  /* le marchand */
  const good = PLANET_GOOD[planet.id], price = Math.round(GOODS[good].base * .55);
  let stock = 10;
  spots.push({ p: new V3(stall[0], 0, stall[1] + 2.2), r: 3.6, get label() { return stock > 0 ? `Acheter · ${GOODS[good].name.split(' ')[0]} ${fmt(price)} CR` : 'Étal vide'; }, marker: { label: 'Marchand', color: '#ffd070' },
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
    const g = new THREE.Group(), bh = [paint(tubeY([[.75, 0], [.70, .35], [.30, .5], [.14, .7], [.10, 3.3], [.24, 3.4], [.26, 3.5]], 0, 0, 0, 18), SK.G), paint(tubeY([[.16, 1.2], [.2, 1.22], [.2, 1.6], [.16, 1.62]], 0, 0, 0, 18), SK.O), paint(bar([-.8, 2.6, 0], [.8, 2.6, 0], .035), SK.D), paint(box(.4, .55, .3, 0, .95, .22), SK.D)];
    meshPair(g, bh, [paint(ball(.12, -.85, 2.6, 0), C.CY), paint(ball(.12, .85, 2.6, 0), C.CY)]);
    const lamp = new THREE.Mesh(new THREE.CapsuleGeometry(.20, .22, 6, 16), new THREE.MeshBasicMaterial());
    lamp.position.y = 3.8; g.add(lamp);
    g.position.copy(p); group.add(g);
    const color = () => lamp.material.color.setRGB(...(quest.done[i] ? [.2, 2.4, 1] : [2.8, .2, .15]));
    color();
    spots.push({ p, r: 3.4, label: 'Relancer la balise', visible: () => quest.on && !quest.done[i], marker: { label: 'Balise', color: '#ff6a2a', edge: true, lift: 5 },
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
      const guarded = (kind === 'caisse' || kind === 'ruine') && !G.zones[key] ? guardSite(place, p, kind === 'caisse' ? (planet.R > 700 ? 2 : 1) : 1) : () => false;
      if (kind === 'caisse' || kind === 'ruine') place.armed = true;
      const label = { gisement: 'Gisement', sonde: 'Sonde écrasée', ruine: 'Ruines', caisse: 'Cache' }[kind];
      spots.push({ p, r: 7.5, label: { gisement: 'Extraire le minerai', sonde: 'Fouiller la sonde', ruine: 'Déchiffrer les ruines', caisse: 'Ouvrir la cache' }[kind], visible: () => !G.zones[key],
        marker: { label, color: { gisement: '#ffb23e', sonde: '#27f3ff', ruine: '#b88cff', caisse: '#4dffa6' }[kind], lift: 7 },
        fn: () => {
          if (guarded()) { Sound.fx.deny(); return toast('Gardes encore actifs : éliminez-les d’abord'); }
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
    spots.push({ p: rover.p, r: 4.6, label: 'Monter dans le rover', marker: { label: 'Rover', color: '#9fd8ff', lift: 5 }, fn: enterRover });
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
    castAll(town.group);
    surfGroup.add(town.group);
  }
  { const x = wildLand ? player.pos.x : 0, z = wildLand ? player.pos.z : 0, y = townGround(x, z), rx = wildLand ? x + 13 : 31, rz = wildLand ? z - 4 : -10;      // le vaisseau, la sortie et le rover sont là où l'on s'est posé
    town.ship.set(x, wildLand ? y : 0, z); Object.assign(town.shipWall, boxWall(x, z, 8.4, 9.6, y + 3.3)); town.spawn.set(x + 7, 0, z + 9);
    if (rover.model) { rover.p.set(rx, townGround(rx, rz), rz); rover.heading = -1.2; rover.speed = 0; } }
  town.exit = silent => { if (!silent) stationAngle = Math.atan2(camera.position.x - town.ship.x, camera.position.z - town.ship.z); };
  clearComms();
  if (rover.model) { const place = foot.place; foot.place = town; placeRover(); foot.place = place; }
  enterFoot(town);
  banner(planetHere.site.toUpperCase(), planetHere.name + moodLabel(), '#ffb23e', 2400);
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
  const sec = (list, k = 3) => loft(list.map(([z, wd, ht]) => ({ z, w: wd, h: ht, y: 0 })), k), aft = [18, -12];
  const A = [.17, .18, .20], B = [.115, .12, .135], RUST = [.17, .085, .05];
  h.push(paint(sec([[-172, 2.5, 2], [-160, 9, 6.5], [-118, 21, 14], [-60, 26, 18], [-20, 25, 17], [6, 21, 14]]), A));
  h.push(paint(sec([[52, 22, 15], [80, 30, 21], [140, 33, 23], [158, 25, 17]]).translate(...aft, 0), A));
  /* carène, dorsale et bandeaux : lignes fortes qui se lisent de loin */
  h.push(paint(sec([[-140, 3, 3], [-90, 7, 5], [-10, 8, 6]], 2).translate(0, -16, 0), B), paint(sec([[-104, 5, 3], [-80, 9, 7], [-52, 10, 9], [-30, 7, 6]], 2).translate(0, 18, 0), B), paint(sec([[70, 6, 5], [92, 12, 10], [136, 11, 9], [146, 7, 6]], 2).translate(aft[0], aft[1] + 22, 0), B));
  for (const [z, wd, ht, off] of [[-118, 21.6, 14.6, [0, 0]], [-88, 24.4, 16.7, [0, 0]], [-60, 26.7, 18.6, [0, 0]], [-20, 25.7, 17.6, [0, 0]], [82, 30.9, 21.7, aft], [112, 32.4, 22.7, aft], [140, 33.8, 23.7, aft]]) h.push(paint(sec([[z - 1.4, wd * .985, ht * .985], [z - 1, wd, ht], [z + 1, wd, ht], [z + 1.4, wd * .985, ht * .985]], 1).translate(...off, 0), w.id === 'argo' ? RUST : B));
  /* la cassure : membrures tordues, planchers sectionnés, câbles */
  for (let i = 0; i < 13; i++) { const k = i / 12, z = lerp(8, 50, k), x = aft[0] * k + (r() - .5) * 3, y = aft[1] * k + (r() - .5) * 2, R = lerp(1, 1.12, k); h.push(paint(new THREE.TorusGeometry(1, .035, 7, 30, TAU * (.45 + r() * .45)).rotateZ(r() * 6).scale(20 * R, 14 * R, 14).rotateY((r() - .5) * .18).translate(x, y, z), B)); }
  for (let i = 0; i < 7; i++) { const y = -9 + i * 3; h.push(paint(box(26 + r() * 8, .5, 12 + r() * 12, 2, y, 9 + r() * 5), B)); h.push(paint(box(28 + r() * 8, .5, 10 + r() * 12, aft[0], y + aft[1], 48 - r() * 5), B)); }
  for (let i = 0; i < 16; i++) { const t = r() * TAU, x = Math.cos(t) * 17, y = Math.sin(t) * 11; let p = [x, y, 6]; for (let k = 1; k < 5; k++) { const q = [x + (r() - .5) * 9 * k * .5, y - k * 1.2 + (r() - .5) * 3, 6 + k * (3 + r() * 4)]; h.push(paint(bar(p, q, .22 + r() * .25), B)); p = q; } }
  for (let i = 0; i < 46; i++) { const k = 1.5 + r() * 5; h.push(paint(plate([[-k, -k * .5], [k * .6, -k * .7], [k, k * .35], [-k * .35, k * .8]], .3, 0, .06).rotateX(r() * 6).rotateY(r() * 6).translate(9 + (r() - .5) * 70, -6 + (r() - .5) * 52, 28 + (r() - .5) * 52), r() < .4 ? RUST : A)); }
  /* bordés : machinerie, hublots pour la plupart éteints */
  for (const s of [-1, 1]) {
    for (const [z, len, x, hh, off] of [[-92, 44, 23.4, 9, [0, 0]], [-40, 42, 26, 11, [0, 0]], [96, 46, 31, 13, aft], [134, 30, 33, 14, aft]]) greebleFace(h, -len / 2, len / 2, -hh, hh * .4, 80, w.seed + Math.round(z) + s * 7, mtx(off[0] + s * x * .97, off[1], z, 0, s * Math.PI / 2, 0), 2.8);
    for (const [z0, z1, x, y, off] of [[-112, -24, 25.4, 6, [0, 0]], [74, 144, 32.2, 8, aft]]) for (let z = z0; z < z1; z += 2.6) for (const row of [0, 2.2]) {
      const q = r(); n.push(paint(box(.3, .7, 1.2, off[0] + s * (x - Math.abs(z - (z0 + z1) / 2) * .02), off[1] + y + row, z), q < .08 ? SK.warm.map(v => v * .8) : q < .13 ? dim(w.tint, .7) : [.008, .010, .014]));
    }
  }
  for (const [x, y, z, len] of [[0, 24, -66, 46], [0, 22, -44, 28], [aft[0], 20, 105, 52], [aft[0] + 5, 18, 128, 30]]) { putPart(h, n, mastPart(len, 3 + z), mtx(x, y - 2, z, .06, 0, .05 * Math.sign(x + .1))); }
  putPart(h, n, dishPart(9), mtx(-9, 25, -78, -.7, .4, .5)); putPart(h, n, radiatorPart(26, 34, [.06, .012, .004]), mtx(aft[0] + 40, aft[1] + 6, 104, 0, .3, .12));
  for (const [x, y, k] of [[-13, 0, 1], [13, 0, 1], [0, 9, .8], [0, -10, .8]]) h.push(paint(tube([[6, 154], [7, 158], [11, 172], [10.4, 172.2], [6.2, 159], [.1, 157]].map(([a, z]) => [a * k, z]), aft[0] + x, aft[1] + y, 0, 30), B));
  meshPair(g, h, n, [.05, .07, .14], .08, .02);
  if (w.small) g.scale.setScalar(.01);
  g.position.copy(w.pos);
  g.rotation.set(r() * .5 - .25, r() * 6, r() * .5 - .25);
  return g;
}
for (const w of WRECKS) if (!w.small) { w.mesh = wreckExterior(w); scene.add(w.mesh); w.mesh.updateMatrixWorld(true); }

function sentry(place, x, z, level, cell) {
  const g = new THREE.Group(), h = [], n = [];
  h.push(paint(ball(.42, 0, 0, 0, 20, 14), SK.D), paint(tube([[.30, -.46], [.36, -.44], [.36, -.34], [.30, -.30]], 0, 0, 0, 24), SK.G), paint(tube([[.24, -.52], [.30, -.47], [.30, -.40]], 0, 0, 0, 24), SK.D));
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; h.push(paint(plate([[-.26, -.30], [.26, -.30], [.34, .16], [.12, .44], [-.12, .44], [-.34, .16]], .07, .50, .02).rotateZ(a), SK.R), paint(bar([0, .4, .1], [0, .62, .34], .05), SK.G).rotateZ(a + Math.PI / 3), paint(tube([[.09, .30], [.12, .34], [.12, .48], [.05, .56]], 0, .66, 0, 12), SK.G).rotateZ(a + Math.PI / 3)); n.push(paint(new THREE.CircleGeometry(.075, 10).translate(0, .66, .565), [1.6, .5, .1]).rotateZ(a + Math.PI / 3)); }
  for (const s of [-1, 1]) h.push(paint(bar([s * .62, -.12, .2], [s * .62, -.12, -.62], .055), SK.D), paint(box(.14, .2, .42, s * .62, -.12, .05), SK.G));
  meshPair(g, h, [...n, paint(ball(.15, 0, 0, -.40, 14, 10), C.RD), paint(hoop(.27, .012, 0, 0, -.51, 28), C.RD)], [.12, .02, .01], 1.6, 0);
  castAll(g);
  place.group.add(g);
  const s = { g, p: g.position, alive: true, hp: 2 + level, max: 2 + level, fireT: rand(1, 2.2), phase: rand(0, 6), home: new V3(x, 2.3, z), cell, awake: false };
  s.p.copy(s.home);
  s.hurt = (d = 1) => {
    if (!s.alive) return;
    s.awake = true;
    sparkAt(s.p, 1, .5, .2, 6, 8); hitFeedback(s, d * 10, s.hp - d <= 0);
    if ((s.hp -= d) > 0) return Sound.fx.hit();
    s.alive = false; g.visible = false;
    explode(s.p, s.heavy ? .5 : .28, false); Sound.fx.boom(s.heavy ? 1 : .5); shatterSmall(g.children[0].geometry, s, g.scale.x); s.onDown?.();
    const cr = (s.heavy ? 200 : 60) * level; earn(cr); toast(`Sentinelle détruite : +${cr} CR`);
  };
  place.sentries.push(s);
  return s;
}
const clearLine = (a, b, walls) => { for (let i = 1; i < 12; i++) { const x = lerp(a.x, b.x, i / 12), z = lerp(a.z, b.z, i / 12); if (walls.some(w => !w.thin && x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && (w.h ?? 99) > 2)) return false; } return true; };
function updateSentries(dt) {
  const place = foot.place;
  for (const s of place.sentries) {
    if (!s.alive) continue;
    if (s.kind === 'crawler') { updateCrawler(s, dt); continue; }
    if ((s.stun = (s.stun || 0) - dt) > 0) { s.g.rotation.z = Math.sin(worldTime * 30) * .15; continue; } s.g.rotation.z = 0;
    const d = Math.hypot(foot.p.x - s.p.x, foot.p.z - s.p.z), base = place.ground(s.p.x, s.p.z);
    const sees = !foot.rover && d < (place.scene === surf ? 32 : 24) && clearLine(s.p, foot.p, place.walls);
    if (sees) s.awake = true;
    let tx = s.home.x + Math.cos(worldTime * .6 + s.phase) * 2.6, tz = s.home.z + Math.sin(worldTime * .6 + s.phase) * 2.6;
    if (s.awake && sees && d > 7.5) { tx = foot.p.x; tz = foot.p.z; }
    else if (s.awake && sees) { tx = s.p.x + Math.cos(worldTime + s.phase) * 2; tz = s.p.z + Math.sin(worldTime + s.phase) * 2; }
    const dx = tx - s.p.x, dz = tz - s.p.z, l = Math.hypot(dx, dz) || 1, v = Math.min(l, 3.4 * dt);
    const nx = s.p.x + dx / l * v, nz = s.p.z + dz / l * v;
    if (!place.walls.some(w => nx > w.x0 - .6 && nx < w.x1 + .6 && nz > w.z0 - .6 && nz < w.z1 + .6 && (w.h ?? 99) > 2)) { s.p.x = nx; s.p.z = nz; }
    s.p.y = base + (s.heavy ? 2.9 : 2.3) + Math.sin(worldTime * 2.4 + s.phase) * .25;
    s.g.rotation.y = Math.atan2(s.p.x - foot.p.x, s.p.z - foot.p.z);
    if (sees && (s.fireT -= dt) <= 0) {
      s.salvo = s.salvo > 0 ? s.salvo - 1 : s.heavy ? 2 : 0; s.fireT = s.salvo > 0 ? .16 : rand(1.3, 2.3);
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
  const slab = (x, z, wd, dp, broken) => {                // cloison à deux faces : panneaux, nervures, conduites, parfois éventrée
    const along = wd > dp, L = along ? wd : dp, p = { h: [], n: [] }, k = 4, st = L / k;
    p.h.push(paint(box(L, H, .5, 0, H / 2, 0), SK.D));
    for (const f of [-1, 1]) {
      const q = { h: [], n: [] };
      q.h.push(paint(box(L, .7, .3, 0, .35, .25), SK.G), paint(box(L, .8, .34, 0, H - .4, .25), SK.G), paint(bar([-L / 2, H - 1.1, .38], [L / 2, H - 1.1, .38], .11), broken ? SK.R : SK.G), paint(bar([-L / 2, H - 1.4, .34], [L / 2, H - 1.4, .34], .06), SK.D));
      for (let i = 0; i < k; i++) {
        const cxp = -L / 2 + (i + .5) * st, gone = broken && rnd() < .55;
        q.h.push(paint(box(.3, H, .42, cxp - st / 2, H / 2, .22), SK.G));
        if (gone) { greebleFace(q.h, cxp - st * .4, cxp + st * .4, 1, H - 1.8, 10, Math.floor(rnd() * 9999), mtx(0, 0, .25), .3); for (let c = 0; c < 3; c++) q.h.push(paint(bar([cxp + (rnd() - .5) * 2, H - 1.4, .4], [cxp + (rnd() - .5) * 2, H - 2.4 - rnd() * 1.6, .55 + rnd() * .3], .03), SK.D)); }
        else { q.h.push(paint(box(st - .5, 2.0, .16, cxp, 1.9, .3), broken ? [.20, .15, .13] : [.20, .21, .23]), paint(box(st - .5, H - 4.6, .16, cxp, 3.2 + (H - 4.6) / 2, .3), [.16, .165, .18])); if (rnd() < .4) greebleFace(q.h, cxp - st * .35, cxp + st * .35, 1.1, 2.6, 4, Math.floor(rnd() * 9999), mtx(0, 0, .38), .2); }
      }
      if (rnd() < .4) q.n.push(paint(box(.7, .16, .04, (rnd() - .5) * L * .5, 2.6, .41), dim(rnd() < .5 ? C.RD : w.tint, .22)));
      q.n.push(paint(box(L * .92, .035, .03, 0, .74, .42), dim(w.tint, .07)));
      putPart(p.h, p.n, q, mtx(0, 0, 0, 0, f < 0 ? Math.PI : 0, 0));
    }
    putPart(h, n, p, mtx(x, 0, z, 0, along ? 0 : Math.PI / 2, 0));
    walls.push(boxWall(x, z, wd, dp));
  };
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    const x = cx(i), z = cz(j);
    h.push(paint(box(S, .4, S, x, -.2, z), (i + j) % 2 ? [.075, .078, .085] : [.10, .10, .105]), paint(box(S, .3, S, x, H + .75, z), SK.D)); for (let g = -5; g <= 5; g += .8) h.push(paint(box(1.3, .03, .1, x, .01, z + g), SK.D));
    if (i < COLS - 1 && !links.has(key(i, j) + '|' + key(i + 1, j))) slab(x + S / 2, z, .9, S + .9, rnd() < .3);
    if (j < ROWS - 1 && !links.has(key(i, j) + '|' + key(i, j + 1))) slab(x, z - S / 2, S + .9, .9, rnd() < .3);
    if (i === 0) slab(x - S / 2, z, .9, S + .9);
    if (i === COLS - 1) slab(x + S / 2, z, .9, S + .9);
    if (j === 0) slab(x, z + S / 2, S + .9, .9);
    if (j === ROWS - 1) slab(x, z - S / 2, S + .9, .9);
    h.push(paint(box(.5, .5, S, x - 3, H + .1, z), SK.G), paint(box(S, .4, .5, x, H + .2, z + 3), SK.G), paint(bar([x + 2.4, H + .1, z - S / 2], [x + 2.4, H + .1, z + S / 2], .3), SK.G), paint(bar([x + 3.3, H + .2, z - S / 2], [x + 3.3, H + .2, z + S / 2], .13), SK.O));
    if (rnd() < .55) n.push(paint(box(2.2, .06, .3, x + (rnd() - .5) * 4, H - .15, z + (rnd() - .5) * 4), dim(rnd() < .4 ? C.RD : [1.4, 1.8, 2.4], .45)));
    for (let k = 0; k < 3; k++) { const s = .25 + rnd() * .7; h.push(paint(box(s * 2, s * .5, s, 0, 0, 0), [SK.G, SK.O, SK.D, SK.W][k]).rotateY(rnd() * 6).rotateZ((rnd() - .5) * .8).translate(x + (rnd() < .5 ? -1 : 1) * (4 + rnd()), s * .2, z + (rnd() < .5 ? -1 : 1) * (4 + rnd()))); }
  }
  const wm = meshPair(group, h, n, [0, 0, 0], .45, 0); wm.roughness = .62; wm.metalness = .3;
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
  spots.push({ p: new V3(cx(mid), 0, 3.6), r: 3.4, label: 'Regagner le vaisseau', marker: { label: 'Sas', color: '#4dffa6', lift: 4 }, fn: () => exitFoot() });
  /* caisses */
  for (let c = 0; c < (w.small ? 2 : 5); c++) {
    const [i, j] = takeCell(), p = new V3(cx(i) + (rnd() - .5) * 5, 0, cz(j) + (rnd() - .5) * 5), k = `w-${w.id}-c${c}`;
    const box3 = crateModel(); box3.scale.setScalar(1.5); box3.position.set(p.x, .8, p.z); group.add(box3);
    box3.visible = !G.zones[k];
    walls.push({ ...boxWall(p.x, p.z, 1.6, 1.6, 1.4), thin: true });
    spots.push({ p, r: 2.8, label: 'Ouvrir la caisse', visible: () => !G.zones[k], marker: { label: 'Caisse', color: '#ffd070', lift: 2.4 },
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
    spots.push({ p, r: 2.8, label: 'Lire le journal', marker: { label: 'Journal', color: '#b88cff', lift: 2.4 }, fn: () => { if (comms.cur) return skipLine(); G.zones[`w-${w.id}-l${l}`] = true; Sound.fx.radio(); say(lines.map(t => ['echo', t])); } });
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
  for (let s = 0; s < (w.small ? 2 : 3 + w.level * 2) && deep.length; s++) { const [i, j] = deep[Math.floor(rnd() * deep.length)]; crawler(place, cx(i) + (rnd() - .5) * 6, cz(j) + (rnd() - .5) * 6, w.level); }
  /* le cœur */
  const core = new THREE.Group(), cp = new V3(cx(far[0]), 0, cz(far[1]));
  const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(.85, 5), energyMaterial(new THREE.Color(...w.tint.map(v => v * .34)), new THREE.Color(...w.tint.map(v => v * .30 + .03))));
  const cage = new THREE.MeshStandardMaterial({ color: 0x30343c, metalness: .8, roughness: .35 });
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.55, .09, 10, 60), cage), ringB = new THREE.Mesh(new THREE.TorusGeometry(1.80, .06, 10, 60), cage);
  core.add(gem, ringA, ringB); core.position.set(cp.x, 2.6, cp.z); group.add(core);
  core.visible = !G.zones['core-' + w.id];
  const plinth = new THREE.Mesh(tubeY([[2.1, -.4], [2.0, -.2], [1.7, -.15], [1.55, .25], [1.35, .4], [.02, .4]], 0, 0, 0, 32), new THREE.MeshStandardMaterial({ color: 0x2a2f42, metalness: .8, roughness: .35 }));
  plinth.position.set(cp.x, .4, cp.z); group.add(plinth);
  walls.push({ ...boxWall(cp.x, cp.z, 3, 3, .9), thin: true });
  spots.push({ p: cp, r: 3.8, label: 'Récupérer le cœur', visible: () => !G.zones['core-' + w.id], marker: { label: 'Signal', color: '#8fd8ff', lift: 4 },
    fn: () => {
      G.zones['core-' + w.id] = true; core.visible = false;
      const pay = Math.round(w.reward * rewardK());
      earn(pay); gainXP(400); note('wreck');
      Sound.fx.level(); fx.flash = .7; fx.flashColor.set(.6, .7, 1);
      banner('CŒUR RÉCUPÉRÉ', `+ ${fmt(pay)} CR · les sentinelles s’éveillent`, '#8fd8ff', 3400);
      say(w.core.map(t => ['echo', t]));
      for (let s = 0; s < 2 + w.level; s++) (s % 2 ? crawler : sentry)(place, cp.x + rand(-4, 4), cp.z + rand(-4, 4), w.level).awake = true;
      guardian(place, cp.x, cp.z - 4, w.level).awake = true;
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
    core.rotation.y = worldTime; ringA.rotation.x = worldTime * 1.4; ringB.rotation.z = worldTime * 1.1; gem.material.uniforms.uT.value = worldTime;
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
    return [`Explorer · ${w.name}`, () => enterWreck(w)];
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
