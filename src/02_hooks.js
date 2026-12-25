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
const LOCKABLE = [];                                             // cibles au sol que le viseur accroche : () => liste
let storyAllies = () => [];                                      // renforts temporaires d'une bataille de l'histoire
const SHIP_EXTRAS = [];                                          // pièces ajoutées aux vaisseaux : (parts, def) => {}
const DESTINATIONS = [];                                         // destinations ajoutées à la carte : () => liste
let surfBuildings = [];                                          // emprises des bâtiments de la base au sol
let hasCrew = () => false;                                       // membre d'équipage à bord ?
