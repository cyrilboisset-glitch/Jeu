/* ============================================================ Second système : Nadir, de l'autre côté de la Porte */
const NADIR = new V3(240000, 0, 0);
const systemAt = p => p.x > 120000 ? 1 : 0;
const SUNS = [{ pos: new V3(0, 0, 0), r: SUN_R, light: 0xffd2a8 }, { pos: NADIR, r: 1500, light: 0xc4d8ff }];
const sunOf = p => SUNS[systemAt(p)];
const SYSTEM_NAMES = ['SYSTÈME ORPHÉE', 'SYSTÈME NADIR'];
const nadirAt = (r, deg, y = 0) => orbit(r, deg, y).add(NADIR);

PLANETS.push(
  { id: 'ysol', name: 'Ysol', type: 'ocean', R: 950, seed: 5.5, atmo: '#30d8c8', clouds: .9, pos: nadirAt(11000, 30, 200), site: 'Île-phare de Thessa', desc: 'Un monde-océan. Les perles de ses hauts-fonds valent une fortune.' },
  { id: 'mycene', name: 'Mycène', type: 'bio', R: 780, seed: 14.3, atmo: '#a050ff', clouds: .3, pos: nadirAt(17000, 165, -250), site: 'Clairière des Lucioles', desc: 'Forêts de champignons géants qui s’éclairent la nuit.' },
  { id: 'scorie', name: 'Scorie', type: 'moon', R: 520, seed: 27.9, atmo: '#000000', clouds: 0, pos: nadirAt(23000, 285, 100), site: 'Cratère du Silence', desc: 'Un caillou sans air, couvert d’épaves plus vieilles que la colonie.' }
);
{                                                     // les stations de Nadir se tiennent entre leur planète et leur soleil
  const near = (id, dist, side, up) => {
    const p = planetById(id), d = NADIR.clone().sub(p.pos).setY(0).normalize(), s = new V3(-d.z, 0, d.x);
    return p.pos.clone().addScaledVector(d, dist).addScaledVector(s, side).add(new V3(0, up, 0));
  };
  STATIONS.push(
    { id: 'arche', name: 'L’Arche', faction: 'libre', desc: 'Le dernier refuge des exilés, au-dessus d’Ysol', model: 'port', pos: near('ysol', 1900, 600, 250) },
    { id: 'observatoire', name: 'Observatoire Lointain', faction: 'libre', desc: 'Il écoute le Puits depuis quarante ans', model: 'relais', pos: near('mycene', 1700, -550, 200) }
  );
}
Object.assign(GOODS, { perles: { name: 'Perles d’Ysol', base: 420 }, spores: { name: 'Spores lumineuses', base: 900 } });
Object.assign(MARKET, {
  arche:        { vivres: 1.9, medic: 1.75, metaux: 1.45, electro: 1.5, perles: .65, spores: .95 },
  observatoire: { electro: 1.75, gaz: 1.65, glace: 1.5, cristal: 1.6, perles: 1.15, spores: 1.3 }
});
MARKET.port.perles = 1.65; MARKET.citadelle.spores = 1.7;
