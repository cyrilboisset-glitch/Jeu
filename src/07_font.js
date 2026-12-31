/* ============================================================ Typographie vectorielle (dessinée en code) */
const GLYPHS = {
  A: ['06 02 20 42 46', '04 44'], B: ['00 30 41 42 33 44 45 36 06 00', '03 33'], C: ['41 30 10 01 05 16 36 45'], D: ['00 20 42 44 26 06 00'],
  E: ['40 00 06 46', '03 33'], F: ['40 00 06', '03 33'], G: ['41 30 10 01 05 16 36 45 43 23'], H: ['00 06', '40 46', '03 43'], I: ['10 30', '20 26', '16 36'],
  J: ['40 45 36 16 05'], K: ['00 06', '40 03 46'], L: ['00 06 46'], M: ['06 00 23 40 46'], N: ['06 00 46 40'], O: ['10 30 41 45 36 16 05 01 10'],
  P: ['06 00 30 41 42 33 03'], Q: ['10 30 41 45 36 16 05 01 10', '24 46'], R: ['06 00 30 41 42 33 03', '23 46'], S: ['41 30 10 01 02 13 33 44 45 36 16 05'],
  T: ['00 40', '20 26'], U: ['00 05 16 36 45 40'], V: ['00 26 40'], W: ['00 16 23 36 40'], X: ['00 46', '40 06'], Y: ['00 23 40', '23 26'], Z: ['00 40 06 46'],
  0: ['10 30 41 45 36 16 05 01 10', '32 14'], 1: ['11 20 26', '16 36'], 2: ['01 10 30 41 42 06 46'], 3: ['00 40 23 33 44 45 36 16 05'], 4: ['30 04 44', '30 36'],
  5: ['40 00 03 33 44 45 36 06'], 6: ['40 10 01 05 16 36 45 44 33 03'], 7: ['00 40 16'], 8: ['10 30 41 42 33 13 02 01 10', '13 04 05 16 36 45 44 33'], 9: ['43 13 02 01 10 30 41 45 36 06'],
  "'": ['20 21'], '’': ['20 21'], '-': ['13 33'], '.': ['26 26'], '!': ['20 24', '26 26'], '?': ['01 10 30 41 42 23 24', '26 26'], ':': ['22 22', '24 24'], '/': ['06 40'],
  'Œ': ['20 10 01 05 16 26', '40 20 26 46', '23 33']
};
const ACCENTS = { É: 'E', È: 'E', Ê: 'E', Ë: 'E', À: 'A', Â: 'A', Ç: 'C', Î: 'I', Ï: 'I', Ô: 'O', Ù: 'U', Û: 'U', œ: 'Œ' };
let neonIds = 0;
function neonText(text, color = '#27f3ff') {
  text = T(text).toUpperCase();
  if (isAnime()) return `<span class="inkt" data-t="${text.replace(/"/g, '&quot;')}" style="--tc:${color}">${text}</span>`;
  let x = 0, d = '';
  for (const ch of text) {
    const glyph = GLYPHS[ACCENTS[ch] || ch];
    if (!glyph) { x += 4; continue; }
    for (const line of glyph) d += line.split(' ').map((p, i) => (i ? 'L' : 'M') + (x + +p[0]) + ' ' + p[1]).join('');
    if (ch === 'É') d += `M${x + 1.6} -.9L${x + 3} -2.1`;
    if (ch === 'Ê') d += `M${x + .8} -.9L${x + 2} -2L${x + 3.2} -.9`;
    if (ch === 'È' || ch === 'À') d += `M${x + 1.2} -2.1L${x + 2.6} -.9`;
    x += 6;
  }
  const id = 'nt' + (neonIds = (neonIds + 1) % 1e6);                  // tube fin, blanc en haut et teinté vers le bas, halo contenu
  return `<svg viewBox="-1 -2.9 ${x} 9.9" role="img" aria-label="${text}"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="-1" x2="0" y2="7"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".96"/><stop offset="1" stop-color="${color}"/></linearGradient>` +
    `<filter id="${id}b" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation=".75"/></filter></defs><g fill="none" stroke-linecap="square" stroke-linejoin="miter">` +
    `<path d="${d}" stroke="${color}" stroke-width=".9" opacity=".55" filter="url(#${id}b)"/><path d="${d}" stroke="url(#${id})" stroke-width=".62"/></g></svg>`;
}
