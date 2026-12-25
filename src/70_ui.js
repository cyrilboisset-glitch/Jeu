/* ============================================================ Communications : portraits néon et sous-titres */
const PORTRAITS = {
  echo: '<path d="M26 4 45 15v22L26 48 7 37V15z"/><circle cx="26" cy="26" r="13" opacity=".5"/><path d="M11 26h6l3-7 4 15 4-19 4 15 3-4h6"/>',
  mara: '<path d="M16 23c0-9 4-13 10-13s10 4 10 13c0 10-5 16-10 16s-10-6-10-16z"/><path d="M13 30C9 14 17 5 27 5s16 9 12 25M17 19c6 1 12-2 15-6"/><path d="M20 24h4M29 24h4M23 33c2 1.4 4 1.4 6 0M7 48c2-7 8-9 13-10M45 48c-2-7-8-9-13-10"/>',
  korda: '<path d="M17 20c1-7 5-10 9-10s9 3 9 10c0 11-4 19-9 19s-9-8-9-19z"/><circle cx="21" cy="23" r="4"/><circle cx="31" cy="23" r="4"/><path d="M25 23h2M23 33h6M21 37c2 5 8 5 10 0M10 48C7 22 14 5 26 5s19 17 16 43"/>',
  rook: '<path d="M15 22c0-7 5-10 11-10s11 3 11 10c0 11-6 18-11 18s-11-7-11-18z"/><path d="M22 12 24 3l3 7 3-8 2 11M15 18l22 8"/><path d="M28 23l7 2-1 5-6-1z" fill="currentColor"/><path d="M19 23h4M22 33l4-1 5 1M18 40l-9 8M34 40l9 8M33 31l3 3"/>',
  halden: '<path d="M17 19c0-7 4-10 9-10s9 3 9 10c0 11-4 18-9 18s-9-7-9-18z"/><path d="M17 17c3-10 17-12 19 1-6-6-13-3-19-1zM20 23l5 1M32 23l-5 1M23 32h6"/><path d="M13 48 16 33l10 9 10-9 3 15M26 42v6"/>',
  sacha: '<path d="M16 22c0-8 4-12 10-12s10 4 10 12c0 10-5 17-10 17s-10-7-10-17z"/><path d="M36 14c9 3 8 18 3 24 1-8-1-13-4-16M16 20c8 1 13-3 16-8"/><path d="M14 24c-4-2-4 8 1 7M15 31c1 4 5 5 8 4M20 23h4M29 23h4M23 32c2 1.6 4 1.6 6 0M9 48c2-6 8-8 12-9M43 48c-2-6-8-8-12-9"/>'
};
const portrait = who => `<svg viewBox="0 0 52 52" fill="none" stroke="${CHARS[who].color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color:${CHARS[who].color};filter:drop-shadow(0 0 3px ${CHARS[who].color})">${PORTRAITS[who] || EXTRA_PORTRAITS[who] || face('')}</svg>`;

const comms = { queue: [], cur: null, shown: 0, wait: 0, last: 0 };
function say(lines) { if (lines) for (const [who, text] of lines) comms.queue.push({ who, text: T(text) }); }
/* les meilleures voix françaises de l'appareil, une par personnage quand il y en a assez */
const WOMEN = new Set(['mara', 'sacha', 'yuna', 'lina', 'tamsin', 'mira', 'nyx', 'ilse', 'vael', 'vesta', 'echo']);
const VOICE_F = /am[ée]lie|audrey|aur[ée]lie|virginie|marie|julie|hortense|denise|[ée]lo[ïi]se|c[ée]line|brigitte|female|femme|google fran|samantha|karen|moira|tessa|victoria|zira|susan|hazel|jenny|aria|sonia/i;
const VOICE_M = /thomas|nicolas|paul|henri|claude|antoine|r[ée]my|jacques|\bmale\b|homme|daniel|david|\balex\b|fred|george|\bguy\b|\bmark\b|james|ryan/i;
let voices = [];
function loadVoices(lang = LANG) {
  const score = v => (/natural|neural|premium|enhanced|am[ée]lior/i.test(v.name) ? 2 : 0) + (/google|siri/i.test(v.name) ? 1 : 0);
  voices = (window.speechSynthesis?.getVoices() || []).filter(v => v.lang.toLowerCase().startsWith(lang)).sort((a, b) => score(b) - score(a));
}
function voiceFor(who) {
  const pool = voices.filter(v => (WOMEN.has(who) ? VOICE_F : VOICE_M).test(v.name)), all = pool.length ? pool : voices;
  return all.length ? all[[...who].reduce((a, c) => a + c.charCodeAt(0), 0) % Math.min(3, all.length)] : null;
}
function speak(who, text) {
  if (!settings.voice || !window.speechSynthesis) return;
  try {
    loadVoices();
    const u = new SpeechSynthesisUtterance(text.replace(/[«»]/g, '')), v = voiceFor(who);
    if (v) u.voice = v;
    u.lang = v?.lang || LOCALE; u.pitch = CHARS[who].pitch; u.rate = who === 'choir' ? .8 : WOMEN.has(who) ? 1.06 : 1.02;
    u.onstart = () => Sound.setDuck(.4);                    // la musique s'efface pendant qu'on parle
    u.onend = u.onerror = () => Sound.setDuck(mode === 'pause' ? .35 : 1);
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* synthèse vocale indisponible */ }
}
function nextLine() {
  comms.cur = comms.queue.shift() || null;
  $('comms').classList.toggle('hidden', !comms.cur);
  document.body.classList.toggle('talking', !!comms.cur);
  if (!comms.cur) return;
  const { who, text } = comms.cur, c = CHARS[who];
  $('comms').style.setProperty('--c', c.color);
  $('cportrait').innerHTML = portrait(who);
  $('cname').textContent = c.name;
  $('ctext').textContent = '';
  comms.shown = comms.wait = comms.last = 0;
  Sound.fx.radio();
  speak(who, text);
}
function updateComms(dt) {
  const busy = mode === 'pause' || mode === 'title' || mode === 'map' || mode === 'dead';
  $('comms').style.visibility = busy ? 'hidden' : '';
  if (!comms.cur) { if (comms.queue.length && !busy) nextLine(); return; }
  if (busy) return;
  const text = comms.cur.text;
  if (comms.shown < text.length) {
    comms.shown = Math.min(text.length, comms.shown + dt * 52);
    const n = Math.floor(comms.shown);
    $('ctext').textContent = text.slice(0, n);
    if (n - comms.last >= 3) { comms.last = n; Sound.fx.blip(CHARS[comms.cur.who].pitch); }
  } else if ((comms.wait += dt) > 2 + text.length * .03 && !(settings.voice && window.speechSynthesis?.speaking)) nextLine();
}
function skipLine() {
  if (!comms.cur) return;
  if (comms.shown < comms.cur.text.length) { comms.shown = comms.cur.text.length; $('ctext').textContent = comms.cur.text; }
  else nextLine();
}
function clearComms() {
  comms.queue = []; comms.cur = null;
  $('comms').classList.add('hidden');
  document.body.classList.remove('talking');
  window.speechSynthesis?.cancel();
}

