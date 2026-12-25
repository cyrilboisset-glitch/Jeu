/* ============================================================ Acte II « Le Chœur », nouveaux boss, choix, fins, cinématiques, nouvelle partie+ */
Object.assign(CHARS, {
  vael:  { name: 'VAEL — la voix', color: '#c070ff', pitch: 1.45 },
  choir: { name: 'LE CHŒUR', color: '#a050ff', pitch: .5 }
});
SITES.hydre = { name: 'L’Hydre', pos: nadirAt(14500, 228, 350) };
SITES.choeur = { name: 'Le Chœur', pos: nadirAt(13500, 345, 900) };

STORY.push(
  { title: 'L’autre côté', giver: 'sacha', reward: 12000, film: 'acte2',
    brief: 'La Porte s’est rallumée quand l’Oracle s’est tu. Et maintenant elle émet : des voix, des centaines. L’une d’elles m’appelle par mon prénom. Tu viens avec moi ?',
    steps: [
      { type: 'gate', text: 'Traversez la Porte vers Nadir', say: [['echo', 'La Porte est sur la carte. Approchez-la et traversez. Je garde les capteurs ouverts.']] },
      { type: 'dock', station: 'arche', text: 'Amarrez-vous à l’Arche' }
    ],
    outro: [['yuna', 'Un vaisseau d’Orphée… Nous pensions que vous n’existiez plus. Nos grands-parents sont arrivés ici sur l’Argo, il y a quatre-vingts ans.'], ['yuna', 'Depuis, le Chœur chante. Ceux qui l’écoutent trop longtemps finissent par chanter avec lui.'], ['sacha', 'Le Chœur. Ce que j’entendais dans l’Oracle n’en était que l’écho.']] },

  { title: 'Les perles de Thessa', giver: 'yuna', reward: 14000,
    brief: 'Nos filtres mentaux fonctionnent aux perles d’Ysol. Sans elles, l’Arche entend le Chœur. Allez en chercher à l’île-phare.',
    steps: [
      { type: 'land', planet: 'ysol', item: 'Perles de Thessa', text: 'Récoltez les perles à Thessa (Ysol)', landed: [['echo', 'Les pêcheurs vous tendent le coffre sans un mot. Ils ont tous des bouchons d’oreilles.']] },
      { type: 'kill', n: 4, enemies: ['fighter', 'drone', 'drone', 'fighter'], faction: 'choir', delay: 3, text: 'Dispersez les vaisseaux du Chœur', say: [['choir', 'Reste… reste… il y a de la place parmi nous…'], ['echo', 'Des appareils sans équipage. Ou plutôt : un seul équipage pour tous.']] },
      { type: 'dock', station: 'arche', text: 'Rapportez les perles à l’Arche' }
    ],
    outro: [['yuna', 'Merci. Les enfants dormiront cette nuit.'], ['yuna', 'Seth, à l’Observatoire, veut vous voir. Il dit avoir trouvé une mémoire plus vieille que le Chœur.']] },

  { title: 'La mémoire fongique', giver: 'seth', reward: 15000,
    brief: 'Les champignons de Mycène forment un réseau qui enregistre tout depuis dix mille ans. Prélevez-en un échantillon : il se souvient de la naissance du Chœur.',
    steps: [
      { type: 'land', planet: 'mycene', item: 'Mémoire fongique', text: 'Prélevez la mémoire fongique (Mycène)', landed: [['echo', 'Contact établi. Je vois… des bâtisseurs. Une machine faite pour que personne ne soit jamais seul.']] },
      { type: 'dock', station: 'observatoire', text: 'Portez l’échantillon à l’Observatoire' }
    ],
    outro: [['seth', 'Les bâtisseurs ont relié leurs esprits pour ne plus jamais se quitter. Cela a marché trop bien.'], ['seth', 'Le Chœur ne tue pas. Il accueille. C’est bien pire.'], ['vael', 'Vous fouillez dans mes souvenirs. Venez donc me les demander.']] },

  { title: 'La carcasse de l’Argo', giver: 'yuna', reward: 18000,
    brief: 'Le cœur de navigation de l’Argo connaît la position du Chœur. L’Argo dérive près de la Porte. Personne n’en est revenu. Vous y entrerez à pied.',
    steps: [
      { type: 'core', wreck: 'argo', text: 'Explorez l’Argo à pied et récupérez son cœur', say: [['echo', 'Approchez l’épave, puis choisissez « Explorer ». Lampe et pistolet fournis. Les sentinelles, hélas, aussi.']] },
      { type: 'dock', station: 'arche', text: 'Rapportez le cœur à l’Arche' }
    ],
    outro: [['yuna', 'Les coordonnées sont là. Et… ma grand-mère signe le journal. Elle a coupé les réacteurs pour nous sauver.'], ['halden', 'Ici Halden, depuis ma cellule. Il faut que je vous parle. De Vael.']] },

  { title: 'La main tendue', giver: 'echo', reward: 10000,
    brief: 'Halden demande une audience à l’Observatoire. Il dit connaître Vael, et avoir été son premier disciple.',
    steps: [
      { type: 'dock', station: 'observatoire', text: 'Retrouvez Halden à l’Observatoire' },
      { type: 'decide', flag: 'halden', text: 'Répondez à l’offre de Halden', choice: {
        title: 'HALDEN', color: '#ff3a5e',
        text: '« J’ai réveillé l’Oracle parce que Vael me le demandait, dans mes rêves. Je sais comment elle pense. Ma flotte vous suivra. En échange, vous oubliez mon procès. »',
        options: [
          { id: 'accept', b: 'Accepter son alliance', d: 'Le Consortium combattra à vos côtés. Les Corbeaux ne vous le pardonneront pas de sitôt.', rep: { consortium: 35, pirates: -25 }, say: [['halden', 'Sage décision. Mon meilleur pilote vous rejoindra au moment voulu.'], ['rook', 'Sérieusement ? Lui ? Je te croyais plus maligne que ta sœur.']] },
          { id: 'refuse', b: 'Refuser', d: 'Halden retourne en cellule. Rook et ses Corbeaux prennent sa place dans la bataille.', rep: { pirates: 35, consortium: -20 }, say: [['halden', 'Vous le regretterez au moment où elle chantera votre nom.'], ['rook', 'Ça, c’est la famille. Mes Corbeaux seront là quand ça chauffera.']] }
        ] } }
    ],
    outro: [['seth', 'Il reste une arme à trouver. Sacha sait laquelle.']] },

  { title: 'Le Cratère du Silence', giver: 'sacha', reward: 20000,
    brief: 'Une seule chose fait taire le Chœur : un résonateur des bâtisseurs, enterré dans le Cratère du Silence, sur Scorie. Il est gardé.',
    steps: [
      { type: 'land', planet: 'scorie', item: 'Résonateur', defenders: 6, faction: 'choir', text: 'Nettoyez le cratère et déterrez le résonateur (Scorie)', landed: [['sacha', 'Tu entends ? Rien. Pour la première fois depuis la Porte, rien.'], ['vael', 'C’est le silence que tu veux, Sacha ? Je me souviens du tien, dans le Léviathan.']] }
    ],
    outro: [['sacha', 'Elle fouille dans ma tête. Finissons-en avant qu’elle n’y trouve une porte.']] },

  { title: 'L’Hydre', giver: 'seth', reward: 25000, film: 'hydre',
    brief: 'Le Chœur a envoyé son gardien : une Hydre de chair et de métal, entre nous et lui. Coupez-lui les têtes, puis frappez le cœur.',
    steps: [{ type: 'boss', boss: 'hydre', at: 'hydre', text: 'Abattez l’Hydre', say: [['vael', 'Mon chien de garde. Sois gentil avec lui.']] }],
    outro: [['seth', 'Le passage est ouvert. Le Chœur est au bout, près de l’étoile bleue.'], ['mara', 'Port Ambre est avec vous, tous canaux ouverts. Revenez entiers, c’est un ordre.']] },

  { title: 'Le dernier silence', giver: 'sacha', reward: 60000, film: 'choeur',
    brief: 'Le Chœur. Vael en est la voix. Brisez ses six masques, atteignez le cœur, et le résonateur fera le reste. Ensuite il faudra choisir ce que deviennent toutes ces voix.',
    steps: [
      { type: 'boss', boss: 'choeur', at: 'choeur', text: 'Affrontez le Chœur', say: [['vael', 'Bienvenue. Nous chantons ton nom depuis que tu as touché la Clé.'], ['sacha', 'Ne l’écoute pas. Écoute-moi.']] },
      { type: 'finale', text: 'Décidez du sort des voix' }
    ],
    outro: [] }
);

