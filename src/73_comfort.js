/* ============================================================ Confort : accessibilité, tutoriel, mode photo, touches, sauvegarde, inclinaison */
Object.assign(settings, { cb: +(store.get('nd6.cb') || 0), lefty: store.get('nd6.lefty') === '1', tilt: store.get('nd6.tilt') === '1' });
const CB_NAMES = ['Couleurs normales', 'Daltonien : rouge', 'Daltonien : vert', 'Daltonien : bleu'];
const CB_MARKS = { '#4dffa6': '#3d9bff', '#ff6a2a': '#ffe14d', '#ff5a78': '#ffe14d', '#c070ff': '#ffe14d', '#ff3a5e': '#ffb000' };
function applyAccess() {
  document.body.classList.toggle('lefty', settings.lefty);
  document.body.classList.toggle('cb', settings.cb > 0);
}
applyAccess();

/* Capacités de la page publiée (absentes en local) : on les demande une fois, sans jamais attendre longtemps */
const capCache = {};
const claudeCap = name => capCache[name] ||= Promise.resolve(window.claude?.use?.(name)).catch(() => null);
const capSoon = (name, ms = 2500) => Promise.race([claudeCap(name), new Promise(r => setTimeout(() => r(null), ms))]);

/* ---------- Inclinaison du téléphone ---------- */
const tilt = { on: false, got: false, x: 0, y: 0, pitch0: null, roll0: null };
function onTilt(e) {
  if (e.beta == null || e.gamma == null) return;
  tilt.got = true;
  const a = ((screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360;
  const [roll, pitch] = a === 90 ? [e.beta, -e.gamma] : a === 270 ? [-e.beta, e.gamma] : a === 180 ? [-e.gamma, -e.beta] : [e.gamma, e.beta];
  if (tilt.pitch0 === null) { tilt.pitch0 = pitch; tilt.roll0 = roll; }
  const curve = v => Math.abs(v) < .08 ? 0 : clamp((v - Math.sign(v) * .08) / .92, -1, 1);
  tilt.x = curve((roll - tilt.roll0) / 24);
  tilt.y = curve(-(pitch - tilt.pitch0) / 20);
}
function tiltOff(msg) {
  tilt.on = false; settings.tilt = false; store.set('nd6.tilt', '0');
  removeEventListener('deviceorientation', onTilt);
  if (msg) toast(msg);
  renderOptions();
}
async function tiltOn(fromTap = true) {
  settings.tilt = true; store.set('nd6.tilt', '1');
  let ios = null;
  try { if (fromTap) ios = window.DeviceOrientationEvent?.requestPermission?.(); } catch { ios = Promise.reject(); }
  try {
    const perms = await capSoon('permissions', 1500);
    if (perms?.request) await perms.request(['motion']);           // accepter recharge la page : le réglage est déjà mémorisé
    if (ios && await ios === 'denied') throw new Error('refus');      // sinon, le silence du capteur tranchera
  } catch { return tiltOff('Inclinaison indisponible ici'); }
  Object.assign(tilt, { on: true, got: false, pitch0: null, roll0: null });
  addEventListener('deviceorientation', onTilt);
  if (fromTap) setTimeout(() => { if (tilt.on && !tilt.got) tiltOff('Inclinaison indisponible ici. Essayez dans le navigateur du téléphone.'); }, 1800);
  renderOptions();
}
if (settings.tilt && isTouch) {                                   // iPhone : l'autorisation doit suivre un geste
  if (window.DeviceOrientationEvent?.requestPermission) addEventListener('pointerdown', () => tiltOn(), { once: true });
  else setTimeout(() => tiltOn(false), 100);
}
function comfortOption(o) {
  if (o === 'cb') { settings.cb = (settings.cb + 1) % 4; store.set('nd6.cb', settings.cb); applyAccess(); }
  else if (o === 'lefty') { settings.lefty = !settings.lefty; store.set('nd6.lefty', settings.lefty ? '1' : '0'); applyAccess(); }
  else if (o === 'slide') { settings.slide = (settings.slide + 1) % 4; store.set('nd12.slide', settings.slide); }
  else if (o === 'tilt') { if (settings.tilt) tiltOff(); else tiltOn(); }
  else if (o === 'lang') {                          // la page se recharge dans l'autre langue
    if (mode === 'pause') saveGame();
    store.set('nd6.lang', LANG === 'en' ? 'fr' : 'en');
    location.reload();
  }
}
const SLIDE_NAMES = ['Deux doigts : vitesse', 'Deux doigts : vitesse inversée', 'Deux doigts : altitude', 'Deux doigts : altitude inversée'];
const comfortButtons = () => `<button data-opt="lang" data-noi18n>${LANG === 'en' ? 'Français' : 'English'}</button><button data-opt="cb" class="${settings.cb ? 'on' : ''}">${CB_NAMES[settings.cb]}</button>` +
  (isTouch ? `<button data-opt="lefty" class="${settings.lefty ? 'on' : ''}">Main gauche</button><button data-opt="tilt" class="${settings.tilt ? 'on' : ''}">Incliner pour piloter</button>` : `<button data-opt="slide" class="${settings.slide ? 'on' : ''}">${SLIDE_NAMES[settings.slide]}</button>`);

/* ---------- Tutoriel : les gestes, un par un, avec de vraies cibles ---------- */
const tutoAuto = () => store.get('nd6.tuto') !== 'done' && (!location.hash.includes('debug') || location.hash.includes('tuto'));
let tuto = null;
const buoyGeo = new THREE.TorusGeometry(4.6, .35, 8, 40), buoyCoreGeo = new THREE.IcosahedronGeometry(1.7, 0);
const buoyRing = new THREE.MeshBasicMaterial({ color: new THREE.Color(.1, 2, 2.6) }), buoyCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, .9, .1) });
function makeBuoy(p) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(buoyGeo, buoyRing), new THREE.Mesh(buoyCoreGeo, buoyCore));
  g.position.copy(p); g.lookAt(player.pos);
  scene.add(g);
  const t = { p: g.position, r: 6, hp: 30, alive: true, mesh: g,
    hurt(dmg) { this.hp -= dmg; if (this.hp <= 0 && this.alive) { this.alive = false; scene.remove(g); explode(this.p, 1.6, false); Sound.fx.boom(.9); } } };
  return t;
}
const TUTO = [
  { id: 'steer', say: ['Glissez le doigt sur l’écran pour diriger le vaisseau.', 'Bougez la souris, ou les flèches, pour diriger le vaisseau.'],
    enter: t => { t.q = player.q.clone(); t.turn = 0; }, done: t => { t.turn += t.q.angleTo(player.q); t.q.copy(player.q); return t.turn > 1.6; } },
  { id: 'throttle', say: ['Réglez votre vitesse avec le curseur GAZ, à droite.', 'Réglez les gaz : molette, deux doigts sur le pavé tactile, ou Z et S (W et S).'],
    enter: t => { t.v = player.throttle; }, done: t => Math.abs(player.throttle - t.v) > .2 },
  { id: 'targets', say: ['Détruisez les trois balises : visez-les et maintenez TIR.', 'Détruisez les trois balises : visez-les et tirez (clic ou Espace).'],
    enter: t => { t.list = [-1, 0, 1].map(i => makeBuoy(pointAhead(170 + Math.abs(i) * 30, 0).add(new V3(i * 36, Math.abs(i) * 8, 0).applyQuaternion(player.q)))); },
    done: t => t.list.every(b => !b.alive), count: t => `${t.list.filter(b => !b.alive).length} / 3` },
  { id: 'dodge', say: ['Bouton ESQUIVE : un tonneau qui traverse les tirs ennemis.', 'Touche R (ou deux fois Q / D) : un tonneau qui traverse les tirs.'], done: () => dodge.t > 0 },
  { id: 'missile', skip: () => !ST.missiles, say: ['Bouton MISSILE : il suit sa cible tout seul.', 'Clic droit ou F : un missile qui suit sa cible.'],
    enter: t => { t.n = player.missiles; }, done: t => player.missiles < t.n || player.missiles <= 0 },
  { id: 'map', say: ['Ouvrez la CARTE, en haut : le pilote automatique vous emmène où vous voulez.', 'Touche M : la carte et son pilote automatique.'],
    enter: t => { t.map = false; }, done: t => t.map },
  { id: 'end', say: ['Parfait. Amarrez-vous à Port Ambre avec le bouton orange. Bon vol !', 'Parfait. Amarrez-vous à Port Ambre (touche E près du port). Bon vol !'], done: (t, dt) => (t.time += dt) > 9 }
];
function renderTuto() {
  const s = TUTO[tuto.i], extra = s.count ? ` (${s.count(tuto)})` : '';
  setText('tutostep', `Tutoriel ${tuto.i + 1} / ${TUTO.length}`);
  setText('tutotext', s.say[isTouch ? 0 : 1] + extra);
  $('tuto').classList.toggle('ok', tuto.wait > 0);
}
function enterStep(i) {
  while (TUTO[i]?.skip?.()) i++;
  if (!TUTO[i]) return endTuto(true);
  tuto.i = i; tuto.wait = 0; tuto.time = 0;
  TUTO[i].enter?.(tuto);
  renderTuto();
}
function startTuto() {
  if (G.arena || env !== 'space') return;
  endTuto(false);
  tuto = { i: 0, wait: 0, time: 0 };
  $('tuto').classList.remove('hidden');
  enterStep(0);
}
function endTuto(done) {
  if (!tuto) return;
  for (const b of tuto.list || []) if (b.alive) { b.alive = false; scene.remove(b.mesh); }
  tuto = null;
  $('tuto').classList.add('hidden');
  if (done) store.set('nd6.tuto', 'done');
}
TARGETS.push(() => tuto?.list || []);
hook('flight', dt => {
  if (!tuto) return;
  for (const b of tuto.list || []) if (b.alive) b.mesh.rotateZ(dt * .8);
  if (tuto.wait > 0) { if ((tuto.wait -= dt) <= 0) enterStep(tuto.i + 1); return; }
  if (TUTO[tuto.i].done(tuto, dt)) { tuto.wait = .9; Sound.fx.pickup(); }
  renderTuto();
});
hook('map', () => { if (tuto) tuto.map = true; });
hook('reset', () => endTuto(false));
hook('always', () => { if (tuto) { $('tuto').classList.toggle('hidden', mode !== 'flight'); if (mode === 'station') endTuto(true); } });
$('tutoskip').addEventListener('click', () => { Sound.fx.ui(); endTuto(true); });

