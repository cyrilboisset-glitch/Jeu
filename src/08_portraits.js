/* ============================================================ Portraits peints en SVG : même éclairage pour tous, liseré à la couleur du personnage */
const HAIR = {                                                     // [derrière la tête, devant]
  court:  ['', 'M20.6 27C18.800 14 24.500 8 32.500 8S45 13.500 43.400 27c-1-4.200-1.400-6.800-2.800-9.200-4.600 1.700-10.600 1.500-15.400-.6-2.200 2.300-3.600 5.400-4.600 9.800z'],
  meche:  ['', 'M20.400 27.500C18 13 25 7 33.500 7.500 43 8 46 15 43.500 27.500c-.8-4.600-1.700-7.300-3.500-9.500-6 .8-10.500-.4-13.500-3.200-.4 5-3.300 8-6.100 12.700z'],
  long:   ['M18.500 30C14.500 13 22.500 5.500 32 5.500S49.500 13 45.500 30c-.8 8 1 15 4 20.500-8 4-27 4-35 0 3-5.500 4.800-12.500 4-20.500z', 'M20.800 28C19 14.500 25 8.500 33 8.500S45 14 43.200 28c-1-5.500-3.200-9.500-6.700-12.800C33 18.500 25 19 20.800 28z'],
  carre:  ['M18.800 38C14.500 14 22 6 32 6s17.500 8 13.200 32c-3 2.800-5.200 2.600-7 1.200H25.800c-1.800 1.400-4 1.600-7-1.200z', 'M20.600 27.500C19 14 25 8.500 32 8.500S45 14 43.400 27.500c-.8-4-1.200-6.500-2.200-8.700H23c-1.200 2.300-1.700 4.700-2.400 8.700z'],
  chignon:['M26 8.500a6 5.500 0 1 1 12 0z', 'M20.800 26C19.600 14 25 9 32 9s12.500 5 11.200 17c-1.500-5.600-5.200-9.600-11.200-9.600S22.300 20.400 20.800 26z'],
  arriere:['', 'M20.900 25C19.500 13 25 8 32 8s12.500 5 11.100 17c-.9-5.400-2.700-9.300-5.100-11.200-4-1.300-8-1.300-12 0-2.400 1.900-4.200 5.800-5.100 11.200z'],
  crete:  ['', 'M27.500 17C25.500 8 29 2.500 34 2 39 4 39.500 10 37 17c-3-1.600-6.500-1.600-9.500 0z'],
  boucles:['M17 27a6 6 0 0 1 1.500-9A7 7 0 0 1 26 8.500a8 8 0 0 1 12.500 0A7 7 0 0 1 46 18a6 6 0 0 1 1.200 9 6 6 0 0 1-1.700 9H18.700A6 6 0 0 1 17 27z', 'M20.700 26.500a5 5 0 0 1 2-8 5.500 5.500 0 0 1 6.300-5.200 6 6 0 0 1 7.500.4 5.300 5.300 0 0 1 5.300 5.300 5 5 0 0 1 1.500 7.500c-1-3-2-4.500-4-5.500-4.500 1.800-10 1.600-14 0-2 1-3.500 2.600-4.600 5.500z'],
  tresse: ['M20 18C17 30 17 40 13 52l6 3c4-10 5-22 6-33z', 'M20.800 27C18.500 14 25 8 32.500 8S45 13.500 43.200 27c-1.300-5.400-4-8.600-8.200-10.800C30 16.800 24 19.500 20.800 27z'],
  chauve: ['', '']
};
const EXTRAS = {
  lunettes: '<g fill="rgba(20,30,40,.35)" stroke="#20262e" stroke-width="1"><circle cx="26.800" cy="28" r="3.900"/><circle cx="37.200" cy="28" r="3.900"/><path d="M30.700 27.600h2.600M22.900 27.600l-2-.6M41.100 27.600l2-.6"/></g><path d="M24.800 26.500l2.200-1.500M35.200 26.500l2.200-1.500" stroke="#fff" stroke-width=".7" opacity=".7"/>',
  gogles: '<path d="M20.500 18.500c7-3.400 16-3.400 23 0v2.600c-7-3-16-3-23 0z" fill="#22262c"/><g stroke="#b88a4a" stroke-width="1.300"><circle cx="27" cy="17.300" r="4" fill="#1c5a6a"/><circle cx="37" cy="17.300" r="4" fill="#1c5a6a"/></g><path d="M25 16l2-1.600M35 16l2-1.600" stroke="#dffbff" stroke-width=".9"/>',
  bandeau: '<path d="M20.500 22.500L43.500 26v2.200L20.500 24.500z" fill="#101216"/><path d="M33.200 25.300l7.600 1.100-.7 5c-2.800 1.200-5.600.5-6.600-1.300z" fill="#14161b" stroke="#2c3038" stroke-width=".6"/>',
  cicatrice: '<path d="M24.500 21.500l2.300 5.500 1 7" stroke="#e8b0a0" stroke-width=".9" fill="none" opacity=".75"/>',
  barbe: '<path d="M21.900 30c1.300 9 4.800 16.600 10.100 16.600S40.800 39 42.100 30c-1.700 3.500-3 5-5.300 5.400-1.800-1-7.800-1-9.600 0-2.300-.4-3.600-1.900-5.300-5.400z" fill="url(#hairG)"/><path d="M28.800 38.700q3.200 1 6.400 0" stroke="#5c2a26" stroke-width="1.100" fill="none"/>',
  bouc: '<path d="M28 41.500c1.200-1 6.800-1 8 0-.6 3.400-2 5.300-4 5.300s-3.400-1.900-4-5.300z" fill="url(#hairG)"/><path d="M27.500 36.800q4.500-1.900 9 0" stroke="url(#hairG)" stroke-width="1.300" fill="none"/>',
  casque: '<path d="M20 27C19 13 25 7 32 7s13 6 12 20" stroke="#1d232b" stroke-width="2.600" fill="none"/><rect x="18.300" y="24.500" width="4.400" height="8.500" rx="2" fill="#2a323c"/><rect x="41.300" y="24.500" width="4.400" height="8.500" rx="2" fill="#2a323c"/><path d="M20.500 33c1 5 4 7 7.500 7.300" stroke="#1d232b" stroke-width="1.200" fill="none"/><circle cx="28.500" cy="40.300" r="1.100" fill="var(--c)"/>',
  casquette: '<path d="M19.800 20.500C19.500 10 25.500 6.500 32 6.500S44.500 10 44.200 20.500c-7.500-2.400-17-2.400-24.400 0z" fill="url(#clothG)"/><path d="M19.500 21c7-3.200 18-3.200 25 0l2 2.600c-9-2.800-20-2.800-29 0z" fill="#12161c"/><circle cx="32" cy="13" r="2.200" fill="var(--c)"/>',
  cyber: '<path d="M33.500 24.500h9.300v6.600l-3.400 1.900h-4.400l-1.500-2.300z" fill="#3a424c" stroke="#161a20" stroke-width=".7"/><circle cx="37.400" cy="28.200" r="2" fill="var(--c)"/><circle cx="37.400" cy="28.200" r=".8" fill="#fff"/>',
  capuche: '<path fill-rule="evenodd" d="M10 60C8 40 13 4 32 3.500 51 4 56 40 54 60c-5-3-8-9-10-16 1.500-6 2-12 1-18C43.500 16 38 12.500 32 12.500S20.500 16 19 26c-1 6-.5 12 1 18-2 7-5 13-10 16z" fill="url(#clothG)"/>',
  rides: '<g stroke="#000" stroke-width=".6" opacity=".28" fill="none"><path d="M26.500 34.500q-1.500 2-1.600 4M37.500 34.500q1.500 2 1.600 4M27 19.800q5-1.300 10 0M28 22q4-.9 8 0"/></g>',
  peinture: '<path d="M22.500 31.500l6 1.800M41.500 31.500l-6 1.800" stroke="var(--c)" stroke-width="1.600" opacity=".85"/><path d="M32 12v7" stroke="var(--c)" stroke-width="1.400" opacity=".7"/>'
};
const FACES = {
  mara:   { skin: '#c98a62', hair: '#8c2f1c', cut: 'long', cloth: '#5a3a22', eye: '#7a5a2a' },
  korda:  { skin: '#a97752', hair: '#d8dce0', cut: 'arriere', cloth: '#d4dde4', eye: '#3a5a6a', extra: ['lunettes', 'rides', 'bouc'], man: 1 },
  rook:   { skin: '#8a5a3e', hair: '#15121a', cut: 'crete', cloth: '#1a1420', eye: '#e0c0d8', extra: ['bandeau', 'cicatrice'], man: 1 },
  halden: { skin: '#e2bfa4', hair: '#b9bec6', cut: 'arriere', cloth: '#16181e', eye: '#7a90a8', extra: ['rides'], man: 1, stern: 1 },
  sacha:  { skin: '#d9a27c', hair: '#2a1a14', cut: 'tresse', cloth: '#4a3a5c', eye: '#5a8a70' },
  bosco:  { skin: '#8f5b3b', hair: '#1c1410', cut: 'chauve', cloth: '#a85a1c', eye: '#4a3020', extra: ['barbe'], man: 1 },
  lina:   { skin: '#e6c2a2', hair: '#14161c', cut: 'carre', cloth: '#cfdbe4', eye: '#2a2a2a', extra: ['lunettes'] },
  drake:  { skin: '#c79a7a', hair: '#3a2a20', cut: 'court', cloth: '#4a1820', eye: '#506070', extra: ['casquette'], man: 1, stern: 1 },
  yuna:   { skin: '#b97f58', hair: '#0f3a38', cut: 'boucles', cloth: '#1c5a50', eye: '#2a7a68' },
  seth:   { skin: '#7a4c34', hair: '#c8c4d4', cut: 'court', cloth: '#30264a', eye: '#8a70b0', extra: ['barbe', 'rides'], man: 1 },
  colon:  { skin: '#cf9b76', hair: '#5a4028', cut: 'meche', cloth: '#3a5a44', eye: '#4a6a4a', extra: ['gogles'] },
  marchand:{ skin: '#b47c52', hair: '#30180c', cut: 'court', cloth: '#7a5a20', eye: '#5a3a1a', extra: ['bouc'], man: 1 },
  oren:   { skin: '#d3a684', hair: '#8a8a88', cut: 'court', cloth: '#8a5a20', eye: '#506a7a', extra: ['gogles', 'barbe'], man: 1 },
  tamsin: { skin: '#6f452f', hair: '#1e7c9a', cut: 'boucles', cloth: '#1e4a5c', eye: '#402818', extra: ['casque'] },
  mira:   { skin: '#c08a68', hair: '#1a1018', cut: 'chignon', cloth: '#5a2a6a', eye: '#6a4a2a' },
  kael:   { skin: '#b98262', hair: '#1a1412', cut: 'court', cloth: '#5a1c24', eye: '#4a3a30', extra: ['cicatrice', 'cyber'], man: 1, stern: 1 },
  nyx:    { skin: '#ecd0c0', hair: '#c9d2ea', cut: 'meche', cloth: '#1c2030', eye: '#7a50c0', extra: ['casque'] },
  brann:  { skin: '#d89c78', hair: '#a8481c', cut: 'chauve', cloth: '#4a4034', eye: '#507090', extra: ['barbe', 'casque'], man: 1 },
  ilse:   { skin: '#e8c6ac', hair: '#d8b468', cut: 'carre', cloth: '#d8e0e8', eye: '#4a80a8', extra: ['casque'] },
  vesta:  { skin: '#7c4e36', hair: '#e2e4e8', cut: 'chignon', cloth: '#6a1c28', eye: '#402a1c', stern: 1, extra: ['rides'] },
  corbeau:{ skin: '#c48c6c', hair: '#3a0c30', cut: 'crete', cloth: '#241426', eye: '#a04080', extra: ['peinture'] },
  vael:   { skin: '#b9b4e0', hair: '#e8e4ff', cut: 'long', cloth: '#2c2048', eye: '#e0a0ff', extra: ['capuche', 'peinture'], glow: 1 }
};
const tint = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(clamp(parseInt(hex.slice(i, i + 2), 16) * (k < 1 ? k : 1) + (k > 1 ? (255 - parseInt(hex.slice(i, i + 2), 16)) * (k - 1) : 0), 0, 255)).toString(16).padStart(2, '0')).join('');
const FACE_LINE = 'M21.600 25C21.600 15 26 11 32 11s10.400 4 10.400 14c0 4-.6 7.800-2.200 11.300C38.200 41 35 45 32 45s-6.200-4-8.200-8.700C22.200 32.800 21.600 29 21.600 25z';
const lin = (id, a, b, c) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
function frame52(color, body, defs = '') {
  return `<svg viewBox="0 0 64 64" style="--c:${color}" aria-hidden="true"><defs><radialGradient id="bgG" cx=".72" cy=".35" r=".95"><stop offset="0" stop-color="${color}" stop-opacity=".55"/><stop offset=".55" stop-color="${color}" stop-opacity=".12"/><stop offset="1" stop-color="#05070b" stop-opacity="0"/></radialGradient>${defs}</defs>` +
    `<rect width="64" height="64" fill="#070a10"/><rect width="64" height="64" fill="url(#bgG)"/>${body}</svg>`;
}
function portrait(who) {
  if (isAnime()) return inkPortrait(who);
  const color = CHARS[who].color;
  if (who === 'echo') {
    const wave = [3, 6, 10, 15, 8, 18, 22, 12, 19, 9, 14, 7, 4].map((h, i) => `<rect x="${17 + i * 2.350}" y="${32 - h / 2}" width="1.200" height="${h}" rx=".6"/>`).join('');
    return frame52(color, `<circle cx="32" cy="32" r="23" fill="url(#orbG)"/><g fill="none" stroke="${color}"><circle cx="32" cy="32" r="23" stroke-width=".8" opacity=".9"/><circle cx="32" cy="32" r="27" stroke-width="1.600" stroke-dasharray="30 12 6 12" opacity=".7"/><ellipse cx="32" cy="32" rx="23" ry="8" stroke-width=".5" opacity=".45"/><ellipse cx="32" cy="32" rx="8" ry="23" stroke-width=".5" opacity=".45"/></g><g fill="#eaffff">${wave}</g><ellipse cx="25" cy="19" rx="8" ry="4" fill="#fff" opacity=".16" transform="rotate(-28 25 19)"/>`,
      `<radialGradient id="orbG" cx=".4" cy=".32" r=".8"><stop offset="0" stop-color="#1c6a80"/><stop offset=".55" stop-color="#0a2c3a"/><stop offset="1" stop-color="#02080c"/></radialGradient>`);
  }
  if (who === 'choir') {
    return frame52(color, `<path d="M4 66C6 46 14 10 32 6c18 4 26 40 28 60z" fill="#0d0a16"/><path d="${FACE_LINE}" transform="translate(-6.400 -5.500) scale(1.200)" fill="url(#skinG)"/><g fill="#05030a"><path d="M21.500 27.500c2.500-2.700 6-2.700 8 .3-2 2.400-6 2.700-8-.3zM42.500 27.500c-2.500-2.700-6-2.700-8 .3 2 2.400 6 2.700 8-.3z"/><path d="M28.500 40.500q3.500 1.600 7 0-3.500 4-7 0z"/></g><circle cx="25.800" cy="27.800" r=".9" fill="${color}"/><circle cx="38.200" cy="27.800" r=".9" fill="${color}"/><g stroke="#e0a850" fill="none" stroke-linejoin="round"><path d="M33 8l-1.500 6 2.500 4-3 5M43.500 20l-4 1.500-1 3M22 38l4-2 1.500-3.500M36 47l-1.500-4" stroke-width=".9"/></g><path d="M31.500 29l-1 6.500q1.500.9 3 .1" stroke="#8a86a0" stroke-width=".8" fill="none"/>`,
      lin('skinG', '#ffffff', '#d4d0e2', '#5a5474'));
  }
  const f = FACES[who] || FACES.colon, [back, front] = HAIR[f.cut], brow = tint(f.hair, .55), dark = tint(f.skin, .42), y = f.stern ? .9 : 0;
  const eyes = [26.800, 37.200].map((x, i) => `<ellipse cx="${x}" cy="27.600" rx="3.700" ry="2.300" fill="${dark}" opacity=".38"/><path d="M${x - 2.300} 28.100q2.300-2.700 4.600 0-2.300 1.700-4.600 0z" fill="${f.glow ? '#fff' : '#efe9e2'}"/><circle cx="${x}" cy="27.900" r="1.150" fill="${f.eye}"/><circle cx="${x}" cy="27.900" r=".5" fill="#08080a"/><circle cx="${x - .45}" cy="27.400" r=".32" fill="#fff"/><path d="M${x - 2.600} 28q2.600-3 5.200 0" stroke="${tint(f.skin, .22)}" stroke-width="${f.man ? .8 : 1.150}" fill="none" stroke-linecap="round"/>` +
    `<path d="${i ? `M${x - 2.900} ${24.200 + y}q2.600-1.700 5.900 ${.3 - y}` : `M${x + 2.900} ${24.200 + y}q-2.600-1.700-5.900 ${.3 - y}`}" stroke="${brow}" stroke-width="${f.man ? 1.500 : 1.050}" fill="none" stroke-linecap="round"/>`).join('');
  const body = (back ? `<path d="${back}" fill="url(#hairB)"/>` : '') +
    `<path d="M26.500 37h11v13l-5.500 4-5.500-4z" fill="${tint(f.skin, .5)}"/><path d="M4 66C5 54.500 13 51 25.500 47.500L32 53l6.500-5.500C51 51 59 54.500 60 66z" fill="url(#clothG)"/><path d="M25.500 47.500l-2.500 3 8 9 1-6.500zM38.500 47.500l2.500 3-8 9-1-6.500z" fill="${tint(f.cloth, 1.180)}"/><path d="M43 57h7" stroke="${color}" stroke-width="1.300"/>` +
    `<ellipse cx="21.300" cy="28.800" rx="1.700" ry="3" fill="${tint(f.skin, .85)}"/><ellipse cx="42.700" cy="28.800" rx="1.700" ry="3" fill="${tint(f.skin, .5)}"/><path d="${FACE_LINE}" fill="url(#skinG)"/>` +
    `<path d="M32.300 25.500l-1.500 7.700q1.700 1.200 3.500.2" stroke="${dark}" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".8"/><path d="M31.300 24.500v7" stroke="${tint(f.skin, 1.350)}" stroke-width="1" opacity=".55"/><ellipse cx="25.500" cy="33.500" rx="2.600" ry="1.700" fill="#d8604a" opacity=".14"/>${eyes}` +
    (f.extra?.includes('barbe') ? '' : `<path d="M28.300 38.300q1.900-1.200 3.700-.4 1.800-.8 3.700.4-1.800 2.100-3.700 2.100t-3.700-2.100z" fill="${f.man ? tint(f.skin, .66) : '#a8483e'}"/><path d="M28.300 38.300q3.700 ${f.stern ? '-.3' : '1'} 7.400 0" stroke="${tint(f.skin, .25)}" stroke-width=".7" fill="none"/>`) +
    `<path d="${FACE_LINE}" fill="url(#shadeG)"/>` + (front ? `<path d="${front}" fill="url(#hairG)"/>` : `<ellipse cx="28" cy="15.500" rx="5" ry="2.600" fill="#fff" opacity=".16" transform="rotate(-18 28 15.500)"/>`) + (f.extra || []).map(k => EXTRAS[k]).join('') +
    `<path d="M40.500 14.500c2.300 3.200 2.600 7 2.300 11.500-.3 5-1.200 8.500-2.800 11.500" stroke="${color}" stroke-width=".9" fill="none" opacity=".6" stroke-linecap="round"/><path d="M44 50.500c8 2 14 5 15.500 13" stroke="${color}" stroke-width="1" fill="none" opacity=".6"/>`;
  return frame52(color, body, lin('skinG', tint(f.skin, 1.220), f.skin, tint(f.skin, .5)) + lin('hairG', tint(f.hair, 1.250), f.hair, tint(f.hair, .4)) + lin('hairB', tint(f.hair, .8), tint(f.hair, .5), tint(f.hair, .25)) + lin('clothG', tint(f.cloth, 1.120), f.cloth, tint(f.cloth, .35)) +
    `<linearGradient id="shadeG" x1=".45" y1=".3" x2="1" y2=".55"><stop offset="0" stop-color="#05060c" stop-opacity="0"/><stop offset="1" stop-color="#05060c" stop-opacity=".55"/></linearGradient>`);
}
