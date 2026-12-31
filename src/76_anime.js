/* ============================================================ Habillage Anime : titres, portraits et onomatopées */
document.body.classList.toggle('anime', isAnime());
function canvasFont() { return isAnime() ? '"RnR", system-ui, sans-serif' : '"Segoe UI", system-ui, sans-serif'; }
function dressLook() {
  document.body.classList.toggle('anime', isAnime());
  if (comms.cur) $('cportrait').innerHTML = portrait(comms.cur.who);
  if (mode === 'title') renderTitle();
  if (mode === 'pause') $('pausetitle').innerHTML = neonText('PAUSE', '#27f3ff');
  $('banner').innerHTML = ''; $('sfx').style.opacity = 0;
}
/* onomatopées : une seule à la fois, la plus forte l'emporte. [en grand, en petit, force, repos en secondes] */
const COMIC = {
  geant: [[['ドゴォォン', 'KRA-BOUM !!'], ['ドッカァァン', 'BADABOUM !!']], 4, 0],
  gronde: [[['ゴゴゴゴゴ', 'GRRROOOM…']], 5, 0],
  boum: [[['ドカァン', 'BOUM !'], ['ドガァン', 'KRA-BOUM !'], ['バァン', 'BLAM !']], 2, 1.5],
  vroum: [[['ゴオオオオ', 'VRAOOOM !']], 1, 7],
  file: [[['ビュッ', 'FSHHH !'], ['ヒュッ', 'ZWIP !']], 1, 5],
  zap: [[['ビビビッ', 'BZZZT !']], 3, 0],
  choc: [[['ガガッ', 'KLANG !'], ['ガシャァン', 'CRAAAC !']], 2, 4]
};
const comicState = { until: 0, force: 0, next: {} };
function comic(kind, pos) {
  if (!isAnime() || !settings.damageNumbers || !['flight', 'foot'].includes(mode) || document.body.classList.contains('filming')) return;
  const now = performance.now() / 1000, [words, force, rest] = COMIC[kind];
  if (now < (comicState.next[kind] || 0) || now < comicState.until && force <= comicState.force) return;
  let x = innerWidth * .5, y = innerHeight * .34;
  if (pos) { const s = project(pos); if (!s.on) return; x = s.x; y = s.y - innerHeight * .15; }
  const [big, small] = words[Math.floor(Math.random() * words.length)], el = $('sfx'), wide = innerWidth, k = kind === 'geant' || kind === 'gronde' ? 1.35 : kind === 'boum' || kind === 'zap' ? .8 : .62;
  el.dataset.t = big; el.innerHTML = `${big}<small>${T(small)}</small>`;
  const w = el.offsetWidth * k, side = x > wide / 2 ? 1 : -1; x = clamp(x + side * wide * .15, w * .58 + 8, wide - w * .58 - 8); y = clamp(y, innerHeight * .24, innerHeight * .66);      // à l'écart du viseur, jamais hors de l'écran
  const base = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%) rotate(${(side * -rand(5, 11)).toFixed(1)}deg)`, at = (s, o, offset) => ({ transform: `${base} scale(${(s * k).toFixed(3)})`, opacity: o, offset });
  el.animate([at(.35, 1, 0), at(1.22, 1, .12), at(1, 1, .22), at(1.04, 1, .72), at(1.16, 0, 1)], { duration: force > 3 ? 1500 : 850 });
  comicState.until = now + (force > 3 ? 1.5 : .85); comicState.force = force; comicState.next[kind] = now + rest;
}
let comicBoost = false;
hook('flight', () => {
  if (!isAnime()) return;
  if (player.boosting && !comicBoost) comic('vroum', tmp.set(0, 1.5, 4).applyQuaternion(player.q).add(player.pos));
  comicBoost = player.boosting;
});