/* ---------- Nouveaux types d'objectifs ---------- */
TASKS.gate = {
  update(rt) { if (here() === 1) completeTask(rt); },
  marks: () => [{ p: GATES[here()].pos, label: 'La Porte' }]
};
TASKS.core = {
  enter(rt) { if (G.zones['core-' + rt.task.wreck]) completeTask(rt); },
  core(rt, id) { if (id === rt.task.wreck) completeTask(rt); },
  marks: rt => { const w = WRECKS.find(x => x.id === rt.task.wreck); return [{ p: w.pos, label: w.name }]; }
};
TASKS.decide = {
  enter(rt) { rt.shown = false; rt.t = 0; },
  update(rt, dt) {
    if (rt.shown || (rt.t += dt) < 1 || comms.cur) return;
    rt.shown = true;
    const c = rt.task.choice;
    showChoice(pick => {
      G.flags[rt.task.flag] = pick;
      const o = c.options.find(x => x.id === pick);
      for (const [f, v] of Object.entries(o.rep || {})) repAdd(f, v);
      say(o.say || []);
      completeTask(rt);
    }, c);
  }
};
TASKS.finale = {
  enter(rt) { rt.shown = false; rt.t = 0; },
  update(rt, dt) {
    if (rt.shown || (rt.t += dt) < 1.5 || comms.cur) return;
    rt.shown = true;
    const free = !!G.zones['core-cathedrale'];
    showChoice(pick => {
      G.flags.ending2 = pick;
      completeTask(rt);
      playFilm(FILMS.final(pick), () => showEnding('choeur_' + pick));
    }, {
      title: 'LE CHŒUR', color: '#c070ff',
      text: 'Le cœur est à nu. Des millions de voix attendent. Vael aussi. Le résonateur est chargé.',
      options: [
        { id: 'detruire', b: 'Faire taire le Chœur', d: 'Toutes les voix s’éteignent. Plus personne n’y sera jamais prisonnier. Personne n’en reviendra.' },
        { id: 'rejoindre', b: 'Rejoindre le Chœur', d: 'Ne plus jamais être loin de Sacha. Ni de personne.' },
        { id: 'liberer', b: 'Libérer les voix', off: !free, d: free ? 'La mémoire de l’Argo et celle de la Cathédrale permettent de rouvrir chaque porte, une voix à la fois.' : 'Il manque une mémoire : celle de la Cathédrale, une épave au large d’Orphée.' }
      ]
    });
  }
};

