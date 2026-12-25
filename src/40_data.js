/* ============================================================ Données : le système Orphée */
const orbit = (r, deg, y = 0) => new V3(Math.cos(deg * Math.PI / 180) * r, y, Math.sin(deg * Math.PI / 180) * r);

const PLANETS = [
  { id: 'cendre', name: 'Cendre', type: 'lava', R: 640, seed: 4.2, atmo: '#ff5418', clouds: 0, pos: orbit(7200, 35, -200), site: 'Fonderie de Kazan', desc: 'Monde de lave. Métaux et fumées.' },
  { id: 'verdance', name: 'Verdance', type: 'terra', R: 1000, seed: 11.7, atmo: '#2aa8ff', clouds: .85, pos: orbit(13500, 150, 150), site: 'Fermes de Lisière', desc: 'La seule planète habitable. Le grenier du système.' },
  { id: 'ossane', name: 'Ossane', type: 'desert', R: 720, seed: 23.1, atmo: '#ff9a4a', clouds: .25, pos: orbit(19000, 252, -300), site: 'Oasis-mine de Tamar', desc: 'Désert, canyons et ruines très anciennes.' },
  { id: 'boree', name: 'Borée', type: 'ice', R: 820, seed: 31.4, atmo: '#8fd8ff', clouds: .45, pos: orbit(31000, 328, 400), site: 'Avant-poste Korda', desc: 'Planète de glace. Quelque chose dort dessous.' },
  { id: 'colosse', name: 'Colosse', type: 'gas', R: 2700, seed: 8.8, atmo: '#c9783a', clouds: 0, ring: true, pos: orbit(40000, 108, -400), site: 'Cité-nuage Zéphyr', desc: 'Géante gazeuse aux anneaux de glace.' }
];
const MOONS = [
  { id: 'lune1', type: 'moon', R: 190, seed: 2.2, atmo: '#000000', parent: 'verdance', off: [-2600, 500, -1700] },
  { id: 'lune2', type: 'moon', R: 330, seed: 6.4, atmo: '#000000', parent: 'colosse', off: [-6800, 900, 2400] },
  { id: 'lune3', type: 'moon', R: 120, seed: 9.9, atmo: '#000000', parent: 'boree', off: [1900, -300, -1500] }
];
const planetById = id => PLANETS.find(p => p.id === id);
const towardSun = (p, dist, side = 0, up = 0) => {
  const d = p.pos.clone().setY(0).normalize().negate(), s = new V3(-d.z, 0, d.x);
  return p.pos.clone().addScaledVector(d, dist).addScaledVector(s, side).add(new V3(0, up, 0));
};
const BELT = { r: 24500, width: 1500, height: 260 };
const STATIONS = [
  { id: 'port', name: 'Port Ambre', faction: 'libre', desc: 'Anneau marchand en orbite de Verdance', model: 'port', pos: towardSun(planetById('verdance'), 1900, 700, 250) },
  { id: 'forge', name: 'Forge Noire', faction: 'libre', desc: 'Raffinerie au-dessus des coulées de Cendre', model: 'forge', pos: towardSun(planetById('cendre'), 1250, -500, 150) },
  { id: 'relais', name: 'Relais Boréal', faction: 'libre', desc: 'Station scientifique en orbite de Borée', model: 'relais', pos: towardSun(planetById('boree'), 1650, 500, 200) },
  { id: 'repaire', name: 'Repaire des Corbeaux', faction: 'pirates', desc: 'Un astéroïde creusé, au cœur de la Ceinture', model: 'repaire', pos: orbit(BELT.r, 205, 40) },
  { id: 'citadelle', name: 'Citadelle Halden', faction: 'consortium', desc: 'Siège du Consortium, au-dessus de Colosse', model: 'citadelle', pos: towardSun(planetById('colosse'), 6200, -2400, 700) }
];
const stationById = id => STATIONS.find(s => s.id === id);
const SITES = {                       // points d'intérêt dans l'espace
  derelict: { name: "L'épave du Nomade", pos: orbit(BELT.r + 250, 281, 90) },
  leviathan: { name: 'Le Léviathan', pos: towardSun(planetById('colosse'), 5200, 3600, 500) },
  oracle: { name: "L'Oracle", pos: orbit(4600, 262, 700) }
};