/* ---------- Mode photo : la partie se fige, la caméra tourne librement ---------- */
let photo = null, snapWanted = false, photoBlur = 1;
const PHOTO_BLUR = ['Net', 'Flou léger', 'Flou fort'];
const PHOTO_FILTERS = ['Naturel', 'Chaud', 'Froid', 'Noir et blanc', 'Argentique', 'Éclatant'];
function openPhoto() {
  if (mode === 'pause') closePause();
  if (mode !== 'flight' && mode !== 'landed' && mode !== 'foot') { toast('Mode photo : en vol, posé ou à pied'); return; }
  clearComms(); setAction(null);
  const target = mode === 'foot' ? foot.p.clone().add(new V3(0, 1.2, 0)) : player.pos.clone();
  const off = camera.position.clone().sub(target), l = off.length() || 10;
  photo = { from: mode, target, dist: clamp(l, 5, 60), yaw: Math.atan2(off.x, off.z), pitch: clamp(Math.asin(clamp(off.y / l, -1, 1)), -1.35, 1.35), filter: 0, drag: null, shown: shipRoot.visible };
  if (mode !== 'foot') shipRoot.visible = true;
  mode = 'photo';
  input.keys.clear(); input.stick = null; input.fire = input.boost = input.mouseFire = false;
  document.body.classList.add('photo');
  $('photo').classList.remove('hidden');
  $('photofilter').textContent = PHOTO_FILTERS[0]; $('photoblur').classList.toggle('hidden', !Q.ao); $('photoblur').textContent = PHOTO_BLUR[photoBlur];
}
function closePhoto() {
  if (!photo) return;
  mode = photo.from;
  shipRoot.visible = photo.shown;
  camera.up.set(0, 1, 0);
  photo = null;
  document.body.classList.remove('photo');
  $('photo').classList.add('hidden');
  $('shotview').classList.add('hidden');
}
MODES.photo = () => {
  const d = photo.dist, c = Math.cos(photo.pitch);
  camera.position.set(photo.target.x + Math.sin(photo.yaw) * c * d, photo.target.y + Math.sin(photo.pitch) * d, photo.target.z + Math.cos(photo.yaw) * c * d);
  camera.up.set(0, 1, 0);
  camera.lookAt(photo.target);
  camera.updateMatrixWorld(); faceTrails();
};
const zoomPhoto = k => { if (photo) photo.dist = clamp(photo.dist * k, 3.5, 140); };
const pinch = new Map();
renderer.domElement.addEventListener('pointerdown', e => { if (photo) pinch.set(e.pointerId, [e.clientX, e.clientY]); });
addEventListener('pointermove', e => {
  if (!photo || !pinch.has(e.pointerId)) return;
  const prev = pinch.get(e.pointerId), now = [e.clientX, e.clientY];
  if (pinch.size === 1) {
    photo.yaw -= (now[0] - prev[0]) * .007;
    photo.pitch = clamp(photo.pitch + (now[1] - prev[1]) * .006, -1.35, 1.35);
  } else {
    const other = [...pinch.entries()].find(([id]) => id !== e.pointerId)[1];
    const a = Math.hypot(prev[0] - other[0], prev[1] - other[1]), b = Math.hypot(now[0] - other[0], now[1] - other[1]);
    if (b > 10) zoomPhoto(a / b);
  }
  pinch.set(e.pointerId, now);
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => pinch.delete(e.pointerId));
addEventListener('wheel', e => zoomPhoto(1 + clamp(e.deltaY, -100, 100) * .0018), { passive: true });
addEventListener('keydown', e => { if (mode === 'photo' && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePhoto(); } }, true);
function showShotPreview(blob) {
  const img = $('shotimg');
  if (img.src) URL.revokeObjectURL(img.src);
  img.src = URL.createObjectURL(blob);
  $('shotview').classList.remove('hidden');
}
async function savePhoto(blob) {
  if (!blob) { toast('Image impossible sur cet appareil'); return; }
  const name = `neon-derive-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
  const downloads = await capSoon('downloads');
  if (downloads) {
    try { await downloads.save({ filename: name, data: blob }); toast('Image enregistrée'); }
    catch (e) { if (e?.code !== 'declined') showShotPreview(blob); }
  } else showShotPreview(blob);                                   // sinon : appui long ou clic droit sur l'image
}
function takeSnapshot() {                                          // appelé juste après le rendu, tant que l'image est là
  if (!snapWanted) return;
  snapWanted = false;
  renderer.domElement.toBlob(savePhoto, 'image/png');
}
$('photosave').addEventListener('click', () => { Sound.fx.ui(); snapWanted = true; });
$('photoclose').addEventListener('click', () => { Sound.fx.ui(); closePhoto(); });
$('photoin').addEventListener('click', () => zoomPhoto(.82));
$('photoout').addEventListener('click', () => zoomPhoto(1.22));
$('photoblur').addEventListener('click', () => { photoBlur = (photoBlur + 1) % 3; $('photoblur').textContent = PHOTO_BLUR[photoBlur]; });
$('photofilter').addEventListener('click', () => { if (!photo) return; photo.filter = (photo.filter + 1) % PHOTO_FILTERS.length; $('photofilter').textContent = PHOTO_FILTERS[photo.filter]; });
$('shotclose').addEventListener('click', () => $('shotview').classList.add('hidden'));

/* ---------- Touches au choix (clavier) ---------- */
const KEY_ACTIONS = [
  ['fire', 'Tirer', ' ', 'Space'], ['up', 'Piquer ou cabrer : haut', 'ArrowUp', 'ArrowUp'], ['down', 'Piquer ou cabrer : bas', 'ArrowDown', 'ArrowDown'],
  ['left', 'Virer à gauche', 'ArrowLeft', 'ArrowLeft'], ['right', 'Virer à droite', 'ArrowRight', 'ArrowRight'],
  ['gas', 'Accélérer', 'z', 'KeyW', 1], ['brake', 'Ralentir', 's', 'KeyS', 1], ['rolll', 'Tonneau à gauche', 'q', 'KeyA', 1], ['rollr', 'Tonneau à droite', 'd', 'KeyD', 1],
  ['boost', 'Postcombustion', 'Shift', 'ShiftLeft'], ['stop', 'Stop', 'x', 'KeyX'], ['dodge', 'Esquive, puis dérive', 'r', 'KeyR'], ['missile', 'Missile', 'f', 'KeyF'],
  ['weapon', 'Changer d’arme', 't', 'KeyT'], ['view', 'Changer de vue', 'v', 'KeyV'], ['action', 'Action', 'e', 'KeyE'], ['map', 'Carte', 'm', 'KeyM'],
  ['pilot', 'Fiche pilote', 'i', 'KeyI'], ['cruise', 'Croisière', 'c', 'KeyC'], ['iem', 'Impulsion', 'g', 'KeyG'], ['slow', 'Ralenti', 'h', 'KeyH'],
  ['mirror', 'Miroir', 'j', 'KeyJ'], ['wing', 'Ordre aux ailiers', 'o', 'KeyO'], ['over', 'Surcharge', 'b', 'KeyB'], ['pause', 'Pause', 'p', 'KeyP'], ['sound', 'Son', 'n', 'KeyN']
].map(([id, name, key, code, physical]) => ({ id, name, key, code, byCode: !!physical || key.length > 1 || key === ' ' }));
let binds = {}, rebinding = null, keysFrom = 'title';
try { binds = JSON.parse(store.get('nd6.keys')) || {}; } catch { binds = {}; }
const keyLabel = (code, key) => code === 'Space' ? 'Espace' : code.startsWith('Arrow') ? '←↑→↓'[['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].indexOf(code)] : code.startsWith('Shift') ? 'Maj' : key.length === 1 ? key.toUpperCase() : key;
const bindOf = a => binds[a.id] || { code: a.code, label: keyLabel(a.code, a.key) };
const matchesDefault = (a, e) => a.byCode ? e.code === a.code || a.id === 'boost' && e.code === 'ShiftRight' : e.key.toLowerCase() === a.key;
function remapKey(e) {
  if (!e.isTrusted) return;
  if (rebinding) {
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type === 'keydown') assignKey(e);
    return;
  }
  if (mode === 'title' || e.ctrlKey || e.metaKey || e.altKey) return;
  const to = KEY_ACTIONS.find(a => binds[a.id]?.code === e.code);
  if (!to) {                                                      // la touche d'origine d'une action déplacée ne fait plus rien
    if (KEY_ACTIONS.some(a => binds[a.id] && matchesDefault(a, e))) { e.preventDefault(); e.stopImmediatePropagation(); }
    return;
  }
  e.preventDefault(); e.stopImmediatePropagation();
  (e.target || document.body).dispatchEvent(new KeyboardEvent(e.type, { key: to.key, code: to.code, bubbles: true, cancelable: true, repeat: e.repeat }));
}
addEventListener('keydown', remapKey, true);
addEventListener('keyup', remapKey, true);
function assignKey(e) {
  const action = KEY_ACTIONS.find(a => a.id === rebinding);
  rebinding = null;
  if (e.code !== 'Escape') {
    const old = bindOf(action);
    const other = KEY_ACTIONS.find(a => a !== action && (binds[a.id] ? binds[a.id].code === e.code : matchesDefault(a, e)));
    binds[action.id] = { code: e.code, label: keyLabel(e.code, e.key) };
    if (other) binds[other.id] = old;                             // on échange : aucune action ne reste sans touche
    store.set('nd6.keys', JSON.stringify(binds));
  }
  renderKeys();
}
function renderKeys() {
  $('keyslist').innerHTML = KEY_ACTIONS.map(a => `<div class="keyrow"><span>${a.name}</span><button data-key="${a.id}" class="${rebinding === a.id ? 'on' : ''}">${rebinding === a.id ? 'Appuyez…' : bindOf(a).label.replace(/[<&]/g, '')}</button></div>`).join('');
}
function openScreen(id, from) { show(from, false); show(id, true); }
function openKeys(from) {
  keysFrom = from; rebinding = null;
  $('keystitle').innerHTML = neonText('TOUCHES', '#27f3ff');
  renderKeys();
  openScreen('keys', from);
}
$('keyslist').addEventListener('click', e => { const b = e.target.closest('button[data-key]'); if (!b) return; rebinding = b.dataset.key; b.blur(); renderKeys(); });
$('keysreset').addEventListener('click', () => { Sound.fx.ui(); binds = {}; rebinding = null; store.del('nd6.keys'); renderKeys(); });
$('keysclose').addEventListener('click', () => { Sound.fx.ui(); rebinding = null; show('keys', false); show(keysFrom, true); });

/* ---------- Exporter et reprendre sa sauvegarde ---------- */
const SAVE_SLOTS = () => [SAVE_KEY, ARENA_KEY, DAILY_KEY, RUSH_KEY, 'nd6.keys', 'nd6.tuto'];
function exportData() {
  const out = { game: 'neon-derive', v: 1, data: {} };
  for (const k of SAVE_SLOTS()) { const v = store.get(k); if (v != null) out.data[k] = v; }
  return JSON.stringify(out);
}
function cleanSave(raw) {                                          // un texte collé n'est jamais cru sur parole
  const s = JSON.parse(raw);
  if (!s || s.v !== 2 || !SHIPS[s.ship] || typeof s.story !== 'number' || typeof s.credits !== 'number') throw new Error('save');
  const strip = v => typeof v === 'string' ? v.replace(/[<>"'`]/g, '') : Array.isArray(v) ? v.map(strip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [strip(k), strip(x)])) : v;
  return JSON.stringify(strip(s));
}
function importData(text) {
  let d;
  try { d = JSON.parse(text.trim()); } catch { return 'Texte illisible : collez la sauvegarde entière.'; }
  if (d?.game !== 'neon-derive' || !d.data || typeof d.data !== 'object') return 'Ce n’est pas une sauvegarde de NÉON DÉRIVE.';
  const data = {};
  for (const k of SAVE_SLOTS()) if (typeof d.data[k] === 'string') data[k] = d.data[k];
  if (data[SAVE_KEY]) try { data[SAVE_KEY] = cleanSave(data[SAVE_KEY]); } catch { return 'La partie contenue dans ce texte est abîmée.'; }
  for (const [k, v] of Object.entries(data)) store.set(k, v);
  try { binds = JSON.parse(store.get('nd6.keys')) || {}; } catch { binds = {}; }
  return null;
}
let saveFrom = 'title';
function openSaves(from) {
  saveFrom = from;
  if (from === 'pause') { const m = mode; mode = pauseFrom; saveGame(); mode = m; }
  $('savetitle').innerHTML = neonText('SAUVEGARDE', '#27f3ff');
  $('savetext').value = '';
  $('savemsg').textContent = 'La partie reste dans ce navigateur. Copiez-la pour la reprendre sur un autre appareil, ou gardez-la en secours.';
  openScreen('saves', from);
}
$('saveexport').addEventListener('click', async () => {
  Sound.fx.ui();
  const text = exportData(), box = $('savetext');
  box.value = text; box.focus(); box.select();
  let copied = false;
  try { await navigator.clipboard.writeText(text); copied = true; } catch { /* presse-papiers fermé : le texte est sélectionné */ }
  $('savemsg').textContent = copied ? 'Copié. Collez ce texte où vous voulez le garder.' : 'Le texte est sélectionné : copiez-le.';
});
$('savefile').addEventListener('click', async () => {
  Sound.fx.ui();
  const downloads = await capSoon('downloads'), data = exportData();
  if (downloads) {
    try { await downloads.save({ filename: 'neon-derive-sauvegarde.json', data }); $('savemsg').textContent = 'Fichier enregistré.'; }
    catch (e) { $('savemsg').textContent = e?.code === 'declined' ? 'Enregistrement annulé.' : 'Fichier impossible ici : utilisez « Copier ».'; }
    return;
  }
  $('savemsg').textContent = 'Fichier impossible ici : utilisez « Copier ».';
});
$('saveimport').addEventListener('click', () => {
  Sound.fx.ui();
  const error = importData($('savetext').value);
  if (error) { $('savemsg').textContent = error; return; }
  G.flags.practice = true;                                         // la partie en cours ne doit pas écraser celle qu'on reprend
  show('saves', false);
  showTitle();
  toast('Sauvegarde reprise');
});
$('saveopen').addEventListener('change', async e => {
  const file = e.target.files?.[0];
  if (file && file.size < 2e6) $('savetext').value = await file.text();
  $('savemsg').textContent = file ? 'Fichier lu. Appuyez sur « Reprendre cette partie ».' : $('savemsg').textContent;
  e.target.value = '';
});
$('saveclose').addEventListener('click', () => { Sound.fx.ui(); show('saves', false); show(saveFrom, true); });

/* ---------- Boutons des menus ---------- */
const tap = (id, fn) => $(id).addEventListener('click', e => { Sound.init(); Sound.fx.ui(); fn(); e.currentTarget.blur?.(); });
tap('optsbtn', () => { $('optsbtn').classList.toggle('on', $('titleopts').classList.toggle('open')); $('titleopts').scrollIntoView?.({ block: 'nearest' }); });
tap('keysbtn', () => openKeys('title'));
tap('pausekeys', () => openKeys('pause'));
tap('savebtn', () => openSaves('title'));
tap('pausesave', () => openSaves('pause'));
tap('photobtn', openPhoto);
tap('pausetuto', () => { closePause(); if (mode !== 'flight') return toast('Le tutoriel se suit en vol'); startTuto(); });
claudeCap('downloads');