hook('always', dt => {                       // une décision peut se prendre sans quitter la station
  if (mode !== 'station' || taskOf('story')?.type !== 'decide') return;
  syncTasks();
  const rt = RT.story;
  if (!rt) return;
  if (!rt.entered) { rt.entered = true; TASKS.decide.enter(rt); }
  TASKS.decide.update(rt, dt);
});

/* ---------- Fins ---------- */
Object.assign(ENDINGS, {
  choeur_detruire: ['LE GRAND SILENCE', 'Le résonateur chante une seule note, et tout se tait. Les masques tombent. Vael murmure « merci », ou peut-être « dommage » : personne ne saura. Sur l’Arche, pour la première fois depuis quatre-vingts ans, des enfants dorment sans filtres.'],
  choeur_rejoindre: ['UNE SEULE VOIX', 'Vous ouvrez votre casque. Il n’y a ni douleur ni peur, seulement des millions de souvenirs qui vous font de la place. Sacha hésite, puis vous suit. La Pie dérive, réacteurs coupés. Parfois, à la radio, un cargo entend deux voix qui se disputent pour savoir qui a rayé la peinture.'],
  choeur_liberer: ['TOUTES LES PORTES', 'Une à une, les voix retrouvent un nom. Des silhouettes s’éveillent dans les épaves, les ruines et les stations de deux systèmes. Vael s’éveille la dernière et demande en quelle année on est. La Porte reste ouverte, et vous avez, pour la première fois, beaucoup trop de passagers.']
});
function epilogue(pick) {
  const lines = [];
  if (pick.startsWith('choeur')) {
    lines.push(G.flags.halden === 'accept' ? 'Halden témoigne à son procès et, contre toute attente, dit la vérité.' : G.flags.halden === 'refuse' ? 'Halden entend encore des voix dans sa cellule. Les Corbeaux, eux, ont désormais une flotte.' : '');
    lines.push(G.flags.ending === 'detruire' ? 'La Clé détruite, rien ne pourra plus jamais réveiller l’Oracle.' : G.flags.ending === 'confier' ? 'Sacha range la Clé dans son blouson. Le bon, celui qu’elle avait volé à Rook.' : '');
    if (G.crew?.length) lines.push(`À bord, ${G.crew.map(id => CREW[id].name).join(', ')} : personne n’a demandé à débarquer.`);
    if (G.base) lines.push('Au Rocher, la lumière est restée allumée.');
  }
  return lines.filter(Boolean).join(' ');
}