/* ============================================================ Commerce */
const GOODS = {
  vivres:      { name: 'Vivres', base: 60 },
  glace:       { name: 'Glace', base: 48 },
  metaux:      { name: 'Métaux', base: 95 },
  gaz:         { name: 'Gaz', base: 80 },
  electro:     { name: 'Électronique', base: 170 },
  medic:       { name: 'Médicaments', base: 230 },
  contrebande: { name: 'Contrebande', base: 420 },
  ferrite:     { name: 'Ferrite (minerai)', base: 110, mined: true },
  cristal:     { name: 'Cristal (minerai)', base: 360, mined: true }
};
const MARKET = {
  port:      { vivres: .6, glace: 1.4, metaux: 1.3, gaz: 1.25, electro: 1.05, medic: .8, ferrite: 1.0, cristal: 1.1 },
  forge:     { vivres: 1.5, glace: 1.75, metaux: .55, gaz: 1.1, electro: 1.3, medic: 1.2, ferrite: 1.35, cristal: 1.0 },
  relais:    { vivres: 1.65, glace: .5, metaux: 1.25, gaz: 1.3, electro: .75, medic: 1.35, ferrite: 1.0, cristal: 1.5 },
  repaire:   { vivres: 1.35, glace: 1.1, metaux: 1.15, gaz: .95, electro: 1.3, medic: 1.6, contrebande: .65, ferrite: .9, cristal: 1.2 },
  citadelle: { vivres: 1.4, glace: 1.2, metaux: 1.1, gaz: .55, electro: .62, medic: 1.05, contrebande: 1.55, ferrite: 1.15, cristal: 1.35 }
};
const buyPrice = (station, good) => Math.round(GOODS[good].base * MARKET[station][good] * priceK(station, 1));
const sellPrice = (station, good) => {   // jamais plus que le prix d'achat sur place : sinon l'argent se fabriquerait tout seul
  const p = Math.round(GOODS[good].base * MARKET[station][good] * .9 * priceK(station, -1));
  return GOODS[good].mined ? p : Math.min(p, buyPrice(station, good) - 1);
};

