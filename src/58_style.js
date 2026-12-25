/* ============================================================ Élan : bien piloter remplit la jauge, qui paie mieux et libère la surcharge */
const style = { v: 0, hold: 0, chain: 0, chainT: 0, over: 0, ready: false, fight: 0, near: 0, best: 0 };
const STYLE_RANKS = [[95, 'Légendaire', '#ffc040'], [72, 'Fulgurant', '#ff2fc4'], [46, 'Brillant', '#b88cff'], [20, 'Vif', '#27f3ff'], [0, 'Élan', '#9fb6c4']];
const styleRank = () => STYLE_RANKS.find(r => style.v >= r[0]);
const styleK = () => 1 + style.v / 100;
const STYLE_GAIN = { kill: 8, crit: .45, parfaite: 12, torpille: 9, derive: 8, frole: 3, fuite: 7 };
function addStyle(n) {
  if (style.over > 0) return;
  style.v = clamp(style.v + n, 0, 100); style.hold = 5; style.best = Math.max(style.best, style.v);
  if (style.v >= 100 && !style.ready) { style.ready = true; Sound.fx.novaReady(); hint('surcharge'); }
}
function styleEvent(kind, p, text, color = '#27f3ff') {
  addStyle(STYLE_GAIN[kind] || 5);
  if (text && p) popup(text, tmp4.copy(p).setY(p.y + 7), color);
}
/* Surcharge : onde de choc, puis dix secondes de puissance */
function overdrive() {
  if (mode !== 'flight' || !player.alive || player.cruise !== 'off') return false;
  if (!style.ready) { toast('Surcharge : remplissez la jauge d’élan en combattant'); Sound.fx.deny(); return false; }
  style.ready = false; style.over = 10; style.v = 100;
  player.boost = ST.boost; player.shield = Math.min(ST.shield, player.shield + ST.shield * .35);
  abil.wave = .001; emp.position.copy(player.pos); emp.material.uniforms.uC.value.set('#ff9a34');
  fx.flash = .55; fx.flashColor.set(1, .72, .3); fx.trauma = Math.min(1, fx.trauma + .5); fx.aberr = 1; fx.hit = .22;
  for (const b of bolts) if (b.alive && b.p.distanceTo(player.pos) < 320) { b.alive = false; sparkAt(b.p, 1, .7, .2, 2, 14); }
  for (const m of torpedoes) if (m.alive && m.p.distanceTo(player.pos) < 320) popTorpedo(m, true);
  for (let i = enemies.length - 1; i >= 0; i--) { const e = enemies[i]; if (e && !e.passive && e.p.distanceTo(player.pos) < 240) { e.stun = Math.max(e.stun || 0, 1.4); hurtEnemy(e, 45, e.p); } }
  Sound.fx.nova(); vibrate([40, 30, 90]); banner('SURCHARGE', 'Cadence, dégâts et poussée au maximum', '#ffb23e', 1500);
  note('overdrive');
  return true;
}
hook('enemyKilled', e => {
  style.fight++;
  style.chain = style.chainT > 0 ? style.chain + 1 : 1; style.chainT = 3;
  addStyle(STYLE_GAIN.kill + (style.chain > 1 ? 5 : 0));
  if (style.chain > 1) { style.word = ['Doublé', 'Triplé', 'Quadruplé', 'Carnage'][Math.min(style.chain, 5) - 2]; style.wordT = 1.6; }
  if (drift.on || drift.kick > 0) styleEvent('derive', e.p, 'EN DÉRIVE', '#4dffa6');
  if (e.state === 'flee') styleEvent('fuite', e.p, 'RATTRAPÉ', '#ffc040');
  fx.hit = Math.max(fx.hit || 0, e.r > 7 || e.ace || e.lead ? .13 : .045);
  if (boss.active || G.arena?.kind === 'coop' || enemies.some(o => o.alive && !o.passive && o.p.distanceTo(player.pos) < 1800)) return;
  if (style.fight >= 3) {                      // dernier appareil du groupe : on savoure
    fx.slow = Math.max(fx.slow, .75); fx.trauma = Math.min(1, fx.trauma + .2);
    if (!G.arena) {
      const r = styleRank(), pay = Math.round((30 + style.fight * 14) * (styleK() - 1) * rewardK());
      if (pay > 15) { earn(pay); toast(`Secteur dégagé · ${r[1]} · +${fmt(pay)} CR`); }
    }
  }
  style.fight = 0;
});
hook('damage', () => { if (style.over <= 0) { style.v = Math.max(0, style.v - 14); if (style.v < 92) style.ready = false; } });
hook('flight', gdt => {
  style.wordT = Math.max(0, (style.wordT || 0) - gdt); style.chainT = Math.max(0, style.chainT - gdt); style.hold = Math.max(0, style.hold - gdt); style.near = Math.max(0, style.near - gdt);
  if (style.over > 0) {
    style.over -= gdt; style.v = Math.max(0, style.over * 10);
    if (Math.random() < gdt * 60) { tmp.randomDirection().multiplyScalar(rand(2, 5)).add(player.pos); sparks.spawn(tmp.x, tmp.y, tmp.z, player.vel.x * .8, player.vel.y * .8, player.vel.z * .8, rand(.2, .5), rand(.1, .25), 2.2, 1.2, .3, .5); }
    if (style.over <= 0) { style.v = 0; toast('Surcharge épuisée'); }
  } else if (style.hold <= 0) { style.v = Math.max(0, style.v - 5 * gdt); if (style.v < 92) style.ready = false; }
  if (!enemies.length && !boss.active && style.hold <= 0) style.fight = 0;
  if (env === 'space' && style.near <= 0 && player.cruise === 'off' && player.speed > ST.speed * .75) {         // raser un astéroïde recharge la postcombustion
    for (const r of rocks) {
      const d = r.p.distanceToSquared(player.pos), a = r.r + 9, b = r.r * .92 + 3;
      if (d < a * a && d > b * b) { style.near = 1.1; player.boost = Math.min(ST.boost, player.boost + 9); styleEvent('frole', player.pos, 'FRÔLÉ', '#7ad8ff'); Sound.fx.whoosh(); break; }
    }
  }
});
hook('reset', () => { Object.assign(style, { v: 0, hold: 0, chain: 0, chainT: 0, over: 0, ready: false, fight: 0 }); fx.hit = 0; });
const styleEl = $('style'), styleBar = $('stylefill'), styleBtn = $('btnover');
let styleShown = '';
hook('hud', () => {
  const on = mode === 'flight' && player.cruise === 'off' && (style.v > 1 || style.over > 0), r = styleRank();
  styleEl.classList.toggle('on', on); styleBtn.classList.toggle('hidden', !(style.ready && mode === 'flight'));
  if (!on) return;
  const label = style.wordT > 0 ? style.word : style.over > 0 ? 'Surcharge' : style.ready ? (isTouch ? 'Surcharge prête' : 'B : surcharge') : `${r[1]} ×${styleK().toFixed(1).replace('.', LANG === 'en' ? '.' : ',')}`;
  if (label !== styleShown) { styleShown = label; $('stylename').textContent = label; }
  styleEl.style.setProperty('--c', style.over > 0 || style.ready ? '#ffb23e' : r[2]);
  styleEl.classList.toggle('full', style.over > 0 || style.ready); styleEl.classList.toggle('word', style.wordT > 0);
  styleBar.style.transform = `scaleX(${clamp(style.v / 100, 0, 1)})`;
});
styleBtn.addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); overdrive(); });