/* ---------- Deux nouveaux boss ---------- */
function hydraModel() {
  const h = [], n = [], group = new THREE.Group();
  h.push(paint(loft([{ z: -6.4, w: .2, h: .2, y: 0 }, { z: -4.2, w: 1.3, h: 1.1, y: 0 }, { z: -1.2, w: 2.5, h: 2.1, y: 0 }, { z: 1.6, w: 2.1, h: 1.8, y: 0 }, { z: 2.9, w: 1.2, h: 1.1, y: 0 }]), C.HR));
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, z = -4.4 + i * .26, rad = 1.2 + Math.sin(i / 26 * Math.PI) * 1.1;
    const dir = new V3(Math.cos(a), Math.sin(a), -.5).normalize(), q = new Quat().setFromUnitVectors(UP, dir);
    h.push(paint(new THREE.ConeGeometry(.22, 1.5 + (i % 3) * .5, 5).translate(0, .8, 0).applyQuaternion(q).translate(Math.cos(a) * rad, Math.sin(a) * rad, z), i % 2 ? C.H2 : C.H3));
    if (i % 2) n.push(paint(ball(.13, Math.cos(a + 1) * (rad + .1), Math.sin(a + 1) * (rad + .1), z), i % 4 === 1 ? C.GN : C.MG));
  }
  for (const [r, z, c] of [[2.35, -1.2, C.GN], [2.1, 1.0, C.MG], [1.25, 2.95, C.GN]]) n.push(paint(hoop(r, .07, 0, 0, z, 48), c));
  h.push(paint(hoop(1.55, .3, 0, 0, 3.0, 28), C.H2));
  meshPair(group, h, n, [.02, .22, .12], 1.1, .1, bossNeon);
  const segGeo = paint(new THREE.IcosahedronGeometry(1, 1), C.H2), segMat = hullMaterial([.04, .3, .18], 1, .06);
  const necks = [], turrets = [0, 1, 2, 3, 4].map(() => {
    const g = new THREE.Group(), th = [], tn = [];
    th.push(paint(loft([{ z: -.9, w: .55, h: .5, y: 0 }, { z: 0, w: .95, h: .75, y: .05 }, { z: 1.5, w: .35, h: .28, y: .12 }]), C.HR));
    th.push(paint(plate([[-.7, -.2], [-.18, -1.7], [.18, -1.7], [.7, -.2]], .18, -.55), C.H2));
    for (const s of [-1, 1]) {
      th.push(paint(new THREE.ConeGeometry(.16, 1.3, 5).rotateX(-1.1).translate(s * .55, .75, -.6), C.H1));
      tn.push(paint(ball(.17, s * .48, .28, .75), C.RD), paint(bar([s * .3, -.32, .2], [s * .12, -.28, 1.45], .04), C.GN));
    }
    tn.push(paint(ball(.2, 0, -.14, 1.25), C.GN));
    const mat = meshPair(g, th, tn, [.3, .02, .12], 1, 0, bossNeon);
    group.add(g);
    const segs = Array.from({ length: 7 }, (_, k) => { const m = new THREE.Mesh(segGeo, segMat); m.scale.setScalar(.72 - k * .045); group.add(m); return m; });
    necks.push(segs);
    return { group: g, mat };
  });
  const coreMat = irisMaterial(), core = new THREE.Mesh(new THREE.SphereGeometry(1.35, 36, 24), coreMat);
  core.position.z = 3.2;
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.0, 36, 24), shieldMaterial('#30ffb0'));
  shield.position.z = 3.2;
  group.add(core, shield);
  return { group, core, coreMat, shield, turrets, necks };
}
function choirModel() {
  const group = new THREE.Group(), h = [], n = [];
  h.push(paint(hoop(2.7, .42, 0, 0, -.6, 48), C.H1), paint(hoop(3.4, .14, 0, 0, -1.2, 48), C.H2));
  n.push(paint(hoop(3.05, .06, 0, 0, -.5, 64), C.MG), paint(hoop(2.35, .05, 0, 0, .25, 56), C.CY));
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU, q = new Quat().setFromUnitVectors(UP, new V3(Math.cos(a), Math.sin(a), -.9).normalize());
    h.push(paint(new THREE.ConeGeometry(.2, 3 + (i % 3) * 1.3, 5).translate(0, 4.2, 0).applyQuaternion(q), i % 2 ? C.H2 : C.HR));
    if (i % 3 === 0) n.push(paint(ball(.17, Math.cos(a) * 4.9, Math.sin(a) * 4.9, -4.2), C.GN));
  }
  meshPair(group, h, n, [.18, .02, .3], 1, .08, bossNeon);
  const spins = [];
  for (const [r, count, color, speed] of [[5.2, 40, C.MG, .25], [9.4, 56, C.CY, -.16], [11.4, 72, C.GN, .09]]) {
    const vh = [paint(new THREE.TorusGeometry(r, .07, 5, 96), C.H2)], vn = [];
    for (let i = 0; i < count; i++) { const a = i / count * TAU; vn.push(paint(ball(.07 + (i % 4) * .03, Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 5) * .7, 5, 4), color)); }
    const s = new THREE.Group();
    meshPair(s, vh, vn, [.1, .02, .2], 1, 0, bossNeon);
    group.add(s);
    spins.push({ s, speed });
  }
  const turrets = [0, 1, 2, 3, 4, 5].map(() => {
    const g = new THREE.Group(), th = [], tn = [];
    th.push(paint(new THREE.SphereGeometry(1.25, 20, 16).scale(.85, 1.15, .45), C.H2), paint(new THREE.TorusGeometry(1.2, .14, 6, 24).scale(.85, 1.15, 1), C.HR));
    for (const s of [-1, 1]) {
      th.push(paint(new THREE.SphereGeometry(.26, 10, 8).scale(1.3, .75, .5).translate(s * .4, .36, .5), [.02, .01, .04]));
      tn.push(paint(ball(.09, s * .4, .36, .64), C.CY), paint(bar([s * .12, .62, .54], [s * .7, .72, .45], .045), C.MG));
    }
    th.push(paint(new THREE.SphereGeometry(.3, 12, 10).scale(1, 1.35, .5).translate(0, -.45, .5), [.02, .01, .04]));
    tn.push(paint(new THREE.TorusGeometry(.33, .06, 6, 24).scale(1, 1.35, 1).translate(0, -.45, .66), C.MG));
    const mat = meshPair(g, th, tn, [.25, .03, .4], 1, 0, bossNeon);
    group.add(g);
    return { group: g, mat };
  });
  const coreMat = irisMaterial(), core = new THREE.Mesh(new THREE.SphereGeometry(2.1, 44, 30), coreMat);
  core.position.z = .4;
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.7, 44, 30), shieldMaterial('#a050ff'));
  shield.position.z = .4;
  group.add(core, shield);
  return { group, core, coreMat, shield, turrets, spins };
}
const neckA = new V3(), neckB = new V3();
Object.assign(BOSSES, {
  hydre: { name: 'HYDRE', K: 9, turretHp: 1700, coreHp: 7500, turretR: 1.3, coreR: 1.5, hull: [2.5, 2.2, 4.6], mouth: [0, 0, 4.8], turn: .5, color: 1, coreZ: 3.2,
    model: hydraModel, order: ['fan', 'spiral', 'wall', 'fan', 'beam'], turretRate: 2.6, intro: 'Tranchez les cinq têtes, puis frappez le cœur', exposed: 'Le cœur est à découvert', minions: 'choir',
    layout(m, parts, time) {
      for (const p of parts) if (!p.core) {
        const a = p.i / 5 * TAU + Math.PI / 2 + Math.sin(time * .45 + p.i) * .3, r = 6 + Math.sin(time * 1.3 + p.i * 2) * 1.3;
        p.local.set(Math.cos(a) * r, Math.sin(a) * r * .72, 2.6 + Math.sin(time * 1.7 + p.i) * 1.5);
      }
      parts.forEach((p, i) => {
        if (p.core) return;
        neckA.set(p.local.x * .22, p.local.y * .25, -.5);
        neckB.set(p.local.x * .95, p.local.y * .95, -.6);
        m.necks[i].forEach((seg, k) => {
          const t = (k + 1) / 8, u = 1 - t;
          seg.position.set(0, 0, 0).addScaledVector(neckA, u * u).addScaledVector(neckB, 2 * u * t).addScaledVector(p.local, t * t);
          seg.visible = p.alive;
          seg.rotation.set(k + time, k * 2, 0);
        });
      });
    } },
  choeur: { name: 'LE CHŒUR', K: 11, turretHp: 1800, coreHp: 11000, turretR: 1.45, coreR: 2.1, hull: [3, 3, 1.6], mouth: [0, 0, 2.6], turn: .4, color: 2, coreZ: .4,
    model: choirModel, order: ['spiral', 'wall', 'beam', 'fan', 'spiral', 'beam'], turretRate: 3.4, regrow: true, intro: 'Brisez les six masques', exposed: 'Le cœur du Chœur est à nu', minions: 'choir',
    layout(m, parts, time, rage) {
      for (const p of parts) if (!p.core) { const a = time * (rage ? .42 : .24) + p.i / 6 * TAU; p.local.set(Math.cos(a) * 7.2, Math.sin(a) * 6.4, .8 + Math.sin(time * 2 + p.i) * .5); }
      for (const { s, speed } of m.spins) s.rotation.z = time * speed * (rage ? 2.2 : 1);
      m.core.lookAt(player.pos);
    } }
});