/* ============================================================ Messages */
let toastT = 0, bannerT = 0, bannerDur = 0;
function toast(message) {
  if (mode === 'title') return;
  $('toast').textContent = message;
  $('toast').classList.add('show');
  toastT = 3;
}
function banner(title, sub, color = '#27f3ff', duration = 2400) {
  const el = $('banner');
  el.innerHTML = neonText(title, color) + (sub ? `<div class="sub">${sub}</div>` : '');
  el.style.setProperty('--c', color);
  bannerT = 0; bannerDur = duration / 1000;
}
function updateMessages(dt) {
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('show');
  if (bannerDur > 0) {
    bannerT += dt;
    const hidden = !['flight', 'landed', 'cine', 'foot'].includes(mode);
    $('banner').style.opacity = hidden ? 0 : clamp(Math.min(bannerT / .25, (bannerDur - bannerT) / .5), 0, 1);
    if (bannerT > bannerDur) bannerDur = 0;
  }
}

/* ---------- Projection monde → écran ---------- */
const pjv = new V3(), scr = { x: 0, y: 0, on: false, cx: 0, cy: 0 };
function project(p) {
  pjv.copy(p).applyMatrix4(camera.matrixWorldInverse);
  scr.cx = pjv.x; scr.cy = pjv.y;
  const behind = pjv.z > -1;
  pjv.applyMatrix4(camera.projectionMatrix);
  scr.x = (pjv.x * .5 + .5) * innerWidth;
  scr.y = (-pjv.y * .5 + .5) * innerHeight;
  scr.on = !behind && scr.x > 8 && scr.x < innerWidth - 8 && scr.y > 8 && scr.y < innerHeight - 8;
  return scr;
}
const popupPool = Array.from({ length: 14 }, () => {
  const el = document.createElement('span');
  $('popups').append(el);
  return { el, t: 9, p: new V3() };
});
let popupHead = 0;
function popup(text, pos, color = '#27f3ff') {
  const it = popupPool[popupHead++ % popupPool.length];
  it.el.textContent = text;
  it.el.style.setProperty('--c', color);
  it.p.copy(pos);
  it.t = 0;
}
function updatePopups(dt) {
  for (const it of popupPool) {
    if (it.t > 1.4) { it.el.style.opacity = 0; continue; }
    it.t += dt;
    const s = project(it.p);
    it.el.style.opacity = s.on ? clamp((1.4 - it.t) * 2, 0, 1) : 0;
    it.el.style.transform = `translate(${s.x}px, ${s.y - 20 - it.t * 34}px) translate(-50%, -50%)`;
  }
}

