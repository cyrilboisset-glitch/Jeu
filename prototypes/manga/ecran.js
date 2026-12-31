// écran de jeu par style : fond traité + affichage de vol habillé
const { render } = require('./style'), { execFileSync } = require('child_process');
exports.go = async list => { const J = []; for (const s of list) J.push({ raw: 'combat', style: s, out: `${__dirname}/cases/combat-${s}.png`, w: 1600, h: 900, dot: 8, line: 2, tex: 5, seed: 3 }); await render(J);
  execFileSync('python3', ['-I', '-c', `
from PIL import Image
import sys
d='${__dirname}/'
for s in sys.argv[1].split(','):
    a=Image.open(d+f'cases/combat-{s}.png').convert('RGBA'); b=Image.open(d+f'raw/hud-{s}.png').convert('RGBA').resize((1600,900),Image.LANCZOS); a.alpha_composite(b); a.convert('RGB').save(d+f'planches/ecran-{s}.png')
`, list.join(',')]); console.log('écrans', list.join(',')); };
if (require.main === module) exports.go(process.argv[2].split(',').map(Number)).catch(e => { console.error(e); process.exit(1); });