/* ---------- Renforts de la dernière bataille ---------- */
Object.assign(WINGMEN, {
  vesta:   { name: 'Commodore Vesta', ship: 'chimere', paint: 'nuit', hp: 900, dmg: .9, rate: .4, speed: 1.1, color: '#ff6a80', hidden: true, hello: 'Sur ordre du directeur : je vous couvre.' },
  corbeau: { name: 'Corbeau Un', ship: 'faucon', paint: 'corsaire', hp: 700, dmg: .8, rate: .3, speed: 1.35, color: '#ff2fc4', hidden: true, hello: 'Rook paie la tournée si on survit. En formation.' }
});
CHARS.vesta = { name: 'COMMODORE VESTA', color: '#ff6a80', pitch: .9 };
CHARS.corbeau = { name: 'CORBEAU UN', color: '#ff2fc4', pitch: 1.1 };
let lastAlly = null;
storyAllies = () => boss.active && boss.kind === 'choeur' && G.flags.halden ? [G.flags.halden === 'accept' ? 'vesta' : 'corbeau'] : [];
hook('flight', () => {
  const id = storyAllies()[0] || null;
  if (id && id !== lastAlly) say([[id, WINGMEN[id].hello]]);
  lastAlly = id;
});

/* ---------- Cinématiques ---------- */
const film = { on: false, shots: null, i: 0, t: 0, from: 'flight', done: null, chars: 0, home: new V3(), preview: null };
const filmsOn = !location.hash.includes('debug') || location.hash.includes('film');
const filmAt = at => at === 'ship' ? player.pos : at === 'gate' ? GATES[here()].pos : at.startsWith?.('planet:') ? planetById(at.slice(7)).pos : at.startsWith?.('station:') ? stationObj(at.slice(8)).pos : at.startsWith?.('site:') ? SITES[at.slice(5)].pos : at;
const FILMS = {
  intro: () => [
    { at: 'planet:verdance', dist: 3200, h: 700, spin: .05, dur: 6, title: 'NÉON DÉRIVE', text: 'Système Orphée. Six mois que Sacha a disparu.' },
    { at: 'station:port', dist: 260, h: 70, spin: .12, dur: 5, text: 'Elle ne vous a laissé qu’un vieux courrier rafistolé, et des dettes.' },
    { at: 'ship', dist: 13, h: 3, spin: .35, dur: 5, text: 'La Pie. Elle tire un peu à gauche.' }
  ],
  oracle: () => [
    { at: 'site:oracle', dist: 420, h: 80, spin: .12, dur: 5, title: 'L’ORACLE', text: 'La lumière s’éteint. Pour la première fois depuis des millénaires, la machine se tait.' },
    { at: 'ship', dist: 14, h: 4, spin: .3, dur: 5, text: 'Sacha respire fort dans la radio. « On l’a fait. Dis-moi qu’on l’a fait. »' }
  ],
  acte2: () => [
    { at: 'gate', dist: 420, h: 60, spin: .1, dur: 6, title: 'ACTE II · LE CHŒUR', text: 'L’anneau mort s’est rallumé.' },
    { at: 'gate', dist: 250, h: 25, spin: .22, dur: 5, who: 'vael', text: 'Venez. Nous vous avons gardé une place.' },
    { at: 'ship', dist: 13, h: 3, spin: .3, dur: 4.5, who: 'sacha', text: 'Cette fois, on y va à deux.' }
  ],
  hydre: () => [
    { at: 'site:hydre', show: 'hydre', dist: 150, h: 25, spin: .14, dur: 6, title: 'LE GARDIEN', who: 'seth', text: 'Quelque chose bouge entre les débris. Quelque chose avec beaucoup trop de têtes.' }
  ],
  choeur: () => [
    { at: 'site:choeur', show: 'choeur', dist: 420, h: 70, spin: .08, dur: 6, title: 'LE CHŒUR', text: 'Sous l’étoile bleue, des millions de voix retiennent leur souffle.' },
    { at: 'planet:ysol', dist: 2600, h: 500, spin: .05, dur: 5, who: 'yuna', text: 'Toute l’Arche écoute. Ne nous laissez pas chanter.' },
    { at: 'ship', dist: 13, h: 3, spin: .4, dur: 5, who: 'mara', text: 'Revenez entiers. C’est un ordre.' }
  ],
  final: pick => [
    { at: 'site:choeur', dist: 600, h: 90, spin: .16, dur: 6, text: { detruire: 'Une note. Une seule. Puis plus rien.', rejoindre: 'Les voix s’ouvrent comme des bras.', liberer: 'Une à une, les portes s’ouvrent.' }[pick] },
    { at: 'gate', dist: 300, h: 50, spin: .1, dur: 5, text: { detruire: 'La Porte s’éteint derrière vous, puis se rallume : simple passage, désormais.', rejoindre: 'La Porte reste ouverte. Quelqu’un finira bien par venir.', liberer: 'Par la Porte passent des vaisseaux que personne n’avait vus depuis dix mille ans.' }[pick] },
    { at: 'ship', dist: 14, h: 4, spin: .25, dur: 5, text: { detruire: 'Le silence. Puis la voix de Sacha, qui a faim.', rejoindre: 'La Pie dérive. Personne à bord n’est seul.', liberer: 'Il va falloir une plus grande soute.' }[pick] }
  ]
};
function playFilm(shots, done) {
  if (!filmsOn || film.on || env !== 'space' || !shots?.length || mode === 'foot') return done?.();
  Object.assign(film, { on: true, shots, i: 0, t: 0, from: mode, done, chars: 0 });
  film.home.copy(player.pos);
  if (mode === 'station') { const s = stationObj(dockedAt); player.pos.copy(s.dock).addScaledVector(s.out, 90); }   // le vaisseau sort du hangar pour la photo
  mode = 'film';
  input.keys.clear(); input.stick = null; input.fire = input.boost = input.mouseFire = false;
  clearComms(); setAction(null);
  document.body.classList.add('filming');
  $('film').classList.remove('hidden');
  showShot(0);
}
function hidePreview() {
  if (film.preview && !(boss.active && boss.model === film.preview.m)) scene.remove(film.preview.m.group);
  film.preview = null;
}
function showPreview(kind) {                         // le boss tel qu'on le découvre, avant le combat
  const def = BOSSES[kind], m = bossModels[kind] || (bossModels[kind] = def.model());
  const parts = m.turrets.map((turret, i) => ({ i, turret, local: new V3(), alive: true }));
  m.group.scale.setScalar(def.K);
  m.group.position.copy(SITES[kind].pos);
  m.shield.visible = false; m.core.visible = true;
  for (const p of parts) p.turret.group.visible = true;
  scene.add(m.group);
  film.preview = { kind, m, parts, t: 0 };
}
function movePreview(dt) {
  const v = film.preview;
  if (!v) return;
  v.t += dt;
  v.m.group.lookAt(camera.position);
  v.m.group.rotateY(Math.sin(v.t * .4) * .35);
  BOSSES[v.kind].layout(v.m, v.parts, v.t, false);
  for (const p of v.parts) p.turret.group.position.copy(p.local);
  v.m.coreMat.uniforms.uT.value = v.t;
}
function showShot(i) {
  film.i = i; film.t = 0; film.chars = 0;
  const s = film.shots[i];
  s.text = T(s.text);
  hidePreview();
  if (s.show) showPreview(s.show);
  $('filmtitle').innerHTML = s.title ? neonText(s.title, '#ffb23e') : '';
  $('filmwho').textContent = s.who ? CHARS[s.who].name : '';
  $('filmwho').style.color = s.who ? CHARS[s.who].color : '';
  $('filmtext').textContent = '';
  if (s.title) Sound.fx.warp();
  fx.fade = 1;
}
function nextShot() { if (!film.on) return; if (film.i + 1 < film.shots.length) showShot(film.i + 1); else endFilm(); }
function endFilm() {
  if (!film.on) return;
  film.on = false;
  hidePreview();
  mode = film.from;
  player.pos.copy(film.home);
  document.body.classList.remove('filming');
  $('film').classList.add('hidden');
  fx.fade = 0;
  if (mode === 'station') renderStation();
  const done = film.done;
  film.done = null;
  done?.();
}
const filmPos = new V3();
MODES.film = dt => {
  const s = film.shots[film.i], at = filmAt(s.at);
  film.t += dt; worldTime += dt;
  const a = 1.1 + film.i * 2.1 + film.t * s.spin, d = s.dist * (1 - film.t / s.dur * .12) * (innerHeight > innerWidth ? 1.35 : 1);
  camera.position.set(at.x + Math.sin(a) * d, at.y + s.h, at.z + Math.cos(a) * d);
  camera.lookAt(filmPos.copy(at));
  movePreview(dt);
  const fov = innerHeight > innerWidth ? 68 : 50;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (film.chars < s.text.length) { film.chars = Math.min(s.text.length, film.chars + dt * 46); $('filmtext').textContent = s.text.slice(0, Math.floor(film.chars)); }
  drawShip(dt, worldTime);
  updateExplosions(dt); sparks.update(dt); exhaust.update(dt);
  updateWorld(dt, worldTime, camera.position);
  fx.fade = Math.max(0, fx.fade - dt * 1.2);
  updateScreenFx(dt);
  runHooks('always', dt, dt);
  if (film.t >= s.dur) nextShot();
};
$('filmnext').addEventListener('click', e => { Sound.init(); nextShot(); e.currentTarget.blur(); });
$('filmskip').addEventListener('click', e => { Sound.init(); endFilm(); e.currentTarget.blur(); });
addEventListener('keydown', e => {
  if (mode !== 'film' || e.repeat) return;
  if (e.key === 'Escape') endFilm();
  else if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); nextShot(); }
});

