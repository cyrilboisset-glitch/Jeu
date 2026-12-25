/* ============================================================ Panneau du pilote : compétences, butin, trophées, journaux */
let pilotTab = 'skills', pilotFrom = 'flight';
function openPilot(tab) {
  if (!['flight', 'landed', 'station'].includes(mode)) return;
  if (G.arena) { toast('Le panneau du pilote est fermé dans l’arène'); Sound.fx.deny(); return; }
  pilotFrom = mode; mode = 'pilot';
  if (tab) pilotTab = tab;
  else if (G.points > 0) pilotTab = 'skills';
  renderPilot();
  show('pilot', true);
  Sound.fx.ui(); Sound.setDuck(.5);
}
function closePilot() {
  if (mode !== 'pilot') return;
  mode = pilotFrom;
  show('pilot', false);
  Sound.setDuck(1);
  if (mode === 'station') renderStation();
}
function renderPilot() {
  const need = xpNeed(G.level);
  $('plevel').innerHTML = `Niveau ${G.level}`;
  $('pxpfill').style.transform = `scaleX(${clamp(G.xp / need, 0, 1)})`;
  $('pxpnum').textContent = `${fmt(G.xp)} / ${fmt(need)} XP · ${fmt(G.credits)} CR`;
  for (const b of $('ptabs').children) b.classList.toggle('on', b.dataset.tab === pilotTab);
  $('ptabs').firstElementChild.textContent = G.points ? `Compétences (${G.points})` : 'Compétences';
  let html = '';
  if (pilotTab === 'skills') {
    html = `<p class="hint">${G.points ? `${G.points} point${G.points > 1 ? 's' : ''} à dépenser.` : 'Gagnez de l’expérience (combats, missions, exploration) pour obtenir des points.'}</p>`;
    html += SKILLS.map(s => `<div class="card"><h3>${s.name}<span class="pips">${Array.from({ length: SKILL_MAX }, (_, i) => `<i class="${i < skill(s.id) ? 'f' : ''}"></i>`).join('')}</span></h3><p>${s.desc}</p>` +
      `<div class="foot"><span>Rang ${skill(s.id)} / ${SKILL_MAX}</span><button data-act="skill" data-arg="${s.id}" ${G.points && skill(s.id) < SKILL_MAX ? '' : 'disabled'}>Améliorer</button></div></div>`).join('');
  } else if (pilotTab === 'loot') {
    const n = equipped().length;
    html = `<p class="hint">Modules installés : ${n} / ${MODULE_SLOTS}. Les ennemis en lâchent parfois en explosant.</p>`;
    const list = G.inv.map((m, i) => ({ m, i })).sort((a, b) => (b.m.eq - a.m.eq) || (b.m.r - a.m.r));
    html += list.length ? list.map(({ m, i }) => `<div class="card mod ${m.eq ? 'active-card' : ''}" style="--c:${RARITIES[m.r].color}"><h3>${MODULES[m.t].name}<em>${RARITIES[m.r].name}</em></h3><p>${moduleEffect(m)}</p>` +
      `<div class="foot"><span>${m.eq ? 'Installé' : 'En soute'}</span><span><button data-act="equip" data-arg="${i}">${m.eq ? 'Retirer' : 'Installer'}</button>${m.eq ? '' : ` <button data-act="sell" data-arg="${i}">Vendre ${fmt(RARITIES[m.r].sell)}</button>`}</span></div></div>`).join('')
      : '<div class="card"><p>Aucun module pour le moment. Les canonnières et les as pirates sont les plus généreux.</p></div>';
  } else if (pilotTab === 'trophies') {
    const done = ACHIEVEMENTS.filter(a => G.ach[a.id]).length;
    html = `<p class="hint">${done} / ${ACHIEVEMENTS.length} trophées.</p>`;
    html += ACHIEVEMENTS.map(a => `<div class="card ${G.ach[a.id] ? 'active-card' : ''}"><h3>${G.ach[a.id] ? '★ ' : ''}${a.name}<em>+${fmt(a.reward)} CR</em></h3><p>${a.desc}</p></div>`).join('');
  } else {
    html = `<p class="hint">Journaux de Sacha retrouvés : ${G.logs.length} / ${LOGS.length}. Les huit débloquent une peinture unique.</p>`;
    html += LOGS.map((l, i) => G.logs.includes(l.id)
      ? `<div class="card active-card"><h3>Journal ${i + 1}</h3><p>« ${l.text} »</p></div>`
      : `<div class="card"><h3>Journal ${i + 1} <em>?</em></h3><p>${l.where}.</p><div class="foot"><span>Capsule violette</span><button data-act="goto" data-arg="${l.id}" ${env === 'space' && pilotFrom === 'flight' ? '' : 'disabled'}>Pilote automatique</button></div></div>`).join('');
  }
  $('pbody').innerHTML = html;
}
function pilotAction(act, arg) {
  if (act === 'skill') learnSkill(arg);
  else if (act === 'equip') toggleModule(+arg);
  else if (act === 'sell') sellModule(+arg);
  else if (act === 'goto') {
    const log = LOGS.find(l => l.id === arg);
    closePilot();
    if (log && mode === 'flight') engageAutopilot({ pos: logPos(log, new V3()).clone(), stop: 12, name: 'Journal de Sacha' });
    return;
  }
  renderPilot();
}
$('pbody').addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) pilotAction(b.dataset.act, b.dataset.arg); });
$('ptabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) { pilotTab = b.dataset.tab; Sound.fx.ui(); renderPilot(); $('pbody').scrollTop = 0; } });
$('pclose').addEventListener('click', closePilot);
$('perklist').addEventListener('click', e => { const b = e.target.closest('button[data-perk]'); if (b) choosePerk(b.dataset.perk); });
$('arenabtn').addEventListener('click', () => { Sound.init(); startArena(); });
$('dailybtn').addEventListener('click', () => { Sound.init(); startArena('daily'); });
$('rushbtn').addEventListener('click', () => { Sound.init(); startArena('rush'); });
$('overagain').addEventListener('click', () => { show('arenaover', false); if (G.arena?.kind === 'coop') { showTitle(); openMulti('coop'); } else startArena(G.arena?.kind); });
$('overquit').addEventListener('click', () => { show('arenaover', false); showTitle(); });