/* ============================================================ Vaisseaux et améliorations */
/* peintures : coque, blindage, accent, néons (RVB HDR) et traînées */
const PAINTS = [
  { id: 'origine', name: 'Livrée de Sacha', price: 0, hull: 0x77849f, armor: 0xbcc7dc, accent: 0x9c3858, neon: [.1, 2.6, 3.2], neon2: [3.2, .15, 2.0] },
  { id: 'nuit', name: 'Nuit noire', price: 2000, hull: 0x1d2230, armor: 0x3b4358, accent: 0x1a1d27, neon: [.1, 2.4, 3.4], neon2: [.6, .5, 3.6] },
  { id: 'corsaire', name: 'Corsaire', price: 3500, hull: 0x32252a, armor: 0x8d2f2a, accent: 0xd1782a, neon: [3.4, 1.1, .1], neon2: [3.2, .2, .15], trail: [1, .35, .05] },
  { id: 'glacier', name: 'Glacier', price: 3500, hull: 0xb9c6d8, armor: 0xf0f4fa, accent: 0x2b6f9e, neon: [.2, 2.2, 3.4], neon2: [.3, 1.2, 3.4], trail: [.3, .8, 1] },
  { id: 'jungle', name: 'Ravitailleur', price: 5000, hull: 0x3c4a3a, armor: 0x7d8a62, accent: 0xc7a640, neon: [1.6, 3.0, .3], neon2: [3.0, 2.0, .1], trail: [.5, 1, .15] },
  { id: 'or', name: 'Or d’Orphée', price: 15000, hull: 0x8a6420, armor: 0xf2c55c, accent: 0x2a2018, neon: [3.2, 2.2, .5], neon2: [3.2, .5, 1.6], trail: [1, .7, .15] },
  { id: 'echo', name: 'Écho', price: -1, hint: 'Retrouvez les 8 journaux de Sacha', hull: 0x2a2150, armor: 0x8f7bd6, accent: 0x32d9b4, neon: [.3, 3.2, 2.2], neon2: [2.4, .4, 3.4], trail: [.2, 1, .7] }
];
const SHIPS = {
  pie:    { name: 'La Pie', price: 0, desc: 'Le vieux courrier de Sacha. Polyvalent et attachant.', hull: 100, shield: 80, speed: 115, agility: 1.0, cargo: 12, dmg: 1.0 },
  faucon: { name: 'Faucon', price: 24000, desc: 'Intercepteur : rapide, agile, frappe fort, petite soute.', hull: 130, shield: 130, speed: 150, agility: 1.35, cargo: 8, dmg: 1.35 },
  atlas:  { name: 'Atlas', price: 36000, desc: 'Cargo blindé : soute immense, très résistant, plus lent.', hull: 280, shield: 180, speed: 100, agility: .78, cargo: 44, dmg: 1.15 }
};
const UPGRADES = {
  canons:   { name: 'Canons', desc: 'Dégâts et cadence. Niveau 4 : deux canons de plus.', costs: [1200, 2800, 6000, 11000] },
  bouclier: { name: 'Bouclier', desc: 'Plus de capacité et recharge plus rapide.', costs: [1000, 2400, 5200, 9500] },
  coque:    { name: 'Blindage', desc: 'Coque renforcée.', costs: [900, 2200, 4800, 9000] },
  moteurs:  { name: 'Moteurs', desc: 'Vitesse, maniabilité, postcombustion, croisière.', costs: [900, 2200, 4800, 9000] },
  soute:    { name: 'Soute', desc: 'Plus de marchandises par voyage.', costs: [800, 1900, 4200, 8000] },
  missiles: { name: 'Missiles', desc: 'Lance-missiles à tête chercheuse.', costs: [2200, 4500, 8500] },
  tracteur: { name: 'Rayon tracteur', desc: 'Attrape le minerai de plus loin et plus vite.', costs: [800, 1900, 4000] },
  drone:    { name: "Drone d'escorte", desc: 'Un allié qui tire sur vos ennemis.', costs: [3500, 7000, 12000] }
};
function shipStats(id, up) {
  const s = SHIPS[id];
  return {
    hull: Math.round(s.hull * (1 + .28 * up.coque)),
    shield: Math.round(s.shield * (1 + .3 * up.bouclier)),
    regen: 9 + 4 * up.bouclier,
    speed: s.speed * (1 + .09 * up.moteurs),
    agility: s.agility * (1 + .07 * up.moteurs),
    boost: 100 + 30 * up.moteurs,
    cruise: 4200 + 900 * up.moteurs,
    cargo: s.cargo + (id === 'atlas' ? 12 : 5) * up.soute,
    dmg: 10 * s.dmg * (1 + .25 * up.canons),
    fireInterval: .15 - .012 * up.canons,
    fourGuns: up.canons >= 4,
    missiles: up.missiles * 3,
    missileDmg: 60 + 40 * up.missiles,
    tractor: 55 + 40 * up.tracteur,
    tractorCount: 1 + up.tracteur
  };
}