/* ============================================================ Repères et radar */
const markPool = [];
let markCount = 0;
function mark(p, cls, label, color, edge, withDist = true, hp) {
  if (settings.cb) color = CB_MARKS[color] || color;
  let m = markPool[markCount];
  if (!m) {
    const el = document.createElement('div');
    el.innerHTML = '<i></i><b><u></u></b><span></span>';
    $('markers').append(el);
    m = markPool[markCount] = { el, icon: el.firstChild, bar: el.children[1], fill: el.children[1].firstChild, text: el.lastChild, cls: '', label: '', color: '' };
  }
  const s = project(p);
  let x = s.x, y = s.y, arrow = false, angle = 0;
  if (!s.on) {
    if (!edge) return;
    arrow = true;
    const portraitView = innerHeight > innerWidth;
    let dx = s.cx, dy = -s.cy;
    if (Math.abs(dx) + Math.abs(dy) < .001) dy = 1;
    const l = Math.hypot(dx, dy);
    dx /= l; dy /= l;
    x = innerWidth / 2 + dx * (innerWidth / 2 - 34);
    y = innerHeight * .46 + dy * innerHeight * (portraitView ? .27 : .34);
    angle = Math.atan2(dx, -dy);
  }
  markCount++;
  const full = label + (withDist ? (label ? ' · ' : '') + fmtDist(player.pos.distanceTo(p)) : '');
  const klass = 'mk ' + cls + (arrow ? ' arrow' : '');
  if (m.cls !== klass) { m.cls = m.el.className = klass; }
  if (m.color !== color) { m.color = color; if (color) m.el.style.setProperty('--c', color); else m.el.style.removeProperty('--c'); }
  if (m.label !== full) m.label = m.text.textContent = full;
  m.icon.style.transform = arrow ? `rotate(${angle}rad)` : '';
  m.bar.style.display = hp === undefined || arrow ? 'none' : '';
  if (hp !== undefined) m.fill.style.width = clamp(hp * 100, 0, 100) + '%';
  m.el.style.display = '';
  m.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -8px)`;
}
function drawMarkers() {
  markCount = 0;
  const show = mode === 'flight' || mode === 'landed';
  let crossOn = false, leadOn = false;
  if (show) {
    if (mode === 'flight') {
      for (const src of ['story', 'contract']) {
        const color = src === 'story' ? '#ffb23e' : '#4dffa6';
        for (const m of localMarks(taskMarks(RT[src]))) {
          if (player.pos.distanceTo(m.p) < 26) continue;
          mark(m.p, src === G.track ? 'obj' : 'place', m.label, color, src === G.track);
        }
      }
      for (const e of enemies) {
        const d = e.p.distanceTo(player.pos);
        if (d > (impair.radar ? 220 : 1600)) continue;
        const locked = e === lockTarget;
        const hp = e.hp < e.max || e.ace ? e.hp / e.max : undefined;
        mark(e.p, e.ace ? 'enemy ace' : 'enemy', locked || e.ace ? e.name : '', e.ace ? '#ffc040' : e.faction === 'consortium' ? '#ff5a78' : e.faction === 'choir' ? '#c070ff' : '#ff6a2a', d < 900 || e.ace, locked, hp);
      }
      if (boss.active && boss.phase === 'fight') for (const p of boss.parts) if (p.alive && !(p.core && boss.shielded))
        mark(p.p, 'enemy', '', '#ff2fc4', true, false, p.hp / p.max);
      for (const c of crates) if (c.alive) mark(c.p, 'loot', c.item.power ? POWERS[c.item.power].name : MODULES[c.item.t].name, c.item.color || RARITIES[c.item.r].color, !!c.item.power || c.item.r > 1);
      if (capsule.log) mark(capsule.group.position, 'loot', 'JOURNAL', '#b88cff', true);
      if (env === 'space' && !boss.active && !enemies.length && !G.arena) {
        const busy = [...taskMarks(RT.story), ...taskMarks(RT.contract)];
        const free = p => !busy.some(b => b.p.distanceTo(p) < 1500);
        for (const s of activeStations()) if (!impair.radar && systemAt(s.pos) === here() && free(s.pos) && s.pos.distanceTo(player.pos) > 250) mark(s.pos, 'place', s.def.name, '#27f3ff', false);
        for (const pl of PLANETS) if (!impair.radar && systemAt(pl.pos) === here() && free(pl.pos) && pl.pos.distanceTo(player.pos) > pl.R * 2.2) mark(pl.pos, 'place', pl.name, '#8fb6c8', false);
      }
      if (env === 'surface' && player.pos.distanceTo(padPoint) > 120 && !taskMarks(RT.story).length && !taskMarks(RT.contract).length)
        mark(padPoint, 'obj', planetHere.site, '#27f3ff', true);
      if (player.alive && player.cruise !== 'on') {
        forwardOf(player.q, fwdV);
        const s = project(tmp.copy(player.pos).addScaledVector(fwdV, 300));
        crossOn = true;
        $('crosshair').style.transform = `translate(${s.x}px, ${s.y}px)`;
        $('crosshair').classList.toggle('lock', !!lockTarget);
        if (lockTarget && !lockTarget.ore) {
          const l = project(leadPoint(lockTarget, aimPt));
          if (l.on) { leadOn = true; $('lead').style.transform = `translate(${l.x}px, ${l.y}px)`; }
        }
      }
      runHooks('markers');
    }
  }
  if (mode === 'foot') footMarkers();
  for (let i = markCount; i < markPool.length; i++) markPool[i].el.style.display = 'none';
  $('crosshair').classList.toggle('hidden', !crossOn);
  $('lead').classList.toggle('hidden', !leadOn);
  const aim = mode === 'flight' && input.useMouse && !isTouch;
  $('mouseaim').classList.toggle('hidden', !aim);
  if (aim) $('mouseaim').style.transform = `translate(${input.mx}px, ${input.my}px)`;
}

const radarCtx = $('radar').getContext('2d'), radarQ = new Quat(), radarV = new V3();
function drawRadar() {
  const g = radarCtx, R = 118, range = 1100;
  g.clearRect(0, 0, 256, 256);
  g.save(); g.translate(128, 128);
  g.fillStyle = 'rgba(2,14,28,.55)'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(39,243,255,.35)'; g.lineWidth = 2;
  for (const k of [1, .55]) { g.beginPath(); g.arc(0, 0, R * k, 0, TAU); g.stroke(); }
  g.beginPath(); g.moveTo(0, 0); g.lineTo(-R * .7, -R * .72); g.moveTo(0, 0); g.lineTo(R * .7, -R * .72); g.globalAlpha = .35; g.stroke(); g.globalAlpha = 1;
  radarQ.copy(player.q).invert();
  if (impair.radar) {                                     // capteurs aveugles : de la neige, et rien d'autre
    g.fillStyle = 'rgba(160,220,255,.5)';
    for (let i = 0; i < 90; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * (R - 6); g.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1 + Math.random() * 5, 1.5); }
    g.restore(); return;
  }
  const dot = (p, color, size, clampEdge) => {
    radarV.subVectors(p, player.pos).applyQuaternion(radarQ);
    let x = radarV.x / range * R, y = radarV.z / range * R;
    const l = Math.hypot(x, y);
    if (l > R - 6) { if (!clampEdge) return; x *= (R - 6) / l; y *= (R - 6) / l; }
    const h = clamp(-radarV.y / range * R * .6, -26, 26);
    g.fillStyle = g.strokeStyle = color;
    if (Math.abs(h) > 3) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.stroke(); }
    g.fillRect(x - size / 2, y + h - size / 2, size, size);
  };
  if (env === 'space') {
    for (const r of rocks) if (r.ore !== 'plain') dot(r.p, r.ore === 'cristal' ? '#40d8ff' : '#a8641c', 5);
    for (const s of activeStations()) dot(s.pos, '#27f3ff', 12);
    for (const m of mines) dot(m.p, '#ffc040', 6);
  } else dot(padPoint, '#27f3ff', 12, true);
  for (const it of items) dot(it.p, '#4dffa6', 10, true);
  for (const src of ['story', 'contract']) for (const m of localMarks(taskMarks(RT[src]))) dot(m.p, src === 'story' ? '#ffb23e' : '#4dffa6', 11, true);
  if (ally) dot(ally.p, '#4dffa6', 13, true);
  for (const e of enemies) dot(e.p, '#ff3a5e', e.type === 'bomber' ? 13 : 9, true);
  if (boss.active) for (const p of boss.parts) if (p.alive) dot(p.p, '#ff2fc4', 14, true);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(-7, 8); g.fill();
  g.restore();
}

/* ============================================================ Tableau de bord */
const hudCache = {};
function setText(id, value) { if (hudCache[id] !== value) { hudCache[id] = value; $(id).innerHTML = value; } }
const gauge = (id, k) => { $(id).style.transform = `scaleX(${clamp(k, 0, 1)})`; };
let actionFn = null, actionLabel = '';
function setAction(label, fn) {
  actionFn = fn || null;
  if ((label || '') === actionLabel) return;
  actionLabel = label || '';
  $('action').classList.toggle('hidden', !label);
  $('action').innerHTML = label ? label + (isTouch ? '' : '<kbd>E</kbd>') : '';
}
function doAction() { if (actionFn) { Sound.fx.ui(); actionFn(); } }
function placeName() {
  if (env === 'surface') return `${planetHere.site} · ${planetHere.name}`.toUpperCase();
  for (const z of ZONES) if (z.pos.distanceTo(player.pos) < z.r) return z.name.toUpperCase();
  for (const s of activeStations()) if (s.pos.distanceTo(player.pos) < 900) return s.def.name.toUpperCase();
  for (const p of PLANETS) if (p.pos.distanceTo(player.pos) < p.R * 3.2) return ('Orbite de ' + p.name).toUpperCase();
  if (Math.abs(Math.hypot(player.pos.x, player.pos.z) - BELT.r) < 900) return 'LA CEINTURE';
  return here() ? 'ESPACE PROFOND · NADIR' : 'ESPACE PROFOND';
}
let hudSlow = 0;
function updateHud(dt) {
  const visible = mode === 'flight' || mode === 'landed' || mode === 'cine' || mode === 'foot';
  $('hud').classList.toggle('hidden', !visible);
  $('hud').classList.toggle('onfoot', mode === 'foot');
  $('hud').classList.toggle('dim', mode === 'cine');
  $('hud').classList.toggle('grounded', mode === 'landed');
  $('hud').classList.toggle('cockpit', mode === 'flight' && settings.view === 'cockpit');
  document.body.classList.toggle('flying', mode === 'flight');
  $('stick').classList.toggle('hidden', mode !== 'flight' || !input.stick);
  if (!visible) { $('toast').classList.toggle('show', false); return; }
  if (mode === 'foot') return footHud();
  gauge('shieldfill', player.shield / ST.shield);
  gauge('hullfill', player.hull / ST.hull);
  gauge('boostfill', player.boost / ST.boost);
  $('bl').classList.toggle('low', player.hull < ST.hull * .3);
  $('thrfill').style.transform = `scaleY(${player.throttle})`;
  const state = player.cruise === 'on' ? 'CROISIÈRE' : player.boosting ? 'BOOST' : 'M/S';
  setText('speed', `${fmt(player.speed)}<small>${state}</small>`);
  $('bossbox').classList.toggle('hidden', !boss.active);
  if (boss.active) { setText('bossname', boss.name); gauge('bossfill', bossHealth()); }
  const scan = RT.story?.task.type === 'scan' && RT.story.progress != null ? RT.story.progress : null;
  $('allybox').classList.toggle('hidden', !ally && scan === null);
  if (ally) { setText('allyname', ally.name); gauge('allyfill', ally.hp / ally.max); }
  else if (scan !== null) { setText('allyname', 'RELEVÉ EN COURS'); gauge('allyfill', scan); }
  const rt = RT.contract, time = rt?.entered ? TASKS[rt.task.type].timer?.(rt) : null;
  $('timer').classList.toggle('hidden', time == null);
  if (time != null) setText('timer', dec(time, 1) + ' s');

  if ((hudSlow -= dt) > 0) return;
  hudSlow = .12;
  runHooks('hud');
  setText('credits', `${fmt(G.credits)}<small>CR</small>`);
  setText('shieldnum', String(Math.ceil(player.shield)));
  setText('hullnum', String(Math.ceil(player.hull)));
  const goods = Object.entries(G.cargo).map(([k, n]) => `${GOODS[k].name.split(' ')[0]} ${n}`);
  if (G.contract?.hold?.n) goods.push(`contrat ${G.contract.hold.n}`);
  setText('cargo', `SOUTE ${cargoUsed()}/${ST.cargo}${goods.length ? ' · ' + goods.join(' · ') : ''}`);
  setText('place', placeName());
  setText('btnmissile', ST.missiles ? `MISSILE ${player.missiles}` : 'MISSILE');
  setText('btnweapon', G.weapon === 'eclateur' ? 'ÉCLAT.' : G.weapon === 'ions' ? 'IONS' : weaponDef().short || 'LASER');
  $('btnpilot').classList.toggle('alert', G.points > 0 && !G.arena);
  $('btnpilot').classList.toggle('hidden', !!G.arena);
  $('mapbtn').classList.toggle('hidden', !!G.arena);
  if (G.arena) return arenaHud();
  if (G.track === 'contract' && !G.contract) G.track = 'story';
  if (G.track === 'story' && !G.active && G.contract) G.track = 'contract';
  const contract = G.track === 'contract';
  $('objective').classList.toggle('contract', contract);
  if (contract) { setText('objtitle', G.contract.title); setText('objtext', taskText('contract')); }
  else if (G.active && chapter()) { setText('objtitle', `Chapitre ${G.story + 1} · ${chapter().title}`); setText('objtext', taskText('story')); }
  else if (chapter()) { setText('objtitle', 'La suite de l’histoire'); setText('objtext', 'Amarrez-vous à une station pour l’accepter'); }
  else { setText('objtitle', 'Système libre'); setText('objtext', 'Contrats, commerce et exploration vous attendent'); }
}

/* ============================================================ Stations */
let stationTab = 'missions', dockedAt = 'port';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const btn = (act, label, arg = '', disabled = false, extra = '') => `<button data-act="${act}" data-arg="${arg}" ${disabled ? 'disabled' : ''} ${extra}>${label}</button>`;
const pips = (n, max) => `<span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</span>`;
const repairCost = () => Math.ceil((ST.hull - player.hull) * 2);

function missionsHtml() {
  let html = '';
  const c = chapter();
  if (c && G.active) html += `<div class="card story-card"><h3>Chapitre ${G.story + 1} · ${c.title}<em>${fmt(c.reward)} CR</em></h3><p>${esc(taskText('story'))}</p><div class="foot"><span>HISTOIRE EN COURS</span>${btn('track', 'Suivre', 'story', G.track === 'story')}</div></div>`;
  else if (c) html += `<div class="card story-card"><h3>Chapitre ${G.story + 1} · ${c.title}<em>${fmt(c.reward)} CR</em></h3><p><b style="color:${CHARS[c.giver].color}">${CHARS[c.giver].name.split(' — ')[0]} :</b> ${esc(c.brief)}</p><div class="foot"><span>HISTOIRE</span>${btn('story', 'Accepter la mission')}</div></div>`;
  else html += '<div class="card story-card"><h3>L’héritage de Sacha : terminé</h3><p>L’histoire est finie. Le système reste ouvert : contrats, commerce, vaisseaux et améliorations.</p></div>';
  if (G.contract) {
    const k = G.contract;
    html += `<div class="card active-card"><h3>${esc(k.title)}<em>${fmt(k.reward)} CR</em></h3><p>${esc(taskText('contract'))}</p><div class="foot"><span>CONTRAT EN COURS</span><span>${btn('track', 'Suivre', 'contract', G.track === 'contract')} ${btn('abandon', 'Abandonner')}</span></div></div>`;
  } else {
    html += '<div class="label">CONTRATS DISPONIBLES</div>';
    contractOffers(dockedAt).forEach((o, i) => {
      html += `<div class="card"><h3>${esc(o.title)}<em>${fmt(o.reward)} CR</em></h3><p>${esc(o.desc)}</p><div class="foot"><span>${o.kind === 'livraison' ? o.n + ' PLACES EN SOUTE' : ''}</span>${btn('contract', 'Accepter', i)}</div></div>`;
    });
  }
  return html;
}
function workshopHtml() {
  let html = '';
  if (player.hull < ST.hull - .5) html += `<div class="card active-card"><h3>Réparer la coque<em>${fmt(repairCost())} CR</em></h3><p>Coque à ${Math.ceil(player.hull)} / ${ST.hull}.</p><div class="foot"><span></span>${btn('repair', 'Réparer', '', G.credits < 1)}</div></div>`;
  for (const [key, u] of Object.entries(UPGRADES)) {
    const lvl = G.up[key], max = u.costs.length, cost = u.costs[lvl];
    html += `<div class="card"><h3>${u.name} ${pips(lvl, max)}<em>${lvl < max ? fmt(cost) + ' CR' : 'MAX'}</em></h3><p>${u.desc}</p>` +
      (lvl < max ? `<div class="foot"><span>NIVEAU ${lvl} → ${lvl + 1}</span>${btn('upgrade', 'Installer', key, G.credits < cost)}</div>` : '') + '</div>';
  }
  return html + weaponsHtml();
}
function marketHtml() {
  let rows = '';
  for (const [good, factor] of Object.entries(MARKET[dockedAt])) {
    const have = G.cargo[good] || 0, mined = GOODS[good].mined, buy = buyPrice(dockedAt, good), sell = sellPrice(dockedAt, good);
    rows += `<tr><td>${GOODS[good].name.split(' ')[0]}</td><td class="num ${factor < .85 ? 'good' : ''}">${mined ? '·' : buy}</td><td class="num ${factor > 1.25 ? 'good' : ''}">${sell}</td><td class="num">${have || ''}</td>` +
      `<td style="text-align:right;white-space:nowrap">${mined ? '' : btn('buy', '+1', good, G.credits < buy || !cargoFree()) + btn('buymax', 'Max', good, G.credits < buy || !cargoFree())}${btn('sell', '−1', good, !have)}${btn('sellall', 'Tout', good, !have)}</td></tr>`;
  }
  return `<div class="note">Soute ${cargoUsed()} / ${ST.cargo}. Un prix vert est une bonne affaire : achetez ici, revendez là où la station en manque.</div><table class="market"><tr><th>MARCHANDISE</th><th>ACHAT</th><th>VENTE</th><th>SOUTE</th><th></th></tr>${rows}</table>`;
}
function weaponsHtml() {
  return '<h4 class="sect">Armes principales</h4>' + WEAPONS.map(w => {
    const owned = G.weapons.includes(w.id), current = G.weapon === w.id;
    return `<div class="card ${current ? 'active-card' : ''}"><h3>${w.name}<em>${owned ? (current ? 'ÉQUIPÉE' : 'EN SOUTE') : fmt(w.price) + ' CR'}</em></h3><p>${w.desc}</p>` +
      (current ? '' : `<div class="foot"><span>${isTouch ? 'Bouton ARME en vol' : `Touche ${WEAPONS.indexOf(w) + 1} en vol`}</span>${owned ? btn('wuse', 'Équiper', w.id) : btn('wbuy', 'Acheter', w.id, G.credits < w.price)}</div>`) + '</div>';
  }).join('');
}
function paintsHtml() {
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  return '<h4 class="sect">Peintures</h4><div class="swatches">' + PAINTS.map(p => {
    const owned = G.paints.includes(p.id), current = G.paint === p.id, locked = !owned && p.price < 0;
    const neon = `rgb(${p.neon.map(v => Math.min(255, v * 90)).join(',')})`;
    return `<button data-act="paint" data-arg="${p.id}" class="${current ? 'on' : ''}" ${locked || (!owned && G.credits < p.price) ? 'disabled' : ''}>` +
      `<i style="background:linear-gradient(90deg, ${hex(p.hull)} 0 34%, ${hex(p.armor)} 34% 62%, ${hex(p.accent)} 62% 86%, ${neon} 86%)"></i>${p.name}` +
      `<small>${current ? 'APPLIQUÉE' : owned ? 'Appliquer' : locked ? p.hint : fmt(p.price) + ' CR'}</small></button>`;
  }).join('') + '</div>';
}
function hangarHtml() {
  return '<button data-act="admire">Admirer mon vaisseau</button>' + Object.entries(SHIPS).map(([id, s]) => {
    const st = shipStats(id, G.up), owned = G.owned.includes(id), current = G.ship === id;
    return `<div class="card ${current ? 'active-card' : ''}"><h3>${s.name}<em>${owned ? (current ? 'ÉQUIPÉ' : 'AU HANGAR') : fmt(s.price) + ' CR'}</em></h3><p>${s.desc}</p>` +
      `<p>Coque ${st.hull} · Bouclier ${st.shield} · Vitesse ${Math.round(st.speed)} · Soute ${st.cargo} · Feu ×${dec(s.dmg, 2)}</p>` +
      `<div class="foot"><span>Vos améliorations suivent d’un vaisseau à l’autre</span>${current ? '' : owned ? btn('equip', 'Équiper', id) : btn('ship', 'Acheter', id, G.credits < s.price)}</div></div>`;
  }).join('') + paintsHtml() + customEditorHtml();
}
function renderStation() {
  const def = stationById(dockedAt);
  $('sname').textContent = def.name;
  $('sdesc').textContent = def.desc;
  $('scredits').textContent = fmt(G.credits) + ' CR';
  $('sstats').innerHTML = `<span>${SHIPS[G.ship].name.toUpperCase()}</span><span>COQUE ${Math.ceil(player.hull)}/${ST.hull}</span><span>SOUTE ${cargoUsed()}/${ST.cargo}</span><span>MISSILES ${player.missiles}</span>`;
  for (const b of $('stabs').children) b.classList.toggle('on', b.dataset.tab === stationTab);
  const scroll = $('sbody').scrollTop;
  $('sbody').innerHTML = ({ missions: missionsHtml, atelier: workshopHtml, marche: marketHtml, hangar: hangarHtml }[stationTab] || STATION_TABS[stationTab])();
  runHooks('station', stationTab);
  $('sbody').scrollTop = scroll;
}
function stationAction(act, arg) {
  Sound.fx.ui();
  if (act === 'story') acceptStory();
  else if (act === 'contract') acceptContract(contractOffers(dockedAt)[+arg]);
  else if (act === 'abandon') abandonContract();
  else if (act === 'track') G.track = arg;
  else if (act === 'admire') return setAdmire(true);
  else if (STATION_ACTS[act]) STATION_ACTS[act](arg);
  else if (act === 'wbuy') {
    const w = WEAPONS.find(x => x.id === arg);
    if (!w || G.weapons.includes(arg) || G.credits < w.price) return;
    G.credits -= w.price; G.weapons.push(arg); G.weapon = arg; Sound.fx.cash();
  } else if (act === 'wuse') { if (G.weapons.includes(arg)) G.weapon = arg; }
  else if (act === 'paint') {
    const p = PAINTS.find(x => x.id === arg);
    if (!p) return;
    if (!G.paints.includes(arg)) { if (p.price < 0 || G.credits < p.price) return; G.credits -= p.price; G.paints.push(arg); Sound.fx.cash(); }
    G.paint = arg;
    refreshShip();
  }
  else if (act === 'repair') {
    const cost = Math.min(G.credits, repairCost());
    G.credits -= cost;
    player.hull = Math.min(ST.hull, player.hull + cost / 2);
    Sound.fx.cash();
  } else if (act === 'upgrade') {
    const cost = UPGRADES[arg].costs[G.up[arg]];
    if (G.credits < cost) return;
    G.credits -= cost; G.up[arg]++;
    const missing = ST.hull - player.hull;
    applyShip();
    player.hull = Math.max(1, ST.hull - missing);
    player.shield = ST.shield; player.boost = ST.boost; player.missiles = ST.missiles;
    Sound.fx.cash();
  } else if (act === 'buy' || act === 'buymax') {
    const price = buyPrice(dockedAt, arg), n = Math.min(act === 'buy' ? 1 : 999, cargoFree(), Math.floor(G.credits / price));
    if (n > 0) { G.credits -= n * price; addCargo(arg, n); Sound.fx.grab(); }
  } else if (act === 'sell' || act === 'sellall') {
    const n = removeCargo(arg, act === 'sell' ? 1 : 999);
    if (n > 0) { earn(n * sellPrice(dockedAt, arg)); Sound.fx.cash(); }
  } else if (act === 'ship' || act === 'equip') {
    const next = shipStats(arg, G.up);
    if (cargoUsed() > next.cargo) { toast('Videz la soute avant de changer de vaisseau'); Sound.fx.deny(); $('sstats').innerHTML = '<span class="bad">SOUTE TROP PETITE : VENDEZ DES MARCHANDISES</span>'; return; }
    if (act === 'ship') {
      if (G.credits < SHIPS[arg].price) return;
      G.credits -= SHIPS[arg].price; G.owned.push(arg); Sound.fx.cash();
    }
    G.ship = arg;
    applyShip();
    player.hull = ST.hull; restoreShip();
  }
  saveGame();
  renderStation();
}
function openStation(id) {
  mode = 'station';
  dockedAt = G.station = id;
  stationTab = id === 'base' ? 'base' : 'missions';
  document.body.classList.add('docked');
  $('station').classList.remove('hidden');
  renderStation();
  $('sbody').scrollTop = 0;
}
function closeStation() {
  if (admire) setAdmire(false);
  document.body.classList.remove('docked');
  $('station').classList.add('hidden');
}

/* ============================================================ Carte du système */
const mapCanvas = $('mapcanvas'), mapCtx = mapCanvas.getContext('2d');
let mapFrom = 'flight', mapSel = null, mapPoints = [], pendingDest = null;
function destinations() {
  const list = [];
  for (const p of PLANETS) if (systemAt(p.pos) === here()) list.push({ type: 'planet', id: p.id, name: p.name, desc: p.desc + ' Site : ' + p.site + '.', p: p.pos, color: p.atmo === '#000000' ? '#9a98a8' : p.atmo });
  list.push({ type: 'gate', name: 'La Porte', desc: gateOpen() ? 'Elle mène à ' + (here() ? 'Orphée' : 'Nadir') + '.' : 'Un anneau mort, plus vieux que la colonie.', p: GATES[here()].pos, color: '#8fd8ff' });
  for (const z of ZONES) if (systemAt(z.pos) === here()) list.push({ type: 'zone', name: z.name, desc: { hole: 'Trou noir. Sa gravité broie les imprudents ; on dit que des épaves chargées tournent autour.', storm: 'Orage ionique. Éclairs et capteurs brouillés.', fog: 'Nuage brouilleur. Rien n’y apparaît au radar.' }[z.type], p: z.pos, color: { hole: '#ff8a34', storm: '#8a7aff', fog: '#6ac8a0' }[z.type] });
  for (const s of activeStations()) if (systemAt(s.pos) === here()) list.push({ type: 'station', id: s.id, name: s.def.name, desc: s.def.desc + '.', p: s.pos, color: s.def.faction === 'pirates' ? '#ff2fc4' : s.def.faction === 'consortium' ? '#ff3a5e' : '#27f3ff' });
  const rho = Math.hypot(player.pos.x, player.pos.z) || 1;
  if (!here()) list.push({ type: 'belt', name: 'La Ceinture', desc: 'Astéroïdes. Ferrite (veines orange) et cristal (veines bleues).', p: new V3(player.pos.x / rho * BELT.r, 0, player.pos.z / rho * BELT.r), color: '#a8743a' });
  for (const f of DESTINATIONS) list.push(...f());
  for (const src of ['story', 'contract']) {
    if (!RT[src] && !taskOf(src)) continue;
    syncTasks();
    for (const m of localMarks(taskMarks(RT[src]))) {
      const near = list.find(d => d.p.distanceTo(m.p) < 400);
      if (near) near.obj = src;
      else list.push({ type: 'mark', name: m.label, desc: 'Objectif : ' + taskText(src), p: m.p.clone(), color: src === 'story' ? '#ffb23e' : '#4dffa6', obj: src });
    }
  }
  return list;
}
function toDestination(item) {
  if (item.type === 'planet') {
    const p = planetById(item.id);
    return { pos: tmp.subVectors(player.pos, p.pos).normalize().multiplyScalar(p.R * 1.45).add(p.pos).clone(), stop: 40, name: p.name, hold: 0 };
  }
  if (item.type === 'station') { const s = stationObj(item.id); return { pos: s.dock.clone().addScaledVector(s.out, 190), stop: 30, name: s.def.name, hold: 0 }; }
  if (item.type === 'gate') return { pos: item.p.clone().addScaledVector(GATES[here()].axis, 280), stop: 30, name: item.name, hold: 0 };
  if (item.type === 'zone') { const z = ZONES.find(z => z.name === item.name); return { pos: tmp.subVectors(player.pos, z.pos).setLength(z.r * .85).add(z.pos).clone(), stop: 40, name: z.name, hold: 0 }; }
  return { pos: item.p.clone(), stop: item.type === 'belt' ? 60 : 320, name: item.name };
}
function drawMap() {
  const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  mapCanvas.width = w * dpr; mapCanvas.height = h * dpr;
  const g = mapCtx;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sys = here(), sun = SUNS[sys].pos;
  const cx = w / 2, cy = h * (mapSel ? .42 : .5), k = Math.min(w * .46, Math.max((h - 210) * .52, h * .41), h * .42) / (sys ? 28000 : 45000);
  const X = p => cx + (p.x - sun.x) * k, Y = p => cy + (p.z - sun.z) * k;
  g.clearRect(0, 0, w, h);
  g.strokeStyle = 'rgba(39,243,255,.13)'; g.lineWidth = 1;
  for (const p of PLANETS) if (systemAt(p.pos) === sys) { g.beginPath(); g.arc(cx, cy, Math.hypot(p.pos.x - sun.x, p.pos.z - sun.z) * k, 0, TAU); g.stroke(); }
  if (!sys) {
    g.strokeStyle = 'rgba(190,140,90,.28)'; g.lineWidth = Math.max(4, BELT.width * k);
    g.beginPath(); g.arc(cx, cy, BELT.r * k, 0, TAU); g.stroke();
  }
  g.shadowBlur = 16; g.shadowColor = sys ? '#5aa0ff' : '#ff8a20'; g.fillStyle = sys ? '#cfe4ff' : '#ffd080';
  g.beginPath(); g.arc(cx, cy, 7, 0, TAU); g.fill();
  mapPoints = destinations();
  g.textAlign = 'center';
  g.font = '600 11px system-ui, sans-serif';
  for (const d of mapPoints) {
    if (d.type === 'belt') continue;
    const x = X(d.p), y = Y(d.p);
    d.x = x; d.y = y;
    g.shadowColor = d.color; g.fillStyle = d.color;
    g.beginPath();
    if (d.type === 'planet') g.arc(x, y, d.id === 'colosse' ? 10 : 6.5, 0, TAU);
    else if (d.type === 'zone') g.arc(x, y, 5, 0, TAU);
    else if (d.type === 'gate') { g.arc(x, y, 7, 0, TAU); g.arc(x, y, 3.5, 0, TAU, true); }
    else if (d.type === 'station') g.rect(x - 4, y - 4, 8, 8);
    else { g.moveTo(x, y - 7); g.lineTo(x + 7, y); g.lineTo(x, y + 7); g.lineTo(x - 7, y); g.closePath(); }
    g.fill();
    if (d.obj) { g.strokeStyle = d.obj === 'story' ? '#ffb23e' : '#4dffa6'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 14 + Math.sin(performance.now() / 200) * 2, 0, TAU); g.stroke(); }
    if (d === mapSel || mapSel && d.name === mapSel.name) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 18, 0, TAU); g.stroke(); }
    g.shadowBlur = 0; g.fillStyle = '#cfefff';
    g.fillText(d.name, x, d.type === 'planet' ? y - 13 : y + 19);
    g.shadowBlur = 16;
  }
  const belt = mapPoints.find(d => d.type === 'belt');
  g.shadowBlur = 0;
  if (belt) {
    belt.x = cx + Math.cos(-.55) * BELT.r * k; belt.y = cy + Math.sin(-.55) * BELT.r * k;
    g.fillStyle = '#d0a878'; g.fillText('La Ceinture', belt.x, belt.y + 4);
  }
  forwardOf(player.q, fwdV);
  g.save();
  g.translate(X(player.pos), Y(player.pos)); g.rotate(Math.atan2(fwdV.z, fwdV.x));
  g.shadowBlur = 14; g.shadowColor = '#fff'; g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, 6); g.lineTo(-3, 0); g.lineTo(-7, -6); g.fill();
  g.restore();
}
function openMap() {
  if (mode !== 'flight' && mode !== 'station') return;
  runHooks('map');
  if (G.arena) { toast('Pas de carte dans l’arène'); Sound.fx.deny(); return; }
  if (env !== 'space') { toast('Regagnez l’espace pour consulter la carte'); Sound.fx.deny(); return; }
  mapFrom = mode; mode = 'map'; mapSel = null;
  $('map').classList.remove('hidden');
  $('mapinfo').classList.add('hidden');
  drawMap();
  Sound.fx.ui();
}
function closeMap() {
  if (mode !== 'map') return;
  mode = mapFrom;
  $('map').classList.add('hidden');
}
function mapClick(x, y) {
  let best = null, bd = 34;
  for (const d of mapPoints) { const dist = Math.hypot(d.x - x, d.y - y); if (dist < bd) { bd = dist; best = d; } }
  mapSel = best;
  $('mapinfo').classList.toggle('hidden', !best);
  if (best) {
    $('mapname').textContent = best.name;
    $('mapdesc').textContent = `${best.desc} Distance : ${fmtDist(player.pos.distanceTo(best.p))}.`;
    Sound.fx.ui();
  }
  drawMap();
}
function goToSelection() {
  const item = mapSel;
  if (!item) return;
  const from = mapFrom;
  closeMap();
  if (from === 'station') { pendingDest = item; undock(); }
  else engageAutopilot(toDestination(item));
}

/* ============================================================ Menus et écrans */
const show = (id, on) => $(id).classList.toggle('hidden', !on);
const HELP = isTouch
  ? '<b>Diriger</b> : glissez le doigt. <b>GAZ</b> : curseur à droite.<br><b>TIR</b> (automatique sur les cibles), <b>BOOST</b>, <b>MISSILE</b>, <b>ARME</b> pour changer d’arme.<br><b>ESQUIVE</b> : tonneau qui traverse les tirs. Juste à temps, c’est une esquive parfaite.<br><b>CROIS.</b> : voyage rapide. <b>CARTE</b> : pilote automatique. <b>VUE</b> : poursuite, large ou cockpit.<br><b>PILOTE</b> : compétences, modules, trophées et journaux.<br>Le bouton orange sert à s’amarrer, se poser et repartir.<br><b>IEM</b> : votre pouvoir ; <b>POUV.</b> en change. <b>AILIERS</b> : leurs ordres. <b>À pied</b> : dans les stations, à la base et sur les épaves.'
  : '<b>Diriger</b> : souris ou flèches. <b>Tirer</b> : clic ou Espace. <b>Missile</b> : clic droit ou F.<br><b>Esquive</b> : deux fois Q ou D (A ou D), ou R. Les tirs passent au travers.<br><b>Armes</b> : 1 à 6 ou T. <b>Vue</b> (poursuite, large, cockpit) : V.<br><b>Gaz</b> : molette, Z / S (W / S). <b>Tonneau lent</b> : Q / D. <b>Postcombustion</b> : Maj. <b>Stop</b> : X.<br><b>Croisière</b> : C. <b>Carte</b> : M. <b>Action</b> : E. <b>Pilote</b> (compétences, butin, trophées) : I.<br><b>Pause</b> : P ou Échap. <b>Son</b> : N. Une manette fonctionne aussi.<br><b>Pouvoirs</b> : G, H, J. <b>Ailiers</b> : O. <b>À pied</b> : dans les stations, à la base et sur les épaves. Les touches se changent dans « Touches ».';
let helpFrom = 'title';
function openHelp(from) {
  helpFrom = from;
  show(from, false);
  $('helptitle').innerHTML = neonText('COMMANDES', '#27f3ff');
  $('helptext').innerHTML = HELP + '<br><br><b>Gagner sa vie</b> : missions d’histoire, contrats, minage, commerce entre stations, primes. Dépensez tout à l’atelier et au hangar.';
  show('help', true);
}
function closeHelp() { show('help', false); show(helpFrom, true); }

function arenaHud() {
  const A = G.arena, buffs = Object.keys(A.buff).filter(k => A.buff[k] > 0).map(k => `${POWERS[k].name} ${Math.ceil(A.buff[k])} s`);
  setText('credits', `${fmt(A.score)}<small>PTS</small>`);
  setText('cargo', `${A.combo > 1 ? 'COMBO ×' + A.combo + ' · ' : ''}${weaponDef().name.toUpperCase()}${buffs.length ? ' · ' + buffs.join(' · ') : ''}`);
  setText('place', A.kind === 'rush' ? `BOSS À LA CHAÎNE · ${fmtTime(A.time)}` : A.kind === 'daily' ? `DÉFI DU JOUR · ${A.mods.map(m => m.name.toUpperCase()).join(' + ')}` : A.kind === 'coop' ? `COOPÉRATION · ${crewSize()} PILOTE${crewSize() > 1 ? 'S' : ''}` : `ARÈNE · RECORD ${fmt(arenaBest().score)}`);
  const left = enemies.filter(e => e.alive).length;
  $('objective').classList.remove('contract');
  setText('objtitle', A.kind === 'rush' ? `Cuirassé ${A.wave || 1} / ${RUSH.length}` : A.wave ? `Vague ${A.wave}` : 'Arène');
  setText('objtext', boss.active ? 'Abattez le cuirassé' : A.phase === 'fight' || (A.phase === 'guest' && left) ? `${left} ennemi${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}` : A.phase === 'jump' ? 'Saut hyperespace' : 'Préparez-vous');
}
function renderOptions() {
  const html = `<div class="row">${['low', 'medium', 'ultra'].map(q => `<button data-opt="q" data-arg="${q}" class="${settings.quality === q ? 'on' : ''}">${{ low: 'Bas', medium: 'Moyen', ultra: 'Ultra' }[q]}</button>`).join('')}</div>` +
    `<div class="row">${[['easy', 'Facile'], ['normal', 'Normal'], ['hard', 'Difficile']].map(([k, n]) => `<button data-opt="diff" data-arg="${k}" class="${settings.difficulty === k ? 'on' : ''}">${n}</button>`).join('')}</div>` +
    `<div class="row"><button data-opt="sfx" class="${Sound.sfxOn ? '' : 'off'}">Son</button><button data-opt="music" class="${Sound.musicOn ? '' : 'off'}">Musique</button><button data-opt="voice" class="${settings.voice ? 'on' : ''}">Voix</button></div>` +
    `<div class="row"><button data-opt="autofire" class="${settings.autofire ? 'on' : ''}">Tir auto</button><button data-opt="invert" class="${settings.invertY ? 'on' : ''}">Inverser Y</button>` +
    `<button data-opt="sens">Sensibilité ${settings.sens < .9 ? 'douce' : settings.sens > 1.1 ? 'vive' : 'normale'}</button><button data-opt="dmgnum" class="${settings.damageNumbers ? 'on' : ''}">Dégâts chiffrés</button>${document.fullscreenEnabled ? '<button data-opt="full">Plein écran</button>' : ''}${comfortButtons()}</div>`;
  $('titleopts').innerHTML = html;
  $('pauseopts').innerHTML = html;
}
function optionClick(e) {
  const b = e.target.closest('button[data-opt]');
  if (!b) return;
  Sound.init(); Sound.fx.ui();
  const o = b.dataset.opt;
  if (o === 'q') setQuality(b.dataset.arg);
  else if (o === 'diff') { settings.difficulty = b.dataset.arg; store.set('nd2.difficulty', settings.difficulty); }
  else if (o === 'sfx') Sound.setSfx(!Sound.sfxOn);
  else if (o === 'music') Sound.setMusic(!Sound.musicOn);
  else if (o === 'voice') { settings.voice = !settings.voice; store.set('nd2.voice', settings.voice ? '1' : '0'); if (!settings.voice) window.speechSynthesis?.cancel(); }
  else if (o === 'autofire') { settings.autofire = !settings.autofire; store.set('nd2.autofire', settings.autofire ? '1' : '0'); }
  else if (o === 'invert') { settings.invertY = !settings.invertY; store.set('nd2.invertY', settings.invertY ? '1' : '0'); }
  else if (o === 'sens') { settings.sens = settings.sens < .9 ? 1 : settings.sens > 1.1 ? .7 : 1.35; store.set('nd3.sens', settings.sens); }
  else if (o === 'dmgnum') { settings.damageNumbers = !settings.damageNumbers; store.set('nd3.dmgnum', settings.damageNumbers ? '1' : '0'); }
  else if (o === 'full') { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  else comfortOption(o);
  renderOptions();
}

let newArmed = false;
function renderTitle() {
  const s = loadSave();
  newArmed = false;
  $('logo').innerHTML = `<div>${neonText('NÉON', '#27f3ff')}</div><div class="second">${neonText('DÉRIVE', '#ff2fc4')}</div>`;
  show('continue', !!s);
  const best = arenaBest();
  $('arenabtn').textContent = best.score ? `Arène · record ${fmt(best.score)}` : 'Arène (survie)';
  const daily = readKey(DAILY_KEY, { day: '', score: 0 }), rush = readKey(RUSH_KEY, { time: 0 });
  $('dailybtn').textContent = daily.day === today() ? `Défi du jour · ${fmt(daily.score)}` : 'Défi du jour';
  $('rushbtn').textContent = rush.time ? `Boss à la chaîne · ${fmtTime(rush.time)}` : 'Boss à la chaîne';
  $('newgame').textContent = 'Nouvelle partie';
  $('saveinfo').innerHTML = s
    ? `Sauvegarde : ${s.story >= STORY.length ? 'histoire terminée' : 'chapitre ' + (s.story + 1)} · ${fmt(s.credits)} CR · ${SHIPS[s.ship].name}`
    : 'Deux systèmes à parcourir librement : planètes, stations, contrats, combats et vingt chapitres.';
  renderOptions();
}
let pauseFrom = 'flight';
function openPause() {
  if (!PAUSABLE.has(mode)) return;
  pauseFrom = mode; mode = 'pause';
  $('pausetitle').innerHTML = neonText('PAUSE', '#27f3ff');
  renderOptions();
  show('pause', true);
  document.body.classList.add('paused');
  Sound.setDuck(.35);
  window.speechSynthesis?.cancel();
}
function closePause() {
  if (mode !== 'pause') return;
  mode = pauseFrom;
  tilt.pitch0 = null;                                             // on reprend : la position actuelle devient le neutre
  show('pause', false); show('help', false);
  document.body.classList.remove('paused');
  Sound.setDuck(1);
}

const CLE_CHOICE = { title: 'LA CLÉ', color: '#b88cff', text: 'L’Oracle vacille. La Clé est entre vos mains. À la radio, Sacha attend votre décision.', options: [
  { id: 'detruire', b: 'Détruire la Clé', d: 'Personne ne commandera jamais l’Oracle. Ni Halden, ni vous.' },
  { id: 'confier', b: 'La confier à Sacha', d: 'Un tel pouvoir peut protéger tout le système, entre de bonnes mains.' }
] };
let choiceDocked = false;
function showChoice(done, def = CLE_CHOICE) {
  const from = mode;
  choiceDocked = from === 'station';
  mode = 'choice';
  clearComms();
  $('station').classList.add('hidden');
  $('choicetitle').innerHTML = neonText(def.title, def.color || '#b88cff');
  $('choicetext').textContent = def.text;
  $('choices').innerHTML = def.options.map(o => `<button data-pick="${o.id}" ${o.off ? 'disabled' : ''}><b>${o.b}</b>${o.d}</button>`).join('');
  show('choice', true);
  $('choices').onclick = e => {
    const b = e.target.closest('button[data-pick]');
    if (!b) return;
    $('choices').onclick = null;
    show('choice', false);
    mode = from === 'station' ? 'station' : 'flight';
    if (mode === 'station') $('station').classList.remove('hidden');
    done(b.dataset.pick);
    if (mode === 'station') renderStation();
  };
}
const ENDINGS = {
  detruire: ['SILENCE', 'Vous écrasez la Clé. Le cœur de l’Oracle s’éteint, et avec lui des millénaires d’attente. Sur toutes les fréquences, le système entend Halden se rendre. Mara débouche une bouteille gardée depuis des années. Rook jure qu’il n’a pas pleuré. Et Sacha, à côté de vous dans le cockpit, demande qui a rayé sa peinture.'],
  confier: ['GARDIENNE', 'Vous tendez la Clé à Sacha. L’Oracle s’éveille, puis s’incline : pour la première fois, il obéit à quelqu’un qui ne veut rien commander. Les balises du système se rallument une à une, les cargos ne se perdent plus, les verrous du Consortium tombent. Certains disent que c’est trop pour une seule personne. Sacha répond qu’elle n’est pas seule : vous êtes là.']
};
function showEnding(pick) {
  mode = 'ending';
  clearComms();
  const [title, text] = ENDINGS[pick], s = G.stats;
  $('endtitle').innerHTML = neonText(title, '#ffb23e');
  $('endtext').textContent = [text, epilogue(pick)].filter(Boolean).join(' ');
  $('endstats').innerHTML = `Temps de jeu ${Math.round(s.time / 60)} min · ${fmt(s.kills)} appareils abattus · ${fmt(s.contracts)} contrats · ${fmt(s.earned)} CR gagnés<br><b>Merci d’avoir joué.</b>`;
  $('endng').classList.toggle('hidden', !pick.startsWith('choeur') || !!G.flags.practice);
  $('endcontinue').textContent = 'Continuer à explorer';
  show('ending', true);
  Sound.setLevel(0);
}
function closeEnding() {
  show('ending', false);
  mode = 'flight';
  if (G.story === ACT1 && !G.flags.practice) banner('LA PORTE S’EST RALLUMÉE', 'L’acte II vous attend à la prochaine station', '#c070ff', 4500);
  else banner('SYSTÈME LIBRE', 'Contrats, commerce et exploration', '#4dffa6', 3500);
}
