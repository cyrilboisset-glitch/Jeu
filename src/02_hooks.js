/* ============================================================ Points d'accroche des extensions */
const HOOKS = { arenaOver: [], map: [], flight: [], always: [], markers: [], reset: [], apply: [], newGame: [], enemyKilled: [], damage: [], hud: [], station: [], provoke: [], contractDone: [] };
const hook = (name, fn) => HOOKS[name].push(fn);
const runHooks = (name, a, b) => { for (const f of HOOKS[name]) f(a, b); };
const MODES = {};                                   // modes ajoutés par les extensions : nom -> fonction(dt)
const PAUSING = new Set(['pause', 'map', 'perk', 'pilot']);       // modes qui figent la partie
const PAUSABLE = new Set(['flight', 'landed', 'station', 'cine', 'foot']); // modes depuis lesquels on peut mettre en pause
const STATION_TABS = {}, STATION_ACTS = {};                      // onglets et boutons ajoutés aux stations
const impair = { speed: 1, fire: 1, regen: 1, radar: false };    // avaries en cours
let hostileK = 1;                                                // ralenti des seuls adversaires
let warpForce = 0;                                               // hyperespace imposé par une scène
const ACTIONS = [];                                              // boutons contextuels ajoutés : () => [libellé, fonction] | null
const TARGETS = [];                                              // cibles ajoutées, touchées par les tirs mais jamais verrouillées : () => liste
let storyAllies = () => [];                                      // renforts temporaires d'une bataille de l'histoire
const SHIP_EXTRAS = [];                                          // pièces ajoutées aux vaisseaux : (parts, def) => {}
const DESTINATIONS = [];                                         // destinations ajoutées à la carte : () => liste
let surfBuildings = [];                                          // emprises des bâtiments de la base au sol
let hasCrew = () => false;                                       // membre d'équipage à bord ?
/* portraits des personnages ajoutés (dessin au trait, repère 52 x 52) */
const face = extra => '<path d="M16 21c0-8 4-12 10-12s10 4 10 12c0 11-5 18-10 18s-10-7-10-18z"/><path d="M20 23h4M29 23h4M23 32c2 1.4 4 1.4 6 0M9 49c2-7 8-9 13-10M43 49c-2-7-8-9-13-10"/>' + extra;
const EXTRA_PORTRAITS = {
  nyx:   face('<path d="M14 19c3-12 21-14 25 0-9-3-16-2-25 0zM36 24v9M13 30l-3 6"/>'),
  brann: face('<path d="M15 17c4-9 18-9 22 0M19 31c1 8 13 8 14 0M22 34l4 6 4-6M14 20h24"/>'),
  ilse:  face('<path d="M14 22c-2-14 10-17 16-15s11 8 8 18c-1-8-4-11-8-13-4 5-10 9-16 10z"/><circle cx="31" cy="23" r="4"/>'),
  mira:  face('<path d="M13 26c-2-13 5-19 13-19s15 6 13 19c-3-9-8-12-13-12s-10 3-13 12zM12 24h4M36 24h4"/>'),
  oren:  face('<path d="M16 14h20M18 9h16l2 5H16zM20 29c3 3 9 3 12 0"/>'),
  tamsin: face('<path d="M15 20c2-11 20-13 23-1M38 19c5 6 2 14-1 18M19 23a4 4 0 108 0M25 23a4 4 0 108 0"/>'),
  vael:  '<path d="M26 4 44 20 36 46H16L8 20z"/><path d="M18 22l6 3M34 22l-6 3M21 34h10M26 4v12M8 20l12 2M44 20l-12 2"/><circle cx="26" cy="29" r="2" fill="currentColor"/>',
  choir: '<circle cx="26" cy="26" r="18"/><circle cx="26" cy="26" r="10" opacity=".6"/><circle cx="26" cy="26" r="3" fill="currentColor"/><path d="M26 2v10M26 40v10M2 26h10M40 26h10M9 9l7 7M36 36l7 7M43 9l-7 7M16 36l-7 7"/>'
};
