/* ============================================================ Langues : le jeu est écrit en français, traduit à l'affichage */
const LANG = store.get('nd6.lang') === 'en' ? 'en' : 'fr';
const LOCALE = LANG === 'en' ? 'en-US' : 'fr-FR';
const dec = (n, d) => n.toFixed(d).replace('.', LANG === 'en' ? '.' : ',');     // « 1,5 » en français, « 1.5 » en anglais
/* petits mots composés à la volée, absents des textes relevés dans le code */
const EN_EXTRA = [["Vitesse", "Speed"], ["Histoire en cours", "Story in progress"], ["Contrat en cours", "Contract in progress"], ["Contrats disponibles", "Available contracts"], ["Marchandise", "Goods"], ["Bosco — contremaître", "Bosco — foreman"], ["Yuna — l’Arche", "Yuna — the Ark"], ["Rook — les Corbeaux", "Rook — the Crows"], ["Oren — mécanicien", "Oren — mechanic"], ["Mira — négociante", "Mira — trader"], ["Vael — la voix", "Vael — the voice"], ["{a} places en soute", "{a} hold slots"], ["Pour quitter la planète : Regagner l’espace", "To leave the planet: Return to space"], ["Système Orphée", "Orpheus System"], ["Système Nadir", "Nadir System"], ["SYSTÈME NADIR", "NADIR SYSTEM"], ["Génération du système Orphée…", "Generating the Orpheus system…"], ["L’héritage de Sacha", "Sacha’s legacy"], ["Suivant", "Next"], ["Croisière", "Cruise"], ["Éclateur", "Scatter"], ["Écho — IA de bord", "Echo — ship’s AI"], ["Écho", "Echo"], ["Le Chœur", "The Choir"], ["La Ceinture", "The Belt"], ["Espace profond", "Deep space"], ["Espace profond · Nadir", "Deep space · Nadir"], ["Regagner l’espace", "Return to space"], ["Traverser la Porte", "Go through the Gate"], ["Scan du Consortium · Contrebande à bord", "Consortium scan · Contraband aboard"], ["Contrôle du Consortium", "Consortium inspection"], ["Commodore Vesta", "Commodore Vesta"], ["Directeur Halden", "Director Halden"], ["Officier Drake", "Officer Drake"], ["Remonter à bord", "Back aboard"], ["Bouton Vue : cockpit · bouton Pilote : compétences, butin et trophées", "View button: cockpit · Pilot button: skills, loot and trophies"], ["Esquive : bouton Esquive, juste avant que les tirs arrivent", "Dodge: Dodge button, just before the shots land"], ["Mara Voss — Port Ambre", "Mara Voss — Port Ambre"], ["Cendre", "Cinder"], ["Colosse", "Colossus"], ["Vivres", "Food"], ["Glace", "Ice"], ["Gaz", "Gas"], ["GAZ", "THRUST"], ["Contrebande", "Contraband"], ["Corsaire", "Corsair"], ["Ravitailleur", "Supply ship"], ["Faucon", "Falcon"], ["Canons", "Guns"], ["Bouclier", "Shield"], ["Blindage", "Armour"], ["Moteurs", "Engines"], ["Soute", "Hold"], ["RAYON", "BEAM"], ["ESSAIM", "SWARM"], ["Essaim", "Swarm"], ["Artillerie", "Gunnery"], ["Pilotage", "Piloting"], ["Commun", "Common"], ["Focaliseur", "Focuser"], ["Condensateur", "Capacitor"], ["Condensateurs", "Capacitors"], ["Injecteur", "Injector"], ["Nanorobots", "Nanobots"], ["Insaisissable", "Elusive"], ["Prospection", "Prospecting"], ["Cartographie", "Cartography"], ["Pactole", "Jackpot"], ["Chasseur", "Fighter"], ["SURCHARGE", "OVERLOAD"], ["Surcharge", "Overcharge"], ["BOUCL.", "SHIELD"], ["COQUE", "HULL"], ["Minerai", "Ore"], ["PLATEFORME", "PLATFORM"], ["CIBLE", "TARGET"], ["Balise", "Beacon"], ["Ceinture", "Belt"], ["Anneau", "Ring"], ["Départ", "Start"], ["Cadence", "Fire rate"], ["Postcombustion", "Afterburner"], ["BOUCLIER", "SHIELD"], ["Fureur", "Fury"], ["Nouveau", "New"], ["VICTOIRE", "VICTORY"], ["EMBUSCADE", "AMBUSH"], ["IEM", "EMP"], ["RALENTI", "SLOW"], ["Ralenti", "Slow motion"], ["MIROIR", "MIRROR"], ["ATTAQUE", "ATTACK"], ["Recruter", "Recruit"], ["Appeler", "Call"], ["Corbeaux", "Crows"], ["Ennemi", "Hostile"], ["Neutre", "Neutral"], ["COLON", "COLONIST"], ["MARCHAND", "MERCHANT"], ["ATELIER", "WORKSHOP"], ["Voyageur", "Traveller"], ["Marchand", "Merchant"], ["Colon", "Colonist"], ["Habitant", "Local"], ["Gisement", "Deposit"], ["Ruines", "Ruins"], ["Sas", "Airlock"], ["Caisse", "Crate"], ["Coque", "Hull"], ["Embarquer", "Board"], ["Foreuses", "Drills"], ["Serre", "Greenhouse"], ["Raffinerie", "Refinery"], ["Quartiers", "Quarters"], ["Reprendre", "Resume"], ["CONSTRUIT", "BUILT"], ["Construire", "Build"], ["JOURNAL", "LOG"], ["Suivre", "Track"], ["Abandonner", "Abandon"], ["Accepter", "Accept"], ["Installer", "Install"], ["Tout", "All"], ["Acheter", "Buy"], ["Appliquer", "Apply"], ["COMMANDES", "CONTROLS"], ["Bas", "Low"], ["Moyen", "Medium"], ["Facile", "Easy"], ["Difficile", "Hard"], ["GARDIENNE", "GUARDIAN"], ["Refuser", "Refuse"], ["HYDRE", "HYDRA"], ["Retirer", "Remove"], ["Naturel", "Natural"], ["Chaud", "Warm"], ["Froid", "Cool"], ["Argentique", "Film grain"], ["Tirer", "Fire"], ["Ralentir", "Slow down"], ["Esquive", "Dodge"], ["Carte", "Map"], ["Impulsion", "Pulse"], ["Miroir", "Mirror"], ["Son", "Sound"], ["Espace", "Space"], ["Maj", "Shift"], ["Appuyez…", "Press…"], ["TOUCHES", "KEYS"], ["SAUVEGARDE", "SAVE"], ["Histoire", "Story"], ["Connexion…", "Connecting…"], ["Pilote", "Pilot"], ["VUE", "VIEW"], ["PILOTE", "PILOT"], ["CARTE", "MAP"], ["COMBINAISON", "SUIT"], ["TIR", "FIRE"], ["SAUT", "JUMP"], ["ARME", "WEAPON"], ["ESQUIVE", "DODGE"], ["CROIS.", "CRUISE"], ["AILIERS", "WINGMEN"], ["Continuer", "Continue"], ["Commandes", "Controls"], ["Touches", "Keys"], ["Sauvegarde", "Save"], ["Tutoriel", "Tutorial"], ["Copier", "Copy"], ["Fichier", "File"], ["Fermer", "Close"], ["Classement", "Leaderboard"], ["Enregistrer", "Save"], ["Compris", "Got it"], ["Atelier", "Workshop"], ["Journaux", "Logs"], ["Rejouer", "Play again"], ["Suivant", "Next"], ["Passer", "Skip"], ["balise", "beacon"], ["minerai", "ore"], ["vivres", "food"], ["glace", "ice"], ["Caisses", "Crates"], ["caisses", "crates"], ["POUV.", "POWER"], ["POUV. ⟳", "POWER ⟳"], ["oui", "yes"], ["non", "no"], ["aucun", "none"], ["PASSER", "SKIP"], ["Cinéma", "Cinema"], ["Sépia", "Sepia"], ["Rêve", "Dream"], ["ACHAT", "BUY"], ["VENTE", "SELL"], ["Vendre", "Sell"], ["Vous", "You"], ["vous", "you"], ["Vitesse", "Speed"], ["Contrats", "Contracts"], ["Commerce", "Trade"], ["Ailiers", "Wingmen"], ["Cristal", "Crystal"], ["normale", "normal"], ["douce", "soft"], ["vive", "sharp"], ["livraison", "delivery"], ["1 ennemi restant", "1 enemy left"], ["TUTORIEL {0} / {1}", "TUTORIAL {0} / {1}"], ["CIBLE : {0}", "TARGET: {0}"], ["niv. {0}", "lv. {0}"], ["soute {0}", "hold {0}"], ["SOUTE {0}", "HOLD {0}"], ["NOUVEAU · touche {0}", "NEW · key {0}"], ["touche {0}", "key {0}"], ["Approvisionnement", "Supply run"], ["Livraison", "Delivery"], ["Extraction", "Mining"], ["Perles", "Pearls"], ["Métaux", "Metals"], ["cristal", "crystal"], ["ferrite", "ferrite"], ["métaux", "metals"], ["électronique", "electronics"], ["médicaments", "medicine"], ["perles", "pearls"], ["contrebande", "contraband"], ["gaz", "gas"], ["Électronique", "Electronics"], ["Médicaments", "Medicine"], ["COQUE {0}", "HULL {0}"], ["Balise {0}", "Beacon {0}"], ["SACHA :", "SACHA:"], ["L'Oracle", "The Oracle"]];
const i18nExact = new Map(), i18nUpper = new Map(), i18nTemplates = [], i18nMemo = new Map();
if (LANG === 'en') {
  const box = document.createElement('textarea');
  const decode = s => s.includes('&') ? (box.innerHTML = s, box.value) : s;
  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const add = (fr, en) => {
    fr = decode(fr); en = decode(en);
    const open = /\s$/.test(fr), close = /^(\s|\. | · )/.test(fr);       // morceaux accolés à une valeur dans le code
    fr = fr.trim(); en = en.trim();
    if (!fr || !/[A-Za-zÀ-ÿ]/.test(fr.replace(/\{\w+\}/g, ''))) return;
    if (open && !fr.includes('{')) i18nTemplates.push({ fr: fr + ' {z}', en: en + ' {z}' });
    if (close && !fr.includes('{')) { const sp = /^[.·:,]/.test(fr) ? '' : ' '; i18nTemplates.push({ fr: '{z}' + sp + fr, en: '{z}' + sp + en }); }
    if (/\{\w+\}/.test(fr)) i18nTemplates.push({ fr, en });
    else if (!i18nExact.has(fr)) { i18nExact.set(fr, en); if (!i18nUpper.has(fr.toUpperCase())) i18nUpper.set(fr.toUpperCase(), en); }
  };
  const calm = t => t.replace(/\{\w+\}|[^{]+/g, p => p[0] === '{' ? p : p.toLowerCase()).replace(/^([^a-zà-ÿ{]*)([a-zà-ÿœ])/, (_, a, b) => a + b.toUpperCase());
  const loud = t => { const c = t.replace(/\{\w+\}/g, ''); return /[A-ZÀ-Þ]{3}/.test(c) && c === c.toUpperCase(); };
  const pairs = [...EN_EXTRA, ...EN_PAIRS];
  for (const [fr, en] of [...pairs, ...pairs.filter(p => !p[0].includes('<') && loud(p[0])).map(p => [calm(p[0]), calm(p[1])])]) {   // les retouches passent avant le relevé ; les capitales valent aussi en minuscules
    if (!fr.includes('<')) { add(fr, en); continue; }
    const a = fr.split(/<[^>]*>/), b = en.split(/<[^>]*>/);               // l'écran voit les morceaux entre les balises
    if (a.length === b.length) a.forEach((part, i) => add(part, b[i]));
  }
  for (const t of i18nTemplates) {
    t.keys = [];
    t.re = new RegExp('^' + t.fr.split(/(\{\w+\})/).map(p => /^\{\w+\}$/.test(p) ? (t.keys.push(p.slice(1, -1)), '([\\s\\S]*?)') : escape(p)).join('') + '$');
    const parts = t.fr.split(/\{\w+\}/);
    t.anchor = parts.reduce((a, b) => b.length > a.length ? b : a, '');
    t.weight = parts.join('').length;
  }
  i18nTemplates.sort((a, b) => b.weight - a.weight);
}
function translate(s, depth) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2];
  if (!core || !/[A-Za-zÀ-ÿ]/.test(core)) return s;
  let r = i18nExact.get(core);
  if (r === undefined && core === core.toUpperCase()) r = i18nUpper.get(core)?.toUpperCase();
  if (r === undefined && depth < 4) for (const t of i18nTemplates) {
    if (!core.includes(t.anchor)) continue;
    const g = t.re.exec(core);
    if (!g) continue;
    r = t.en.replace(/\{(\w+)\}/g, (_, k) => translate(g[t.keys.indexOf(k) + 1] ?? '', depth + 1));
    break;
  }
  if (r === undefined && depth < 4 && core === core.toUpperCase()) for (const t of i18nTemplates) {     // formule mise en capitales par le code
    t.loose ||= new RegExp(t.re.source, 'i');
    const g = t.loose.exec(core);
    if (!g) continue;
    r = t.en.replace(/\{(\w+)\}/g, (_, k) => translate(g[t.keys.indexOf(k) + 1] ?? '', depth + 1)).toUpperCase();
    break;
  }
  if (r === undefined && depth < 4) {                                    // « texte (suite) » et « texte. »
    const tail = /^([\s\S]+?) \(([^()]*)\)$/.exec(core), dot = /^([\s\S]+?)\.$/.exec(core);
    if (tail) { const head = translate(tail[1], depth + 1); if (head !== tail[1]) r = `${head} (${translate(tail[2], depth + 1)})`; }
    else if (dot) { const head = translate(dot[1], depth + 1); if (head !== dot[1]) r = head + '.'; }
  }
  if (r === undefined && depth < 4) {                                    // texte composé : morceau par morceau
    const parts = core.split(/( · |\n| — | \+ | : )/);
    if (parts.length > 1) r = parts.map((p, i) => i % 2 ? (p === ' : ' ? ': ' : p) : translate(p, depth + 1)).join('');
  }
  return m[1] + (r ?? core) + m[3];
}
function T(s) {
  if (LANG !== 'en' || typeof s !== 'string' || !s) return s;
  let out = i18nMemo.get(s);
  if (out === undefined) {
    out = translate(s, 0);
    if (out === s && window.__misses && /[A-Za-zÀ-ÿ]{3}/.test(s)) window.__misses.add(s);     // relevé pour les tests
    if (i18nMemo.size > 4000) i18nMemo.clear();
    i18nMemo.set(s, out);
  }
  return out;
}
if (window.__misses) window.__T = T;
if (LANG === 'en') {
  const ATTRS = ['placeholder', 'aria-label', 'title'], SKIP = /^(SCRIPT|STYLE|TEXTAREA)$/;
  const text = node => {
    const p = node.parentElement;
    if (!p || SKIP.test(p.tagName) || p.closest('[data-noi18n]')) return;
    const t = T(node.nodeValue);
    if (t !== node.nodeValue) node.nodeValue = t;
  };
  const attrs = el => { for (const a of ATTRS) { const v = el.getAttribute?.(a); if (v) { const t = T(v); if (t !== v) el.setAttribute(a, t); } } };
  const walk = root => {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1) return;
    attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? text(n) : attrs(n);
  };
  new MutationObserver(list => {
    for (const m of list) if (m.type === 'characterData') text(m.target); else if (m.type === 'attributes') attrs(m.target); else m.addedNodes.forEach(walk);
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  walk(document.body);
  document.documentElement.lang = 'en';
  const proto = CanvasRenderingContext2D.prototype, fill = proto.fillText, measure = proto.measureText;
  proto.fillText = function (t, ...rest) { return fill.call(this, T(String(t)), ...rest); };
  proto.measureText = function (t) { return measure.call(this, T(String(t))); };
}