/* ---------- Nouvelle partie + ---------- */
const NG_KEEP = ['credits', 'ship', 'owned', 'paint', 'paints', 'weapon', 'weapons', 'level', 'xp', 'points', 'skills', 'inv', 'ach', 'up', 'crew', 'crewOwned', 'base', 'custom', 'wingmen', 'wingOwned', 'stats', 'logs'];
function startNewGamePlus() {
  const old = G;
  show('ending', false);
  startNewGame();
  for (const k of NG_KEEP) if (old[k] !== undefined) G[k] = old[k];
  G.ng = (old.ng || 0) + 1;
  if (G.base) G.base.t = G.stats.time;
  applyShip(); player.hull = ST.hull; restoreShip();
  saveGame();
  banner(`NOUVELLE PARTIE + ${G.ng}`, 'Ennemis plus coriaces, récompenses plus grosses', '#c070ff', 4000);
}
$('endng').addEventListener('click', () => { Sound.fx.ui(); startNewGamePlus(); });
hook('newGame', g => { g.ng = 0; });

/* ---------- Aperçu direct de l'acte II : lien terminant par #acte2, sans toucher à la sauvegarde ---------- */
function startAct2() {
  resetWorld();
  G = newGame();
  Object.assign(G, { story: ACT1, step: 0, active: false, credits: 120000, ship: 'faucon', owned: ['pie', 'faucon'], station: 'port' });
  Object.assign(G.up, { canons: 3, bouclier: 3, coque: 3, moteurs: 3, missiles: 2, drone: 2 });
  Object.assign(G.flags, { practice: true, ending: 'confier' });
  G.level = 8;
  applyShip(); player.hull = ST.hull; restoreShip();
  arrive('port');
}