/* ============================================================ Personnages */
/* ============================================================ Armes, compétences, modules, trophées, journaux */
const WEAPONS = [
  { id: 'laser', name: 'Lasers jumelés', price: 0, rate: 1, dmg: 1, speed: 560, desc: 'Précis et rapides. Bons partout.' },
  { id: 'eclateur', name: 'Éclateur', price: 7000, rate: 2.7, dmg: .6, speed: 500, life: .42, cone: .06, desc: 'Gerbe de plombs à courte portée. Ravage les essaims de drones.' },
  { id: 'ions', name: 'Canon à ions', price: 16000, rate: 3.6, dmg: 3.6, speed: 430, desc: 'Salves lourdes qui traversent les cibles. Fait fondre les canonnières.' },
  { id: 'mines', name: 'Mines dérivantes', short: 'MINES', price: 9000, rate: 5.2, dmg: 9, speed: 560, desc: 'Larguées derrière vous, elles cueillent les poursuivants.' },
  { id: 'rayon', name: 'Rayon continu', short: 'RAYON', price: 26000, rate: .55, dmg: 1.05, speed: 6000, desc: 'Un faisceau qui ne lâche pas sa cible. Touche à coup sûr, à moyenne portée.' },
  { id: 'essaim', name: 'Essaim de missiles', short: 'ESSAIM', price: 30000, rate: 7.2, dmg: 2.3, speed: 420, desc: 'Une volée de micro-missiles qui trouvent seuls leur cible.' }
];
const SKILL_MAX = 5;
const SKILLS = [
  { id: 'armes', name: 'Artillerie', desc: '+6 % de dégâts par rang' },
  { id: 'defense', name: 'Blindage', desc: '+8 % de bouclier et de coque par rang' },
  { id: 'pilotage', name: 'Pilotage', desc: '+3 % de vitesse et esquive rechargée 9 % plus vite par rang' },
  { id: 'butin', name: 'Fortune', desc: '+12 % de chances de butin et de meilleure qualité par rang' },
  { id: 'commerce', name: 'Négoce', desc: '+5 % sur les primes et récompenses par rang' }
];
const RARITIES = [
  { name: 'Commun', color: '#9fe0ff', k: 1, sell: 150 },
  { name: 'Rare', color: '#5a8cff', k: 1.7, sell: 500 },
  { name: 'Épique', color: '#ff3fd0', k: 2.6, sell: 1400 },
  { name: 'Légendaire', color: '#ffa22e', k: 4, sell: 4000 }
];
const MODULES = {
  focale:    { name: 'Focaliseur', stat: 'dmg', base: .07, text: v => `+${pct(v)} de dégâts` },
  condens:   { name: 'Condensateur', stat: 'rate', base: .06, text: v => `+${pct(v)} de cadence` },
  bobine:    { name: 'Bobine de flux', stat: 'shield', base: .09, text: v => `+${pct(v)} de bouclier` },
  plaque:    { name: 'Plaque composite', stat: 'hull', base: .09, text: v => `+${pct(v)} de coque` },
  injecteur: { name: 'Injecteur', stat: 'speed', base: .05, text: v => `+${pct(v)} de vitesse` },
  gyro:      { name: 'Gyroscope', stat: 'dodge', base: .08, text: v => `esquive −${pct(v)} de recharge` },
  nano:      { name: 'Nanorobots', stat: 'repair', base: .45, text: v => `répare ${v.toFixed(1).replace('.', ',')} point de coque par seconde` },
  aimant:    { name: 'Récupérateur', stat: 'loot', base: .1, text: v => `+${pct(v)} de chances de butin` }
};
const pct = v => Math.round(v * 100) + ' %';
const MODULE_SLOTS = 3, MODULE_MAX = 24;
const ACHIEVEMENTS = [
  { id: 'first', name: 'Baptême du feu', desc: 'Détruire un premier ennemi', reward: 200, test: g => g.stats.kills >= 1 },
  { id: 'hunter', name: 'Chasse ouverte', desc: '50 ennemis détruits', reward: 1000, test: g => g.stats.kills >= 50 },
  { id: 'ace', name: 'Terreur d’Orphée', desc: '200 ennemis détruits', reward: 4000, test: g => g.stats.kills >= 200 },
  { id: 'perfect', name: 'Insaisissable', desc: '10 esquives parfaites', reward: 800, test: g => g.stats.perfect >= 10 },
  { id: 'miner', name: 'Prospection', desc: '15 astéroïdes pulvérisés', reward: 600, test: g => g.stats.rocks >= 15 },
  { id: 'explorer', name: 'Cartographie', desc: 'Se poser sur les 5 planètes', reward: 2000, test: g => Object.keys(g.stats.landed).length >= 5 },
  { id: 'contracts', name: 'À son compte', desc: '10 contrats honorés', reward: 2500, test: g => g.stats.contracts >= 10 },
  { id: 'rich', name: 'Pactole', desc: 'Détenir 20 000 crédits', reward: 1000, test: g => g.credits >= 20000 },
  { id: 'named', name: 'Tête mise à prix', desc: 'Abattre un as pirate', reward: 1500, test: g => g.stats.aces >= 1 },
  { id: 'legend', name: 'Chasse au trésor', desc: 'Trouver un module légendaire', reward: 1000, test: g => g.stats.legend >= 1 },
  { id: 'boss', name: 'Géant abattu', desc: 'Détruire le Léviathan ou l’Oracle', reward: 2000, test: g => g.stats.bosses >= 1 },
  { id: 'logs', name: 'La voix de Sacha', desc: 'Retrouver les 8 journaux', reward: 3000, test: g => g.logs.length >= 8 },
  { id: 'arena', name: 'Dans l’arène', desc: 'Atteindre la vague 10 de l’arène', reward: 2000, test: () => arenaBest().wave >= 10 },
  { id: 'story', name: 'L’héritage', desc: 'Terminer l’histoire', reward: 5000, test: g => !!g.flags.done }
];
/* journaux de Sacha : position calculée par rapport à un lieu connu */
const LOGS = [
  { id: 'l1', where: 'Près de Port Ambre', at: ['station', 'port', -650, 260, 520], text: 'Jour 1. J’ai racheté La Pie pour trois fois rien. Elle tire à gauche et elle sent le café brûlé. Je l’adore.' },
  { id: 'l2', where: 'Autour de la Forge Noire', at: ['station', 'forge', 520, 380, -450], text: 'La Forge paie mal mais paie toujours. Si tu lis ça un jour : garde de quoi réparer avant de rêver à un nouveau vaisseau.' },
  { id: 'l3', where: 'Sous le Repaire des Corbeaux', at: ['station', 'repaire', 420, -330, 380], text: 'Rook joue les brutes. Il a pleuré quand je l’ai tiré de son épave. Ne lui répète jamais que je l’ai noté.' },
  { id: 'l4', where: 'En orbite de Cendre', at: ['planet', 'cendre', 900, 420, 640], text: 'Une chanson me trotte dans la tête depuis Ossane. Ce n’est pas moi qui l’ai inventée. Elle vient de la Clé.' },
  { id: 'l5', where: 'Au large du Relais Boréal', at: ['station', 'relais', -700, 320, -520], text: 'Korda dit que ce qui dort sous la glace est plus vieux que le soleil. Il exagère. J’espère qu’il exagère.' },
  { id: 'l6', where: 'Au-dessus d’Ossane', at: ['planet', 'ossane', -880, 520, 560], text: 'Les ruines de Tamar ne sont pas un tombeau. C’est un interrupteur. Quelqu’un a voulu éteindre quelque chose.' },
  { id: 'l7', where: 'Près des anneaux de Colosse', at: ['station', 'citadelle', -900, 520, 760], text: 'Halden m’a proposé une fortune. J’ai dit non, puis j’ai couru. Si je disparais, tu sauras pourquoi.' },
  { id: 'l8', where: 'Face au soleil, près de l’Oracle', at: ['site', 'oracle', 640, 300, 520], text: 'La Pie te reviendra. Tu vas râler, puis tu vas partir avec. C’est de famille. Prends soin de toi.' }
];

const CHARS = {
  echo:   { name: 'ÉCHO — IA de bord', color: '#27f3ff', pitch: 1.5 },
  mara:   { name: 'MARA VOSS — Port Ambre', color: '#ff9a2e', pitch: 1.05 },
  korda:  { name: 'Dr ILAN KORDA', color: '#9fd8ff', pitch: .85 },
  rook:   { name: 'ROOK — les Corbeaux', color: '#ff2fc4', pitch: .75 },
  halden: { name: 'DIRECTEUR HALDEN', color: '#ff3a5e', pitch: .6 },
  sacha:  { name: 'SACHA', color: '#b88cff', pitch: 1.2 }
};

/* ============================================================ L'histoire : douze chapitres */
const STORY = [
  { title: 'Réveil', giver: 'echo', reward: 800,
    steps: [
      { type: 'beacons', text: 'Traversez les 3 balises de navigation', n: 3, say: [
        ['echo', 'Réacteur en ligne. Capteurs en ligne. Bonjour… Vous n’êtes pas Sacha.'],
        ['echo', 'Même nom de famille. Votre sœur vous a donc légué La Pie. Elle a disparu il y a six mois.'],
        ['echo', 'Commençons par vérifier que vous savez voler. Trois balises, droit devant.']] },
      { type: 'drones', text: "Détruisez les drones d'entraînement", n: 4, say: [['echo', 'Pas mal. Maintenant les canons. Gardez la cible dans le viseur, elle ne mordra pas. Presque pas.']] },
      { type: 'dock', station: 'port', text: 'Amarrez-vous à Port Ambre', say: [['echo', 'Port Ambre vous autorise à accoster. Approchez, puis amarrez.']] }
    ],
    outro: [['mara', 'Alors c’est vous. Vous avez les yeux de Sacha… et son pilotage approximatif.'], ['mara', 'La Pie est à vous. Le travail, c’est moi qui le donne. Passez quand vous voudrez gagner des crédits.']] },

  { title: 'Premier contrat', giver: 'mara', reward: 1600,
    brief: 'Les fermes de Verdance ont six caisses de vivres pour moi. Allez les chercher sur place. Payé à la livraison.',
    steps: [
      { type: 'land', planet: 'verdance', load: ['vivres', 6], text: 'Atterrissez aux Fermes de Lisière (Verdance)', say: [['echo', 'Verdance est juste à côté. Approchez la planète pour entrer dans l’atmosphère. La carte sait aussi vous y conduire.']] },
      { type: 'dock', station: 'port', text: 'Livrez les vivres à Port Ambre' }
    ],
    outro: [['mara', 'Pile à l’heure. Sacha n’était jamais à l’heure. Tenez, vos crédits.'], ['mara', 'Conseil d’amie : passez à l’atelier. Ici, un bon blindage vaut mieux qu’un bon mensonge.']] },

  { title: 'La glace de Borée', giver: 'mara', reward: 2800,
    brief: 'La Forge Noire surchauffe et réclame de la glace. Le Dr Korda en extrait sur Borée, à l’autre bout du système.',
    steps: [
      { type: 'land', planet: 'boree', load: ['glace', 8], text: 'Chargez la glace à l’avant-poste Korda (Borée)', say: [['echo', 'Borée est loin. Ouvrez la carte, choisissez la planète : le pilote automatique passera en croisière.']],
        landed: [['korda', 'Ainsi la petite famille de Sacha livre encore. Votre sœur est passée ici. Elle posait des questions sur ce qui dort sous la glace.'], ['korda', 'En repartant, ouvrez l’œil. Les Corbeaux aiment les soutes pleines.']] },
      { type: 'kill', n: 3, enemies: ['fighter', 'drone', 'drone'], faction: 'pirates', text: 'Repoussez les pirates Corbeaux', delay: 3, say: [['rook', 'Jolie cargaison. Dommage pour vous… Attendez. Cette coque. C’est La Pie !'], ['rook', 'Abattez-moi quand même ce pilote. On verra ce qu’il y a dans la soute.']] },
      { type: 'dock', station: 'forge', text: 'Livrez la glace à la Forge Noire (Cendre)' }
    ],
    outro: [['echo', 'Livraison acceptée. Note : le chef des Corbeaux a reconnu ce vaisseau. Sacha le connaissait.']] },

  { title: 'Le métal de la Ceinture', giver: 'mara', reward: 2800,
    brief: 'La Forge paie bien la ferrite. Allez dans la Ceinture, tirez sur les rochers veinés d’orange et ramassez le minerai.',
    steps: [
      { type: 'mine', good: 'ferrite', n: 8, text: 'Minez de la ferrite dans la Ceinture', say: [['echo', 'Les roches veinées d’orange contiennent du minerai. Le rayon tracteur l’aspire tout seul quand vous passez près.']] },
      { type: 'dock', station: 'forge', text: 'Rapportez la ferrite à la Forge Noire' }
    ],
    outro: [['mara', 'Vous savez miner, maintenant. Gardez vos crédits : la suite va être moins tranquille.']] },

  { title: 'Le convoi Bellérophon', giver: 'mara', reward: 4500,
    brief: 'Un convoi de médicaments quitte Port Ambre. Les Corbeaux vont tenter quelque chose. Escortez-le.',
    steps: [
      { type: 'escort', station: 'port', text: 'Escortez le Bellérophon', say: [['mara', 'Le Bellérophon largue les amarres. Restez près de lui. S’il tombe, trois cents personnes manqueront de médicaments.']] }
    ],
    outro: [['mara', 'Trois cents personnes vous doivent la vie. Voilà une prime à la hauteur.']] },

  { title: 'Marchandise discrète', giver: 'rook', reward: 5500,
    brief: 'Vous m’avez abattu des pilotes. J’aime les gens compétents. J’ai un colis à la fonderie de Cendre : apportez-le-moi, et nous parlerons de Sacha.',
    steps: [
      { type: 'land', planet: 'cendre', item: 'Caisse scellée', text: 'Récupérez la caisse à la fonderie de Kazan (Cendre)' },
      { type: 'kill', n: 4, enemies: ['fighter', 'fighter', 'drone', 'drone'], faction: 'consortium', delay: 3, text: 'Échappez à la patrouille du Consortium', say: [['halden', 'Ici le directeur Halden. La caisse dans votre soute appartient au Consortium. Coupez vos moteurs.'], ['echo', 'Je déconseille d’obéir.']] },
      { type: 'dock', station: 'repaire', text: 'Livrez la caisse au Repaire des Corbeaux' }
    ],
    outro: [['rook', 'Sacha m’a sauvé la vie, une fois. Elle m’a aussi volé mon meilleur blouson.'], ['rook', 'Dans cette caisse : un éclat d’une chose très ancienne. Elle l’appelait la Clé. Halden la veut plus que tout.']] },

  { title: 'Le signal fantôme', giver: 'echo', reward: 4500,
    brief: 'Je capte une balise sur la fréquence de Sacha, près de Colosse. Il faut trois relevés pour la trianguler.',
    steps: [
      { type: 'scan', n: 3, around: 'colosse', text: 'Scannez les 3 relevés autour de Colosse', say: [['echo', 'Restez près de chaque point le temps du relevé. Le Consortium surveille le secteur.']] }
    ],
    outro: [['sacha', '« Si tu entends ça… Halden veut réveiller l’Oracle. Il lui faut la Clé. »'], ['sacha', '« J’ai caché la vérité dans la boîte noire du Nomade. Ne fais confiance à personne du Consortium. »']] },

  { title: "L'épave du Nomade", giver: 'echo', reward: 5500,
    brief: 'Le Nomade a sombré dans la Ceinture. Sa boîte noire nous dira où est Sacha. L’épave est entourée de mines.',
    steps: [
      { type: 'derelict', text: "Récupérez la boîte noire de l'épave du Nomade", say: [['echo', 'Champ de mines autour de l’épave. Tirez dessus de loin, puis approchez la boîte noire.']] }
    ],
    outro: [['echo', 'Décryptage… Sacha est prisonnière à bord du Léviathan, le cuirassé de Halden.'], ['echo', 'Et la Clé est enterrée sur Ossane. Elle ne devait pas tomber entre ses mains.']] },

  { title: 'La Clé', giver: 'rook', reward: 6500,
    brief: 'Il nous faut la Clé avant Halden. Elle est sous les ruines de Tamar, sur Ossane. Attendez-vous à de la compagnie au sol.',
    steps: [
      { type: 'land', planet: 'ossane', item: 'La Clé', defenders: 5, text: 'Nettoyez le site de Tamar et déterrez la Clé (Ossane)',
        landed: [['echo', 'La Clé. Elle… me parle. C’est désagréable.'], ['halden', 'Merci de l’avoir déterrée pour moi.']] }
    ],
    outro: [['mara', 'Revenez à Port Ambre. Le Consortium rassemble une flotte et je n’aime pas sa direction.']] },

  { title: 'Le siège de Port Ambre', giver: 'mara', reward: 8000,
    brief: 'Le Consortium arrive pour la Clé. Défendez le port. C’est chez vous, maintenant.',
    steps: [
      { type: 'defend', station: 'port', waves: 3, text: 'Défendez Port Ambre', say: [['mara', 'Alerte générale ! Chasseurs et canonnières du Consortium en approche. Tenez la ligne !']] }
    ],
    outro: [['mara', 'Le port tient… mais un commando a profité du chaos. Ils ont pris la Clé.'], ['rook', 'Alors on va la chercher. Et votre sœur avec. Le Léviathan est près de Colosse. Équipez-vous d’abord.']] },

  { title: 'Le Léviathan', giver: 'rook', reward: 14000,
    brief: 'Détruisez les deux tourelles du cuirassé, puis son réacteur. Améliorez canons et bouclier avant d’y aller : il mord.',
    steps: [
      { type: 'boss', boss: 'leviathan', at: 'leviathan', text: 'Abattez le Léviathan', say: [['halden', 'Vous ? Avec ce courrier rafistolé ? Venez donc.']] },
      { type: 'pod', text: 'Récupérez la capsule de Sacha', say: [['echo', 'Une capsule de survie ! Signature vitale confirmée. Attrapez-la.']] }
    ],
    outro: [['sacha', 'Tu en as mis, du temps.'], ['sacha', 'Halden a fui avec la Clé. Il l’active près du soleil. S’il réussit, l’Oracle prendra le contrôle de chaque vaisseau du système. Vas-y. Maintenant.']] },

  { title: "L'Oracle", giver: 'sacha', reward: 30000,
    brief: 'L’Oracle s’éveille près du soleil. Quatre nœuds alimentent son bouclier. Il n’y aura pas de seconde chance — enfin, si : la station vous attendra.',
    steps: [
      { type: 'boss', boss: 'oracle', at: 'oracle', text: "Détruisez les nœuds, puis l'Oracle", say: [['halden', 'Trop tard. Il est réveillé. Il ne m’obéit même pas, à moi…'], ['sacha', 'Je suis avec toi sur la radio. Vise les nœuds !']] },
      { type: 'choice', text: 'Décidez du sort de la Clé' }
    ],
    outro: [] }
];
